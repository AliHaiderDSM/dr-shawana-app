import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';
import type { UploadableFile } from '@/types/api';

const MB = 1024 * 1024;

export const MAX_UPLOAD_BYTES = 5 * MB;

export const MAX_UPLOAD_LABEL = `${MAX_UPLOAD_BYTES / MB} MB`;

export const MAX_UPLOAD_FILES = 5;

export const VOICE_TYPE = 'audio/mp4';

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const UPLOAD_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const;

// iPhone photos are HEIC/HEIF. They can be picked, but are converted to JPEG before upload,
// because the server and Android cannot show them.
const HEIC_TYPES = ['image/heic', 'image/heif'];

const PICKABLE_TYPES = [...UPLOAD_TYPES, ...HEIC_TYPES];

const EXTENSION_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
};

export function normalizeType(name: string, mimeType: string | null | undefined) {
  const type = mimeType?.toLowerCase() === 'image/jpg' ? 'image/jpeg' : mimeType?.toLowerCase();
  if (type && (UPLOAD_TYPES as readonly string[]).includes(type)) return type;
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  return EXTENSION_TYPES[ext] ?? type ?? '';
}

async function convertHeicToJpeg(file: UploadableFile): Promise<UploadableFile> {
  if (!HEIC_TYPES.includes(file.mimeType)) return file;
  try {
    const image = await ImageManipulator.manipulate(file.uri).renderAsync();
    const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
    let size: number | null = null;
    try {
      size = new File(result.uri).size;
    } catch {
      size = null;
    }
    return {
      uri: result.uri,
      name: file.name.replace(/\.(heic|heif)$/i, '') + '.jpg',
      mimeType: 'image/jpeg',
      size,
    };
  } catch {
    // Leave it as HEIC; validateFile then shows the normal "choose a photo" message.
    return file;
  }
}

export function validateFile(file: UploadableFile) {
  if (!(UPLOAD_TYPES as readonly string[]).includes(file.mimeType)) {
    return 'Choose a PDF or a photo (JPG, PNG or WebP).';
  }
  if (file.size !== null && file.size > MAX_UPLOAD_BYTES) {
    return `${file.name} is ${(file.size / MB).toFixed(2)} MB. Each file must be ${MAX_UPLOAD_LABEL} or smaller.`;
  }
  return null;
}

export async function pickDocumentFile(): Promise<UploadableFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: PICKABLE_TYPES,
    multiple: false,
    copyToCacheDirectory: true,
  });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  return convertHeicToJpeg({
    uri: asset.uri,
    name: asset.name,
    mimeType: normalizeType(asset.name, asset.mimeType),
    size: asset.size ?? null,
  });
}

export async function pickDocumentFiles(limit = MAX_UPLOAD_FILES): Promise<UploadableFile[]> {
  const result = await DocumentPicker.getDocumentAsync({
    type: PICKABLE_TYPES,
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (result.canceled) return [];
  return Promise.all(
    result.assets.slice(0, limit).map((asset) =>
      convertHeicToJpeg({
        uri: asset.uri,
        name: asset.name,
        mimeType: normalizeType(asset.name, asset.mimeType),
        size: asset.size ?? null,
      }),
    ),
  );
}

export async function pickImageFiles(limit = MAX_UPLOAD_FILES): Promise<UploadableFile[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.8,
    exif: false,
    allowsMultipleSelection: true,
    selectionLimit: limit,
    // iOS: ask the photo library for JPEG instead of HEIC.
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  if (result.canceled) return [];
  return Promise.all(
    result.assets.map((asset) => {
      const name = asset.fileName ?? `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      return convertHeicToJpeg({
        uri: asset.uri,
        name,
        mimeType: normalizeType(name, asset.mimeType ?? 'image/jpeg'),
        size: asset.fileSize ?? null,
      });
    }),
  );
}

export async function pickImageFile(camera: boolean): Promise<UploadableFile | null> {
  if (camera) {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Camera not allowed', 'Allow camera access in your phone settings to take a photo.');
      return null;
    }
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: 0.8,
    exif: false,
    // iOS: ask the photo library for JPEG instead of HEIC.
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  };
  const result = camera
    ? await ImagePicker.launchCameraAsync(options)
    : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const name = asset.fileName ?? `photo-${Date.now()}.jpg`;
  return convertHeicToJpeg({
    uri: asset.uri,
    name,
    mimeType: normalizeType(name, asset.mimeType ?? 'image/jpeg'),
    size: asset.fileSize ?? null,
  });
}

export function validateImage(file: UploadableFile) {
  if (!(IMAGE_TYPES as readonly string[]).includes(file.mimeType))
    return 'Choose a photo (JPG, PNG or WebP).';
  return validateFile(file);
}
