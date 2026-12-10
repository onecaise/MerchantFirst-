import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { space, useColors } from '@/theme';

/**
 * Scrolling screen on surface-sunken with the standard side margins. Footer holds the primary action
 * and rides above the keyboard on screens with text entry.
 */
export function Screen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const c = useColors();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: c.surfaceSunken }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={{ paddingHorizontal: space.s6, paddingBottom: space.s8, gap: space.s6 }}>
        {children}
      </ScrollView>
      {footer ? <View style={{ paddingHorizontal: space.s6, paddingTop: space.s3, paddingBottom: space.s8, gap: space.s2 }}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}
