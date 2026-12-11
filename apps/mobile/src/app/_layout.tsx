import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { Platform, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AnalysisProvider } from '@/state/analysis';
import { QuestionsProvider } from '@/state/questions';
import { UploadDraftProvider } from '@/upload/draft';
import { useColors } from '@/theme';

/**
 * Back chevron only, no title (Review.png, CantRead.png; consent follows them). Transparent only on iOS, where the
 * scroll view insets its content below the header; elsewhere a transparent header would sit on top of the title.
 */
const bareBack = { title: '', headerLargeTitle: false, headerTransparent: Platform.OS === 'ios' } as const;

export default function RootLayout() {
  const scheme = useColorScheme();
  const c = useColors();
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AnalysisProvider>
        <QuestionsProvider>
          <UploadDraftProvider>
            <ThemeProvider
              value={{
                ...(scheme === 'dark' ? DarkTheme : DefaultTheme),
                colors: { ...(scheme === 'dark' ? DarkTheme : DefaultTheme).colors, primary: c.brand, background: c.surfaceSunken },
              }}>
              <Stack
                screenOptions={{
                  headerLargeTitle: true,
                  headerShadowVisible: false,
                  headerLargeTitleShadowVisible: false,
                  headerStyle: { backgroundColor: c.surfaceSunken },
                  headerTintColor: c.brand,
                  headerTitleStyle: { color: c.ink },
                  headerBackButtonDisplayMode: 'minimal',
                }}>
                <Stack.Screen name="index" options={{ headerShown: false }} />
                <Stack.Screen name="upload" options={{ title: 'Add your statement' }} />
                <Stack.Screen
                  name="pages"
                  options={{ presentation: 'formSheet', headerShown: false, sheetGrabberVisible: true, sheetAllowedDetents: [0.6, 0.92] }}
                />
                <Stack.Screen name="reading" options={{ headerShown: false, gestureEnabled: false, animation: 'fade' }} />
                <Stack.Screen name="review" options={bareBack} />
                <Stack.Screen name="cant-read" options={bareBack} />
                <Stack.Screen name="fee-check" options={{ title: '', headerLargeTitle: false }} />
                <Stack.Screen name="fees" options={{ title: 'All line items' }} />
                <Stack.Screen
                  name="fee"
                  options={{ presentation: 'formSheet', headerShown: false, sheetGrabberVisible: true, sheetAllowedDetents: [0.92] }}
                />
                <Stack.Screen name="questions/[step]" options={{ headerShown: false }} />
                <Stack.Screen name="consent" options={bareBack} />
                <Stack.Screen name="quotes" options={{ title: 'Your best option' }} />
              </Stack>
            </ThemeProvider>
          </UploadDraftProvider>
        </QuestionsProvider>
      </AnalysisProvider>
    </GestureHandlerRootView>
  );
}
