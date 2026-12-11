import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';
import { PrimaryButton } from '@/components/button';
import { Card } from '@/components/card';
import type { Choice } from '@/components/choice-tile';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { CHANNELS, EQUIPMENT, INDUSTRIES } from '@/data/question-choices';
import { sampleBusiness } from '@/data/sample';
import { money, money0 } from '@/format';
import { useAnalysis } from '@/state/analysis';
import { averageSaleCents } from '@/state/combined';
import { useQuestions, type Answers } from '@/state/questions';
import { space, useColors } from '@/theme';

const labelsFor = <T extends string>(choices: Choice<T>[], values: readonly T[]) =>
  choices.filter((c) => values.includes(c.value)).map((c) => c.label).join(', ') || 'Not answered';

function contractStatus(a: Answers): string {
  if (a.earlyTermination === 'yes') return `Fee to leave: ${money(a.earlyTerminationFeeCents ?? 0)}`;
  if (a.earlyTermination === 'no') return 'No fee to leave';
  if (a.earlyTermination === 'not_sure') return 'Not sure about a fee to leave';
  return 'Not answered';
}

/**
 * Consent before a quote request (spec v2 "Processing quotes", rule 5a): exactly what goes into the
 * anonymous summary, and what stays private until the merchant taps Connect.
 */
export default function Consent() {
  const c = useColors();
  const { answers } = useQuestions();
  const s = useAnalysis().combined;
  const average = averageSaleCents(s);
  // [label, value, caption under the label]
  const shared: Array<[string, string, string?]> = [
    ['Industry', labelsFor(INDUSTRIES, answers.industry ? [answers.industry] : [])],
    ['State', sampleBusiness.state, 'Not your address'],
    ['Monthly card sales', answers.monthlyVolumeCents ? money0(answers.monthlyVolumeCents) : 'Not answered'],
    ['Transactions', `${s.transactionCount.toLocaleString('en-US')} a month`],
    ['Average sale', average != null ? money(average) :'Not on your statement'],
    ['Payment mix', labelsFor(CHANNELS, answers.channels)],
    ['Fees by type', 'Totals for each type, not line by line'],
    ['Equipment', labelsFor(EQUIPMENT, answers.equipment)],
    ['Contract', contractStatus(answers)],
  ];
  const hidden = ['Business name', 'Your name', 'Address', 'Phone', 'Email', 'Account numbers'];

  return (
    <Screen footer={<PrimaryButton title="Send to processors" onPress={() => router.push('/quotes')} />}>
      {/* No mockup: styled like Questions.png and Review.png (large title, one-line subtitle, cards, pill button). */}
      <View style={{ gap: space.s2 }}>
        <Text variant="title" accessibilityRole="header">What processors will see</Text>
        <Text tone="inkMuted">Anonymous until you choose to connect.</Text>
      </View>

      <View style={{ gap: space.s2 }}>
        <Text variant="caption" tone="inkMuted" style={styles.sectionHeader}>Shared with processors</Text>
        <Card style={{ gap: 0, paddingVertical: space.s1 }}>
          {shared.map(([label, value, caption], i) => (
            <View
              key={label}
              accessible
              accessibilityLabel={caption ? `${label}: ${value}. ${caption}` : `${label}: ${value}`}
              style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }]}>
              <View style={styles.label}>
                <Text variant="body">{label}</Text>
                {caption ? <Text variant="caption" tone="inkMuted">{caption}</Text> : null}
              </View>
              <Text variant="label" tone="inkMuted" style={styles.value}>{value}</Text>
            </View>
          ))}
        </Card>
      </View>

      <View style={{ gap: space.s2 }}>
        <Text variant="caption" tone="inkMuted" style={styles.sectionHeader}>Not shared</Text>
        <Card style={{ gap: 0, paddingVertical: space.s1 }}>
          {hidden.map((label, i) => (
            <View
              key={label}
              accessible
              accessibilityLabel={`${label}: not shared`}
              style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }]}>
              <SymbolView name="eye.slash" size={18} tintColor={c.inkMuted} />
              <Text variant="body" style={{ flex: 1 }}>{label}</Text>
            </View>
          ))}
        </Card>
        <Text variant="caption" tone="inkMuted" style={styles.sectionHeader}>
          Processors that serve businesses like yours reply within 3 business days. One gets your contact details only if you connect with them.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionHeader: { paddingHorizontal: space.s4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s3, minHeight: space.rowHeight, paddingVertical: space.s3, flexWrap: 'wrap' },
  label: { flexShrink: 1 },
  value: { flex: 1, textAlign: 'right', minWidth: '40%' },
});
