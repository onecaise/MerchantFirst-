import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { Keyboard, StyleSheet, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { PrimaryButton } from '@/components/button';
import { Card } from '@/components/card';
import { ChoiceGrid } from '@/components/choice-tile';
import { MoneyField } from '@/components/money-field';
import { FromStatement, StepHeader } from '@/components/question-progress';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { CHANNELS, EARLY_TERMINATION, EQUIPMENT, INDUSTRIES, PRIORITIES, SALES } from '@/data/question-choices';
import { money } from '@/format';
import { useAnalysis } from '@/state/analysis';
import { analysisSource, averageSaleCents } from '@/state/combined';
import { useQuestions, type Answers } from '@/state/questions';
import { space } from '@/theme';

const TOTAL_QUESTIONS = 7;

const toggle = <T,>(list: readonly T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const single = <T,>(v: T | undefined): T[] => (v == null ? [] : [v]);

interface Question {
  title: string;
  /** At most 2 lines at default text size (34pt on a 393pt-wide screen). */
  /** One line under the title. Keep it to one line at default text size. */
  subtitle?: string;
  /** The answer key whose "Filled in from your statement" caption this screen shows. */
  key: keyof Answers;
  button?: string;
  answered: (a: Answers) => boolean;
  Body: (p: { scrollToEnd: () => void }) => React.ReactNode;
}

/** Copy and layout follow docs/mockups/Q1Type.png … Q7Contract.png and Questions.png (Q2). */
const QUESTIONS: Question[] = [
  {
    title: 'What kind of business is it?',
    subtitle: 'This sets your card rates.',
    key: 'industry',
    answered: (a) => a.industry != null,
    Body: function Industry() {
      const { answers, set } = useQuestions();
      return <ChoiceGrid choices={INDUSTRIES} selected={single(answers.industry)} onToggle={(v) => set('industry', v)} />;
    },
  },
  {
    title: 'How do customers pay?',
    subtitle: 'Pick all that apply.',
    key: 'channels',
    answered: (a) => a.channels.length > 0,
    Body: function Channels() {
      const { answers, set } = useQuestions();
      return <ChoiceGrid multiple height="tall" choices={CHANNELS} selected={answers.channels} onToggle={(v) => set('channels', toggle(answers.channels, v))} />;
    },
  },
  {
    title: "What's a typical sale?",
    subtitle: 'Small and large sales suit different pricing.',
    key: 'typicalSale',
    answered: (a) => a.typicalSale != null,
    Body: function Sale() {
      const { answers, set } = useQuestions();
      const average = averageSaleCents(useAnalysis().combined);
      return (
        <View style={styles.bodyGap}>
          <ChoiceGrid layout="rows" choices={SALES} selected={single(answers.typicalSale)} onToggle={(v) => set('typicalSale', v)} />
          {average != null ? <FromStatement text={`Your statement average is ${money(average)}`} /> : null}
        </View>
      );
    },
  },
  {
    title: 'How much do you take in cards?',
    subtitle: 'In a typical month.',
    key: 'monthlyVolumeCents',
    button: 'Looks right',
    answered: (a) => (a.monthlyVolumeCents ?? 0) > 0,
    Body: function Volume() {
      const { answers, set, prefilled } = useQuestions();
      const source = analysisSource(useAnalysis());
      return (
        <View style={styles.bodyGap}>
          <Card style={styles.volumeCard}>
            <Text variant="label" tone="inkMuted">Monthly card sales</Text>
            <MoneyField
              centered
              valueCents={answers.monthlyVolumeCents}
              onChangeCents={(v) => set('monthlyVolumeCents', v)}
              accessibilityLabel="Monthly card sales in dollars"
            />
            {prefilled.has('monthlyVolumeCents') ? (
              <FromStatement look="pill" text={`From ${source}`} />
            ) : null}
          </Card>
          <Text tone="inkMuted" style={styles.center}>Tap the number to change it.</Text>
        </View>
      );
    },
  },
  {
    title: 'What do you use to take payments?',
    // The mockup says "Options that work with it rank higher." Ranking is by savings only (CLAUDE.md rule 5).
    subtitle: "We'll look for options that work with it.",
    key: 'equipment',
    answered: (a) => a.equipment.length > 0,
    Body: function Gear() {
      const { answers, set } = useQuestions();
      return <ChoiceGrid multiple height="tall" choices={EQUIPMENT} selected={answers.equipment} onToggle={(v) => set('equipment', toggle(answers.equipment, v))} />;
    },
  },
  {
    title: 'What matters most to you?',
    subtitle: 'Pick one.',
    key: 'priority',
    answered: (a) => a.priority != null,
    Body: function Priority() {
      const { answers, set } = useQuestions();
      return <ChoiceGrid layout="rows" choices={PRIORITIES} selected={single(answers.priority)} onToggle={(v) => set('priority', v)} />;
    },
  },
  {
    title: 'Is there a fee to leave your contract?',
    key: 'earlyTermination',
    button: 'See my options',
    answered: (a) =>
      a.earlyTermination === 'no' || a.earlyTermination === 'not_sure' || (a.earlyTermination === 'yes' && (a.earlyTerminationFeeCents ?? 0) > 0),
    Body: function Contract({ scrollToEnd }) {
      const { answers, set } = useQuestions();
      const yes = answers.earlyTermination === 'yes';
      const input = useRef<TextInputInstance>(null);
      // "Yes" opens the fee field: focus it and scroll it into view, again once the keyboard is up.
      useEffect(() => {
        if (!yes) return;
        input.current?.focus();
        scrollToEnd();
        const sub = Keyboard.addListener('keyboardDidShow', scrollToEnd);
        return () => sub.remove();
      }, [yes, scrollToEnd]);
      return (
        <View style={styles.bodyGap}>
          <ChoiceGrid layout="rows" choices={EARLY_TERMINATION} selected={single(answers.earlyTermination)} onToggle={(v) => set('earlyTermination', v)} />
          {yes ? (
            <Card>
              <Text variant="label" tone="inkMuted">How much is the fee?</Text>
              <MoneyField
                size="md"
                allowCents
                inputRef={input}
                valueCents={answers.earlyTerminationFeeCents}
                onChangeCents={(v) => set('earlyTerminationFeeCents', v)}
                accessibilityLabel="Early termination fee in dollars"
              />
            </Card>
          ) : null}
        </View>
      );
    },
  },
];

/** One business question per screen (spec v2 "Business questions"). Back is the native swipe or the header chevron. */
export default function QuestionScreen() {
  const { step: raw } = useLocalSearchParams<{ step: string }>();
  const step = Math.min(Math.max(parseInt(raw ?? '1', 10) || 1, 1), TOTAL_QUESTIONS);
  const q = QUESTIONS[step - 1]!;
  const { answers, prefilled } = useQuestions();
  const last = step === TOTAL_QUESTIONS;
  // Q3 and Q4 show their own statement captions; the rest use the standard one under the answers.
  const showCaption = prefilled.has(q.key) && q.key !== 'monthlyVolumeCents' && q.key !== 'typicalSale';
  const scroll = useRef<ScrollViewInstance>(null);
  const reduceMotion = useReducedMotion();
  const scrollToEnd = useCallback(() => scroll.current?.scrollToEnd({ animated: !reduceMotion }), [reduceMotion]);
  return (
    <Screen
      scrollRef={scroll}
      header={<StepHeader step={step} total={TOTAL_QUESTIONS} />}
      footer={
        <PrimaryButton
          title={q.button ?? 'Next'}
          disabled={!q.answered(answers)}
          onPress={() => router.push(last ? '/consent' : `/questions/${step + 1}`)}
        />
      }>
      <View style={{ gap: space.s2 }}>
        <Text variant="title" accessibilityRole="header">{q.title}</Text>
        {q.subtitle ? <Text tone="inkMuted">{q.subtitle}</Text> : null}
      </View>
      <View style={styles.bodyGap}>
        <q.Body scrollToEnd={scrollToEnd} />
        {showCaption ? <FromStatement /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bodyGap: { gap: space.s6 },
  volumeCard: { alignItems: 'center', gap: space.s3, paddingVertical: space.s8 },
  center: { textAlign: 'center' },
});
