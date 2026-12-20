import { createAsyncStorage } from '@react-native-async-storage/async-storage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import {
  ActivityIndicator,
  StatusBar,
  StyleSheet,
  Text,
  useColorScheme,
} from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';
import { AppTabs } from './AppTabs';
import {
  getDeviceLanguageTag,
  i18n,
  isSupportedLanguage,
  type LanguagePreference,
} from './i18n';
import { brand, palettes, spacing, typeSize } from './theme';

const queryClient = new QueryClient();
const storage = createAsyncStorage('trainiq');
const languageKey = 'languagePreference';

export default function App() {
  const isDarkMode = useColorScheme() === 'dark';
  const palette = isDarkMode ? palettes.dark : palettes.light;
  const [preference, setPreference] = useState<LanguagePreference>();
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'failed'>(
    'idle',
  );
  const saving = useRef(false);

  useEffect(() => {
    let active = true;

    async function restorePreference() {
      const stored = await storage.getItem(languageKey).catch(() => null);
      if (!active) return;

      const restored = isSupportedLanguage(stored) ? stored : 'auto';
      await i18n.changeLanguage(getDeviceLanguageTag(restored));
      if (active) setPreference(restored);
    }

    restorePreference();
    return () => {
      active = false;
    };
  }, []);

  async function selectLanguage(next: LanguagePreference) {
    if (saving.current || (next === preference && saveStatus !== 'failed'))
      return;

    saving.current = true;
    setSaveStatus('saving');
    setPreference(next);

    try {
      await i18n.changeLanguage(getDeviceLanguageTag(next));
      if (next === 'auto') {
        await storage.removeItem(languageKey);
      } else {
        await storage.setItem(languageKey, next);
      }
      setSaveStatus('idle');
    } catch {
      setSaveStatus('failed');
    } finally {
      saving.current = false;
    }
  }

  return (
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <SafeAreaView
            edges={['top']}
            style={[styles.container, { backgroundColor: palette.background }]}
          >
            <StatusBar
              barStyle={isDarkMode ? 'light-content' : 'dark-content'}
            />
            <SafeAreaView edges={['left', 'right']}>
              <Text
                accessibilityLabel="TrainIQ"
                accessibilityRole="header"
                style={[styles.wordmark, { color: palette.accent }]}
              >
                trainiq<Text style={styles.wordmarkDot}>.</Text>
              </Text>
            </SafeAreaView>
            {preference === undefined ? (
              <ActivityIndicator
                accessible
                accessibilityLabel={i18n.t('overview.loading', {
                  lng: getDeviceLanguageTag(),
                })}
                color={palette.accent}
                style={styles.initializing}
              />
            ) : (
              <AppTabs
                isDarkMode={isDarkMode}
                preference={preference}
                onSelect={selectLanguage}
                isSaving={saveStatus === 'saving'}
                saveFailed={saveStatus === 'failed'}
              />
            )}
          </SafeAreaView>
        </SafeAreaProvider>
      </I18nextProvider>
    </QueryClientProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  wordmark: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 560,
    paddingHorizontal: spacing.page,
    paddingTop: spacing.lg,
    fontSize: typeSize.display,
    fontWeight: '900',
    letterSpacing: -1.6,
  },
  wordmarkDot: {
    color: brand.magenta,
  },
  initializing: {
    flex: 1,
    justifyContent: 'center',
  },
});
