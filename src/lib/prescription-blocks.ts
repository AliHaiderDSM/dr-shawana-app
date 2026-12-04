export const PRESCRIPTION_CATEGORY_LABELS: Record<string, string> = {
  lab: 'Lab tests',
  imaging: 'Imaging',
  genetic: 'Genetic tests',
  supplement: 'Supplements',
  medicine: 'Medicines',
  glp: 'GLP',
  skin_care: 'Skin care',
  hair_care: 'Hair care',
  bhrt: 'BHRT',
  symptom: 'Symptom care',
};

export type NoteKey = 'blood' | 'imaging' | 'supplements' | 'skinCare' | 'hairCare';

const BLOCKS: { title: string; categories: string[]; note?: NoteKey }[] = [
  { title: 'Blood work', categories: ['lab'], note: 'blood' },
  { title: 'Imaging', categories: ['imaging', 'genetic'], note: 'imaging' },
  { title: 'Supplements', categories: ['supplement', 'medicine', 'glp'], note: 'supplements' },
  { title: 'Skin care', categories: ['skin_care'], note: 'skinCare' },
  { title: 'Hair care', categories: ['hair_care'], note: 'hairCare' },
  { title: 'Treatments', categories: ['bhrt'] },
  { title: 'Symptoms', categories: ['symptom'] },
];

const KNOWN = new Set(BLOCKS.flatMap((b) => b.categories));

export interface BlockItem {
  category: string;
  groupName: string | null;
}

export interface PrescriptionBlock<T> {
  title: string;
  note?: NoteKey;
  groups: { name: string; items: T[] }[];
}

function groupsOf<T extends BlockItem>(items: T[]) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const name = item.groupName?.trim() || PRESCRIPTION_CATEGORY_LABELS[item.category] || 'Other';
    groups.set(name, [...(groups.get(name) ?? []), item]);
  }
  return [...groups].map(([name, grouped]) => ({ name, items: grouped }));
}

export function prescriptionBlocks<T extends BlockItem>(items: T[]): PrescriptionBlock<T>[] {
  const blocks = BLOCKS.map((block) => ({
    title: block.title,
    note: block.note,
    groups: groupsOf(items.filter((item) => block.categories.includes(item.category))),
  }));
  const other = items.filter((item) => !KNOWN.has(item.category));
  return [...blocks, { title: 'Other', groups: groupsOf(other) }].filter((block) => block.groups.length > 0);
}

export const usesGroupHowToUse = (item: { category?: string }) => item.category === 'bhrt';

export function groupHowToUse(items: { category?: string; instructions?: string | null }[]) {
  return [
    ...new Set(
      items
        .filter(usesGroupHowToUse)
        .map((item) => item.instructions?.trim() ?? '')
        .filter(Boolean),
    ),
  ];
}
