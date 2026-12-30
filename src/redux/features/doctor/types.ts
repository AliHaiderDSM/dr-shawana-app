import type { PrescriptionNotes } from '@/redux/features/prescriptions';
import type { UploadableFile } from '@/types/api';

export interface DoctorHome {
  doctor: { id: string; name: string; details: string | null; branch: string };
  counts: {
    patients: number;
    appointments?: number;
    today: number;
    completedToday: number;
    upcoming: number;
    unread: number;
  };
  schedule: {
    id: string;
    appointmentNo: number;
    repeatNo?: number | null;
    date: string;
    timeFrom: string;
    timeTo: string;
    status: string;
    visitType: string;
    mode: string;
    branch: string;
    patient: { id: string; name: string; phone: string };
  }[];
  chats: {
    conversationId: string;
    patient: { id: string; name: string };
    lastMessage: string | null;
    lastMessageMine?: boolean;
    lastMessageAt: string | null;
    unread: number;
  }[];
}

export type AppointmentsWhen = 'upcoming' | 'past';

export interface DoctorAppointment {
  id: string;
  appointmentNo: number;
  repeatNo?: number | null;
  date: string;
  timeFrom: string;
  timeTo: string;
  status: string;
  visitType: string;
  mode: string;
  issues: string | null;
  branch: string;
  patient: { id: string; name: string; phone: string };
}

export interface DoctorAppointmentsPage {
  items: DoctorAppointment[];
  page: number;
  hasMore: boolean;
}

export interface DoctorPatient {
  id: string;
  patientNo: number;
  name: string;
  phone: string;
  city: string;
  age: number | null;
  lastVisit: string | null;
  nextVisit: string | null;
  visits: number;
  conversationId: string | null;
  unread: number;
  pinnedAt: string | null;
  archived: boolean;
  markedUnread: boolean;
  lastMessage: string | null;
  lastMessageMine?: boolean;
  lastMessageAt: string | null;
  tagColors: string[];
  tags: { name: string; color: string }[];
}

export interface PatientFileAppointment {
  id: string;
  appointmentNo: number;
  repeatNo?: number | null;
  date: string;
  timeFrom: string;
  timeTo: string;
  status: string;
  visitType: string;
  mode: string;
  issues: string | null;
  remark: string | null;
  doctor: string | null;
  branch: string;
  mine: boolean;
}

export interface FollowupChange {
  via: 'dashboard' | 'app';
  at: string;
  by: string | null;
}

export interface PatientFilePrescription {
  id: string;
  prescriptionNo: number;
  date: string;
  diagnosis: string;
  followupDate: string | null;
  followupChange?: FollowupChange | null;
  planTreatment: string | null;
  notes: PrescriptionNotes | null;
  consultationId?: string | null;
  doctor: string | null;
  branch?: string | null;
  editable?: boolean;
  items: {
    category: string;
    groupName: string;
    name: string;
    dose: string | null;
    instructions: string | null;
  }[];
}

export interface PlanOption {
  id: string;
  category: string;
  groupName: string;
  name: string;
  dose: string | null;
}

export interface PlanOptions {
  medicines: PlanOption[];
  bloodWork: PlanOption[];
  imaging?: PlanOption[];
}

export interface PlanItem {
  catalogItemId: string;
  kind: 'medicine' | 'blood_work' | 'imaging';
  category: string;
  groupName: string;
  name: string;
  dose: string | null;
  instructions?: string | null;
}

export interface PatientFilePlan {
  id: string;
  date: string;
  plan: string | null;
  items?: PlanItem[];
  doctor: string | null;
  branch?: string | null;
  createdAt: string | null;
  editable: boolean;
}

export interface PatientFileRemark {
  consultationId: string;
  date: string;
  appointmentNo: number;
  repeatNo?: number | null;
  doctor: string | null;
  branch?: string | null;
  remarks: string | null;
  updatedAt: string | null;
  editable: boolean;
}

export interface PatientFileRecord {
  id: string;
  type: 'medical_record' | 'imaging';
  date: string;
  note: string | null;
  uploadedByPatient: boolean;
  uploadedBy?: { by: 'patient' | 'doctor' | 'clinic'; name: string | null } | null;
  branch?: string | null;
  createdAt?: string | null;
  files: { id: string; name: string; contentType: string }[];
}

export interface PatientFile {
  patient: {
    id: string;
    patientNo: number;
    name: string;
    phone: string;
    age: number | null;
    dateOfBirth: string | null;
    city: string;
    country: string | null;
    weightKg: string | null;
    heightCm: string | null;
  };
  conversationId: string | null;
  appointments: PatientFileAppointment[];
  prescriptions: PatientFilePrescription[];
  remarks: PatientFileRemark[];
  plans?: PatientFilePlan[];
  records: PatientFileRecord[];
  bloodWork?: BloodWork;
  educationalResources?: EducationalResources | null;
}

export type YesNo = 'yes' | 'no' | null;

export const EDUCATIONAL_RESOURCE_FIELDS = [
  { key: 'glpDietPlan', label: 'GLP diet plan' },
  { key: 'generalDietPlan', label: 'General diet plan' },
  { key: 'liverDetox', label: 'Liver detox' },
  { key: 'skinCareRoutine', label: 'Skin care routine' },
  { key: 'hairCareRoutine', label: 'Hair care routine' },
  { key: 'pcos', label: 'PCOS' },
] as const;

export type EducationalResourceKey = (typeof EDUCATIONAL_RESOURCE_FIELDS)[number]['key'];

export type EducationalResourceValues = Record<EducationalResourceKey, YesNo>;

export interface EducationalResources {
  consultationId: string;
  date: string;
  appointmentNo: number;
  repeatNo?: number | null;
  values: EducationalResourceValues;
}

export type BloodTest =
  | 'fsh'
  | 'estradiol'
  | 'testosterone_free'
  | 'testosterone_total'
  | 'dhea_s'
  | 'vit_d3'
  | 'tsh'
  | 'ferritin'
  | 'b12'
  | 'progesterone'
  | 'lh'
  | 'shbg'
  | 'prolactin'
  | 'amh'
  | 'cortisol';

export interface BloodPoint {
  date: string;
  value: number;
  unit?: string;
  qualifier?: '<' | '>' | null;
  us?: string | null;
  international?: string | null;
}

export interface BloodWork {
  dates: string[];
  tests: { test: BloodTest; unit: string; points: BloodPoint[] }[];
}

export interface DoctorProfile {
  id: string;
  displayName: string;
  details: string | null;
  branch: string;
  phone: string | null;
  firstName: string;
  lastName: string;
  email: string;
  username: string;
}

export interface UpdateDoctorProfileInput {
  displayName: string;
  details: string | null;
  phone: string | null;
  firstName: string;
  lastName: string;
}

export interface DoctorTag {
  id: string;
  name: string;
  color: string;
  patientCount: number;
}

export interface DoctorPatientTag {
  id: string;
  name: string;
  color: string;
  patientCount: number;
  hasPatient?: boolean;
}

export interface AddPatientTagInput {
  tagId?: string;
  name?: string;
  color?: string;
}

export interface TaggedPatient {
  id: string;
  patientNo: number | null;
  name: string;
  phone: string;
  city: string;
  age: number | null;
  visits: number;
  lastVisit: string | null;
}

export interface DoctorTagDetail {
  id: string;
  name: string;
  color: string;
  patientCount: number;
  patients: TaggedPatient[];
}

export interface SendDoctorMessageInput {
  conversationId: string;
  body: string;
  file: UploadableFile | null;
  replyToId?: string | null;
  durationMs?: number | null;
}

export interface OrganizeDoctorChatInput {
  conversationId: string;
  pinned?: boolean;
  archived?: boolean;
  unread?: boolean;
}
