import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LanguagePreference } from './i18n';

const languageOptions = [
  { value: 'en', label: 'English' },
  { value: 'fr', label: 'Français' },
  { value: 'es', label: 'Español' },
] as const;

export function LanguageSelector({
  preference,
  onSelect,
  isSaving,
  saveFailed,
  color,
}: {
  preference: LanguagePreference;
  onSelect: (preference: LanguagePreference) => void;
  isSaving: boolean;
  saveFailed: boolean;
  color: string;
}) {
  const { t } = useTranslation();
  const options = [
    { value: 'auto' as const, label: t('language.automatic') },
    ...languageOptions,
  ];

  return (
    <View style={styles.selector}>
      <Text style={{ color }}>{t('language.label')}</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('language.label')}
        style={styles.options}
      >
        {options.map(({ value, label }) => {
          const checked = value === preference;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ checked, disabled: isSaving }}
              disabled={isSaving}
              onPress={() => {
                onSelect(value);
              }}
              style={styles.option}
            >
              <Text style={[{ color }, checked && styles.checked]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {saveFailed && (
        <View>
          <Text accessibilityRole="alert" style={{ color }}>
            {t('language.saveError')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onSelect(preference);
            }}
            style={styles.option}
          >
            <Text style={{ color }}>{t('language.retry')}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  selector: {
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  option: {
    justifyContent: 'center',
    minHeight: 44,
  },
  checked: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
