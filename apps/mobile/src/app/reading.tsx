import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Text } from '@/components/text';
import { space, useColors } from '@/theme';

/** Reading state. With the backend this waits on the reader job; for now it simulates the wait. */
export default function Reading() {
  const c = useColors();
  useEffect(() => {
    const t = setTimeout(() => router.replace('/fee-check'), 1600);
    return () => clearTimeout(t);
  }, []);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.s4, backgroundColor: c.surfaceSunken, padding: space.s6 }}>
      <ActivityIndicator size="large" color={c.brand} />
      <Text variant="headline">Reading your statement</Text>
      <Text tone="inkMuted" style={{ textAlign: 'center' }}>Finding every fee and sorting it. This takes about a minute.</Text>
    </View>
  );
}
