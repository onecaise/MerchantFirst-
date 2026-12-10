import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { PrimaryButton } from '@/components/button';
import { Card } from '@/components/card';
import { ChoiceGrid } from '@/components/choice-tile';
import { MoneyField } from '@/components/money-field';
import { FromStatement, QuestionProgress } from '@/components/question-progress';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { CHANNELS, EARLY_TERMINATION, EQUIPMENT, INDUSTRIES, PRIORITIES, SALES } from '@/data/question-choices';
import { useQuestions, type Answers } from '@/state/questions';
import { space } from '@/theme';

const TOTAL_QUESTIONS = 7;

const toggle = <T,>(list: readonly T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const single = <T,>(v: T | undefined): T[] => (v == null ? [] : [v]);

interface Question {
  title: string;
  helper?: string;
  /** The answer key whose "From your statement" mark this screen shows. */
  key: keyof Answers;
  answered: (a: Answers) => boolean;
  Body: () => React.ReactNode;
}

const QUESTIONS: Question[] = [
  {
    title: 'What kind of business is it?',
    key: 'industry',
    answered: (a) => a.industry != null,
    Body: () => {
      const { answers, set } = useQuestions();
      return <ChoiceGrid choices={INDUSTRIES} selected={single(answers.industry)} onToggle={(v) => set('industry', v)} />;
    },
  },
  {
    title: 'How do customers pay?',
    helper: 'Choose all that apply.',
    key: 'channels',
    answered: (a) => a.channels.length > 0,
    Body: () => {
      const { answers, set } = useQuestions();
      return <ChoiceGrid multiple choices={CHANNELS} selected={answers.channels} onToggle={(v) => set('channels', toggle(answers.channels, v))} />;
    },
  },
  {
    title: "What's a typical sale?",
    key: 'typicalSale',
    answered: (a) => a.typicalSale != null,
    Body: () => {
      const { answers, set } = useQuestions();
      return <ChoiceGrid choices={SALES} selected={single(answers.typicalSale)} onToggle={(v) => set('typicalSale', v)} />;
    },
  },
  {
    title: 'Monthly card sales?',
    helper: 'Your total card sales in a typical month. A rough number is fine.',
    key: 'monthlyVolumeCents',
    answered: (a) => (a.monthlyVolumeCents ?? 0) > 0,
    Body: () => {
      const { answers, set } = useQuestions();
      return (
        <Card>
          <MoneyField
            valueCents={answers.monthlyVolumeCents}
            onChangeCents={(v) => set('monthlyVolumeCents', v)}
            accessibilityLabel="Monthly card sales in dollars"
          />
        </Card>
      );
    },
  },
  {
    title: 'What do you use to take payments?',
    helper: 'Choose all that apply. It helps find processors that work with what you already have.',
    key: 'equipment',
    answered: (a) => a.equipment.length > 0,
    Body: () => {
      const { answers, set } = useQuestions();
      return <ChoiceGrid multiple choices={EQUIPMENT} selected={answers.equipment} onToggle={(v) => set('equipment', toggle(answers.equipment, v))} />;
    },
  },
  {
    title: 'What matters most?',
    key: 'priority',
    answered: (a) => a.priority != null,
    Body: () => {
      const { answers, set } = useQuestions();
      return <ChoiceGrid columns={1} choices={PRIORITIES} selected={single(answers.priority)} onToggle={(v) => set('priority', v)} />;
    },
  },
  {
    title: 'Do you have an early termination fee?',
    helper: 'Some contracts charge a fee to leave early. It counts as a cost of switching.',
    key: 'earlyTermination',
    answered: (a) => a.earlyTermination === 'no' || a.earlyTermination === 'not_sure' || (a.earlyTermination === 'yes' && (a.earlyTerminationFeeCents ?? 0) > 0),
    Body: () => {
      const { answers, set } = useQuestions();
      return (
        <View style={{ gap: space.s4 }}>
          <ChoiceGrid columns={1} choices={EARLY_TERMINATION} selected={single(answers.earlyTermination)} onToggle={(v) => set('earlyTermination', v)} />
          {answers.earlyTermination === 'yes' ? (
            <Card>
              <Text variant="label" tone="inkMuted">How much is the fee?</Text>
              <MoneyField
                size="md"
                allowCents
                autoFocus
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

/** One business question per screen (spec v2 "Business questions"). Back is the native back gesture. */
export default function QuestionScreen() {
  const { step: raw } = useLocalSearchParams<{ step: string }>();
  const step = Math.min(Math.max(parseInt(raw ?? '1', 10) || 1, 1), TOTAL_QUESTIONS);
  const q = QUESTIONS[step - 1]!;
  const { answers, prefilled } = useQuestions();
  const last = step === TOTAL_QUESTIONS;
  return (
    <Screen
      footer={
        <PrimaryButton
          title={last ? 'Review what we share' : 'Continue'}
          disabled={!q.answered(answers)}
          onPress={() => router.push(last ? '/consent' : `/questions/${step + 1}`)}
        />
      }>
      <QuestionProgress step={step} total={TOTAL_QUESTIONS} />
      <View style={{ gap: space.s2 }}>
        <Text variant="title" accessibilityRole="header">{q.title}</Text>
        {q.helper ? <Text tone="inkMuted">{q.helper}</Text> : null}
        {prefilled.has(q.key) ? <FromStatement /> : null}
      </View>
      <q.Body />
    </Screen>
  );
}
