import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/app-text';
import {
  groupHowToUse,
  type NoteKey,
  prescriptionBlocks,
  usesGroupHowToUse,
} from '@/lib/prescription-blocks';
import { colors, radius, space } from '@/theme/tokens';

const NOTE_LABELS: Record<NoteKey, string> = {
  blood: 'Additional notes (blood work)',
  imaging: 'Additional notes (imaging)',
  supplements: 'Additional notes (supplements)',
  skinCare: 'Additional notes (skin care)',
  hairCare: 'Additional notes (hair care)',
};

export interface SectionItem {
  category: string;
  groupName: string | null;
  name: string;
  dose: string | null;
  instructions: string | null;
  optional?: boolean;
}

export function PrescriptionHeading({ title }: { title: string }) {
  return (
    <View style={styles.heading}>
      <AppText
        variant="subheading"
        weight="bold"
        tone="primary"
        accessibilityRole="header"
        style={styles.upper}
      >
        {title}
      </AppText>
    </View>
  );
}

function ItemText({ item, first }: { item: SectionItem; first: boolean }) {
  return (
    <AppText>
      {first ? '' : '\n'}
      <AppText weight="bold" style={styles.bullet}>
        {'•  '}
      </AppText>
      <AppText weight="semibold">{item.name}</AppText>
      {item.dose ? ` — ${item.dose}` : ''}
      {item.optional ? <AppText tone="muted"> (optional)</AppText> : null}
      {item.instructions && !usesGroupHowToUse(item) ? (
        <AppText variant="label" tone="muted">
          {`\n     How to use: ${item.instructions}`}
        </AppText>
      ) : null}
    </AppText>
  );
}

export function HowToUseBox({ lines }: { lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <View style={styles.howToUse}>
      <AppText weight="semibold">How to use:</AppText>
      {lines.map((text) => (
        <AppText key={text} selectable variant="label" tone="muted">
          {text}
        </AppText>
      ))}
    </View>
  );
}

export function PrescriptionSections({
  items,
  notes,
}: {
  items: SectionItem[];
  notes?: Partial<Record<NoteKey, string | null>> | null;
}) {
  return (
    <View style={styles.blocks}>
      {prescriptionBlocks(items).map((block) => {
        const note = block.note ? notes?.[block.note]?.trim() : null;
        return (
          <View key={block.title} style={styles.block}>
            <PrescriptionHeading title={block.title} />
            {block.groups.map((group) => {
              const howToUse = groupHowToUse(group.items);
              return (
                <View key={group.name} style={styles.group}>
                  <AppText selectable style={styles.body}>
                    <AppText variant="label" weight="semibold" tone="muted">
                      {group.name}
                    </AppText>
                    {'\n'}
                    {group.items.map((item, index) => (
                      <ItemText key={`${group.name}-${index}`} item={item} first={index === 0} />
                    ))}
                  </AppText>
                  <HowToUseBox lines={howToUse} />
                </View>
              );
            })}
            {note && block.note ? (
              <AppText selectable variant="label" tone="muted" style={styles.note}>
                <AppText variant="label" weight="semibold" tone="muted">
                  {`${NOTE_LABELS[block.note]}: `}
                </AppText>
                {note}
              </AppText>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: space.lg },
  block: { gap: space.sm },
  group: { gap: space.sm },
  howToUse: {
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  heading: {
    paddingBottom: space.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  upper: { textTransform: 'uppercase', letterSpacing: 0.6 },
  note: { lineHeight: 22 },
  body: { lineHeight: 24 },
  bullet: { color: colors.primary },
});
