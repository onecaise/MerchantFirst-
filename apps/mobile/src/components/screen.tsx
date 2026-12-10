import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { space, useColors } from '@/theme';

/**
 * Scrolling screen on surface-sunken with the standard side margins. Footer holds the primary action
 * and rides above the keyboard on screens with text entry. `header` is a fixed row above the scroll
 * area for screens that hide the native header (the question steps).
 */
export function Screen({ children, footer, header }: { children: ReactNode; footer?: ReactNode; header?: ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: c.surfaceSunken }}>
      {header ? <View style={{ paddingTop: insets.top }}>{header}</View> : null}
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={{ paddingHorizontal: space.s6, paddingTop: header ? space.s6 : 0, paddingBottom: space.s8, gap: space.s6 }}>
        {children}
      </ScrollView>
      {footer ? <View style={{ paddingHorizontal: space.s4, paddingTop: space.s3, paddingBottom: Math.max(insets.bottom, space.s4), gap: space.s2 }}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}
