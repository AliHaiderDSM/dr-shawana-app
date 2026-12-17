import type { DocumentType } from '@/redux/features/documents';

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  medical_record: 'Blood / Lab Report',
  imaging: 'Ultrasound / X-ray',
};

export const DOCUMENT_TYPE_HINTS: Record<DocumentType, string> = {
  medical_record: 'Blood, hormone, vitamin tests (photo or PDF)',
  imaging: 'Mammogram, DEXA, MRI, CT scan (photo or PDF)',
};
