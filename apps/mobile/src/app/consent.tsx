import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';
import { PrimaryButton } from '@/components/button';
import { Card } from '@/components/card';
import type { Choice } from '@/components/choice-tile';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { CHANNELS, EQUIPMENT, INDUSTRIES } from '@/data/question-choices';
import { sampleStatement } from '@/data/sample';
import { money, money0 } from '@/format';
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
  const s = sampleStatement;
  const shared: Array<[string, string]> = [
    ['Industry', labelsFor(INDUSTRIES, answers.industry ? [answers.industry] : [])],
    ['State', 'Your state only, not your address'],
    ['Monthly card sales', answers.monthlyVolumeCents ? money0(answers.monthlyVolumeCents) : 'Not answered'],
    ['Transactions', `${s.transactionCount.toLocaleString('en-US')} a month`],
    ['Average sale', s.transactionCount > 0 ? money(Math.round(s.totalVolumeCents / s.transactionCount)) : 'Not on your statement'],
    ['Payment mix', labelsFor(CHANNELS, answers.channels)],
    ['Fees by type', 'Totals for each type, not line by line'],
    ['Equipment', labelsFor(EQUIPMENT, answers.equipment)],
    ['Contract', contractStatus(answers)],
  ];
  const hidden = ['Business name', 'Your name', 'Address', 'Phone', 'Email', 'Account numbers'];

  return (
    <Screen footer={<PrimaryButton title="Send to processors" onPress={() => router.push('/quotes')} />}>
      <View style={styles.hero}>
        <View style={[styles.heroIcon, { backgroundColor: c.brandSoft }]}>
          <SymbolView name="lock.shield" size={44} tintColor={c.brand} weight="semibold" />
        </View>
        <Text variant="title" accessibilityRole="header" style={styles.center}>What processors will see</Text>
        <Text tone="inkMuted" style={styles.center}>
          Processors that serve businesses like yours get an anonymous summary and reply with quotes within 3 business days.
        </Text>
      </View>

      <View style={{ gap: space.s2 }}>
        <Text variant="caption" tone="inkMuted" style={styles.sectionHeader}>Shared with processors</Text>
        <Card style={{ gap: 0, paddingVertical: space.s1 }}>
          {shared.map(([label, value], i) => (
            <View
              key={label}
              accessible
              style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }]}>
              <Text variant="body">{label}</Text>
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
          A processor gets your contact details only if you choose to connect with them.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.s4, paddingTop: space.s4 },
  heroIcon: { width: space.s12 * 2, height: space.s12 * 2, borderRadius: space.s12, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  sectionHeader: { paddingHorizontal: space.s4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s3, minHeight: space.rowHeight, paddingVertical: space.s2, flexWrap: 'wrap' },
  value: { flex: 1, textAlign: 'right', minWidth: '40%' },
});
