import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';
import { PrimaryButton, SecondaryButton } from '@/components/button';
import { Card } from '@/components/card';
import { StatusScreen } from '@/components/status-screen';
import { Text } from '@/components/text';
import { space, useColors } from '@/theme';

const TIPS = ['Lay pages flat in good light', 'Include every page, even the fine print', 'A PDF from your processor works best'];

/**
 * "We couldn't read this one" (CantRead.png): the reader failed outright. Tips, then try again.
 * Preview: /reading?outcome=cant-read
 */
export default function CantRead() {
  const c = useColors();
  return (
    <StatusScreen
      icon="doc.questionmark"
      tint="warning"
      title="We couldn't read this one"
      body="The photos may be blurry, or some pages are missing."
      actions={
        <>
          <PrimaryButton title="Try again" onPress={() => router.dismissTo('/upload')} />
          <SecondaryButton title="Choose a PDF instead" onPress={() => router.dismissTo('/upload')} />
        </>
      }>
      <Card style={styles.tips}>
        {TIPS.map((tip) => (
          <View key={tip} style={styles.tip}>
            <SymbolView name="checkmark" size={16} weight="semibold" tintColor={c.brand} />
            <Text style={{ flex: 1 }}>{tip}</Text>
          </View>
        ))}
      </Card>
    </StatusScreen>
  );
}

const styles = StyleSheet.create({
  tips: { padding: space.s6, gap: space.s4 },
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: space.s3 },
});
