import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LanguagePreference } from './i18n';
import { spacing, surfaceRadius, type Palette, typeSize } from './theme';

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
    <View style={[styles.selector, { backgroundColor: palette.surface }]}>
      <Text style={[styles.caption, { color: palette.text }]}>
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
                  backgroundColor: pressed ? palette.selected : undefined,
                },
              ]}
            >
              <View
                style={[
                  styles.radio,
                  { borderColor: checked ? palette.accent : palette.muted },
                ]}
                aria-hidden
              >
                {checked && (
                  <View
                    style={[
                      styles.radioDot,
                      { backgroundColor: palette.accent },
                    ]}
                  />
                )}
              </View>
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
    borderRadius: surfaceRadius,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  caption: {
    fontSize: typeSize.body,
    fontWeight: '700',
  },
  options: {
    gap: spacing.xs,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: 12,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  optionLabel: {
    fontSize: typeSize.detail,
    flexShrink: 1,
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
