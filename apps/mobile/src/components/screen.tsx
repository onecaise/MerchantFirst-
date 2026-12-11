import { useId, useState, type ReactNode, type RefObject } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { space, useColors } from '@/theme';

/** Before the footer is measured: one pill button plus its padding. Replaced by the real height on first layout. */
const FOOTER_ESTIMATE = space.s12 * 2;

/**
 * Scrolling screen on surface-sunken with the standard side margins.
 *
 * `footer` holds the primary action. It floats over the bottom of the scroll area on a fade from transparent to the
 * screen background, and the scroll content is padded by the footer's measured height (safe area included), so the
 * last item always scrolls clear of it. It rides above the keyboard on screens with text entry.
 * `header` is a fixed row above the scroll area for screens that hide the native header (the question steps).
 */
export function Screen({
  children,
  footer,
  header,
  scrollRef,
}: {
  children: ReactNode;
  footer?: ReactNode;
  header?: ReactNode;
  scrollRef?: RefObject<ScrollViewInstance | null>;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [footerHeight, setFooterHeight] = useState(FOOTER_ESTIMATE + insets.bottom);
  const fadeId = `fade-${useId().replace(/:/g, '')}`;
  const bottomPad = footer ? footerHeight + space.s4 : space.s8;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.surfaceSunken }}>
      <View style={{ flex: 1 }}>
        {header ? <View style={{ paddingTop: insets.top }}>{header}</View> : null}
        <ScrollView
          ref={scrollRef}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          scrollIndicatorInsets={{ bottom: footer ? footerHeight - insets.bottom : 0 }}
          contentContainerStyle={{ paddingHorizontal: space.s6, paddingTop: header ? space.s6 : 0, paddingBottom: bottomPad, gap: space.s6 }}>
          {children}
        </ScrollView>
        {footer ? (
          <View
            style={styles.footer}
            onLayout={(e) => setFooterHeight(Math.ceil(e.nativeEvent.layout.height))}>
            <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Svg height={space.s6} width="100%">
              <Defs>
                <LinearGradient id={fadeId} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={c.surfaceSunken} stopOpacity={0} />
                  <Stop offset="1" stopColor={c.surfaceSunken} stopOpacity={1} />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${fadeId})`} />
            </Svg>
            </View>
            <View
              style={{
                backgroundColor: c.surfaceSunken,
                paddingHorizontal: space.s4,
                paddingTop: space.s1,
                paddingBottom: Math.max(insets.bottom, space.s4),
                gap: space.s2,
              }}>
              {footer}
            </View>
          </View>
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
