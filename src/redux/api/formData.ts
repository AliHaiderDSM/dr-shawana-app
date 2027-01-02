import type { BaseQueryApi, FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { File } from 'expo-file-system';
import { createUploadTask, FileSystemUploadType } from 'expo-file-system/legacy';
import { API_URL } from '@/lib/config';
import type { UploadableFile } from '@/types/api';

export const UPLOAD_TIMEOUT_MS = 120_000;

export interface UploadArgs {
  url: string;
  upload: { field: string; files: UploadableFile[]; fields?: Record<string, string> };
}

export const isUpload = (args: unknown): args is UploadArgs =>
  typeof args === 'object' && args !== null && 'upload' in args;

export const fileUpload = (
  url: string,
  field: string,
  file: UploadableFile,
  fields: Record<string, string> = {},
): UploadArgs => ({ url, upload: { field, files: [file], fields } });

export const filesUpload = (
  url: string,
  field: string,
  files: UploadableFile[],
  fields: Record<string, string> = {},
): UploadArgs => ({ url, upload: { field, files, fields } });

const parse = (body: string) => {
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return body;
  }
};

async function singleUpload(
  url: string,
  upload: UploadArgs['upload'],
  api: BaseQueryApi,
  token: string | null,
): Promise<{ data: unknown } | { error: FetchBaseQueryError }> {
  const file = upload.files[0]!;
  const task = createUploadTask(`${API_URL}${url}`, file.uri, {
    httpMethod: 'POST',
    uploadType: FileSystemUploadType.MULTIPART,
    fieldName: upload.field,
    mimeType: file.mimeType,
    parameters: upload.fields ?? {},
    headers: { accept: 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
  });
  let timedOut = false;
  const cancel = () => void task.cancelAsync().catch(() => undefined);
  const timer = setTimeout(() => {
    timedOut = true;
    cancel();
  }, UPLOAD_TIMEOUT_MS);
  api.signal.addEventListener('abort', cancel);
  try {
    const result = await task.uploadAsync();
    if (!result) {
      return {
        error: timedOut
          ? { status: 'TIMEOUT_ERROR', error: 'The upload took too long' }
          : { status: 'CUSTOM_ERROR', error: 'Upload cancelled' },
      };
    }
    const data = parse(result.body);
    return result.status >= 200 && result.status < 300
      ? { data }
      : { error: { status: result.status, data } };
  } catch (error) {
    return { error: { status: 'FETCH_ERROR', error: String(error) } };
  } finally {
    clearTimeout(timer);
    api.signal.removeEventListener('abort', cancel);
  }
}

const headerValue = (value: string) => value.replace(/[\r\n]/g, ' ').replace(/"/g, '%22');

async function multipartBody(boundary: string, upload: UploadArgs['upload']) {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  for (const [key, value] of Object.entries(upload.fields ?? {})) {
    parts.push(
      encoder.encode(
        `--${boundary}\r\ncontent-disposition: form-data; name="${headerValue(key)}"\r\n\r\n${value}\r\n`,
      ),
    );
  }
  for (const file of upload.files) {
    parts.push(
      encoder.encode(
        `--${boundary}\r\ncontent-disposition: form-data; name="${headerValue(upload.field)}"; filename="${headerValue(file.name)}"\r\ncontent-type: ${file.mimeType}\r\n\r\n`,
      ),
      await new File(file.uri).bytes(),
      encoder.encode('\r\n'),
    );
  }
  parts.push(encoder.encode(`--${boundary}--\r\n`));
  const body = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    body.set(part, offset);
    offset += part.length;
  }
  return body;
}

async function multipartUpload(
  url: string,
  upload: UploadArgs['upload'],
  api: BaseQueryApi,
  token: string | null,
): Promise<{ data: unknown } | { error: FetchBaseQueryError }> {
  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort();
  api.signal.addEventListener('abort', onAbort);
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, UPLOAD_TIMEOUT_MS);
  try {
    const boundary = `----dsm${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
    const body = await multipartBody(boundary, upload);
    const response = await fetch(`${API_URL}${url}`, {
      method: 'POST',
      body,
      headers: {
        accept: 'application/json',
        'content-type': `multipart/form-data; boundary=${boundary}`,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      signal: controller.signal,
    });
    const data = parse(await response.text());
    return response.status >= 200 && response.status < 300
      ? { data }
      : { error: { status: response.status, data } };
  } catch (error) {
    if (timedOut) return { error: { status: 'TIMEOUT_ERROR', error: 'The upload took too long' } };
    if (controller.signal.aborted) return { error: { status: 'CUSTOM_ERROR', error: 'Upload cancelled' } };
    return { error: { status: 'FETCH_ERROR', error: String(error) } };
  } finally {
    clearTimeout(timer);
    api.signal.removeEventListener('abort', onAbort);
  }
}

export async function uploadQuery(
  { url, upload }: UploadArgs,
  api: BaseQueryApi,
  token: string | null,
): Promise<{ data: unknown } | { error: FetchBaseQueryError }> {
  return upload.files.length > 1
    ? multipartUpload(url, upload, api, token)
    : singleUpload(url, upload, api, token);
}
