import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QuestionsProvider } from '@/state/questions';
import { useColors } from '@/theme';

export default function RootLayout() {
  const scheme = useColorScheme();
  const c = useColors();
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QuestionsProvider>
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
            <Stack.Screen name="index" options={{ title: '', headerLargeTitle: false, headerTransparent: true }} />
            <Stack.Screen name="upload" options={{ title: 'Add a statement' }} />
            <Stack.Screen name="reading" options={{ headerShown: false, gestureEnabled: false, animation: 'fade' }} />
            <Stack.Screen name="fee-check" options={{ title: 'Fee Check', headerBackVisible: false }} />
            <Stack.Screen name="fees" options={{ title: 'Every fee' }} />
            <Stack.Screen name="questions/[step]" options={{ title: 'Get quotes', headerLargeTitle: false }} />
            <Stack.Screen name="consent" options={{ title: 'Before we send', headerLargeTitle: false }} />
            <Stack.Screen name="quotes" options={{ title: 'Processing quotes' }} />
          </Stack>
        </ThemeProvider>
      </QuestionsProvider>
    </GestureHandlerRootView>
  );
}
