import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LanguagePreference } from './i18n';
import { spacing, type Palette, typeSize } from './theme';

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
  palette,
}: {
  preference: LanguagePreference;
  onSelect: (preference: LanguagePreference) => void;
  isSaving: boolean;
  saveFailed: boolean;
  palette: Palette;
}) {
  const { t } = useTranslation();
  const options = [
    { value: 'auto' as const, label: t('language.automatic') },
    ...languageOptions,
  ];

  return (
    <View style={styles.selector}>
      <Text style={[styles.caption, { color: palette.muted }]}>
        {t('language.label')}
      </Text>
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
              style={({ pressed }) => [
                styles.option,
                {
                  backgroundColor:
                    checked || pressed ? palette.selected : palette.surface,
                  borderColor: checked ? palette.accent : palette.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.optionLabel,
                  { color: checked ? palette.accent : palette.text },
                  checked && styles.checked,
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {saveFailed && (
        <View>
          <Text
            accessibilityRole="alert"
            style={[styles.optionLabel, { color: palette.muted }]}
          >
            {t('language.saveError')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              onSelect(preference);
            }}
            style={styles.retry}
          >
            <Text style={[styles.checked, { color: palette.accent }]}>
              {t('language.retry')}
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  selector: {
    gap: spacing.sm,
  },
  caption: {
    fontSize: typeSize.label,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  option: {
    justifyContent: 'center',
    minHeight: 44,
    maxWidth: '100%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderRadius: 12,
  },
  optionLabel: {
    fontSize: typeSize.detail,
  },
  checked: {
    fontWeight: '700',
  },
  retry: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
  },
});
