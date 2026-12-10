import { router } from 'expo-router';
import { PrimaryButton, SecondaryButton } from '@/components/button';
import { StatusScreen } from '@/components/status-screen';
import { Text } from '@/components/text';

/**
 * "We're double-checking" (Review.png): the read came back below the confidence threshold, so the
 * statement waits in the admin review queue (CLAUDE.md rule 9) and no figures are shown yet.
 * Preview: /reading?outcome=review
 */
export default function Review() {
  return (
    <StatusScreen
      icon="doc.text.magnifyingglass"
      tint="brand"
      title="We're double-checking"
      body="A few lines were hard to read, so someone on our team will check them before you see your results."
      actions={
        <>
          <PrimaryButton title="OK" onPress={() => router.dismissTo('/')} />
          <SecondaryButton title="Retake blurry pages" onPress={() => router.dismissTo('/upload')} />
        </>
      }>
      <Text variant="label" tone="inkMuted" style={{ textAlign: 'center' }}>Usually within a few hours. We'll notify you.</Text>
    </StatusScreen>
  );
}
