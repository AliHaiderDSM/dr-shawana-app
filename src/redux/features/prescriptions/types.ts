export interface PrescriptionSummary {
  id: string;
  prescriptionNo: number;
  date: string;
  doctor: string | null;
  diagnosis: string;
  followupDate: string | null;
  itemCount: number;
  appointmentId: string | null;
}

export interface TreatmentPlan {
  id: string;
  date: string;
  plan: string | null;
  doctor: string | null;
  branch: string | null;
  createdAt: string;
  updatedAt: string;
  medicines: {
    name: string;
    dose: string | null;
    groupName: string;
    category?: string;
    instructions?: string | null;
  }[];
  bloodWork: { name: string; groupName: string }[];
  imaging?: { name: string; groupName: string }[];
}

export interface PrescriptionItem {
  id: string;
  category: string;
  groupName: string | null;
  name: string;
  dose: string | null;
  instructions: string | null;
  optional: boolean;
}

export type PrescriptionNotes = Partial<
  Record<'blood' | 'imaging' | 'supplements' | 'skinCare' | 'hairCare', string | null>
>;

export interface PrescriptionDetail extends PrescriptionSummary {
  planTreatment: string | null;
  notes: PrescriptionNotes | null;
  items: PrescriptionItem[];
}
