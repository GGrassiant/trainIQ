import { useIsFocused, useNavigation } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  emptyDraft,
  parseDraft,
  previewRestDays,
  toDraft,
  type PhilosophyRead,
  type TargetField,
  type TrainingTargetsDraft,
} from '@trainiq/training-philosophy';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { Button, PaperProvider, TextInput } from 'react-native-paper';
import { trainingPhilosophyTheme } from './paperTheme';
import NativeHaptics from './specs/NativeHaptics';
import { palettes, spacing, surfaceRadius, typeSize } from './theme';
import {
  readTrainingPhilosophy,
  saveTrainingPhilosophy,
} from './trainingPhilosophy';

type Feedback = 'incomplete' | 'saved' | 'error' | null;

const queryKey = ['trainingPhilosophy'];
const fields: TargetField[] = [
  'activeDaysPerWeek',
  'cardioSessionsPerWeek',
  'strengthSessionsPerWeek',
];

export function TrainingPhilosophyForm() {
  const { t, i18n } = useTranslation();
  const dark = useColorScheme() === 'dark';
  const palette = dark ? palettes.dark : palettes.light;
  const focused = useIsFocused();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<TrainingTargetsDraft | null>(null);
  const [savedRestDays, setSavedRestDays] = useState<number | null>(null);
  const [activeDaysEdited, setActiveDaysEdited] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [invalidFields, setInvalidFields] = useState<TargetField[]>([]);
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => readTrainingPhilosophy(signal),
    enabled: focused,
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: saveTrainingPhilosophy,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey });
    },
    onSuccess: async result => {
      if (result.status === 'invalid') {
        setInvalidFields(result.fields);
        return;
      }
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<PhilosophyRead>(queryKey, result);
      setDraft(null);
      setActiveDaysEdited(false);
      setFeedback('saved');
      if (!navigation.isFocused()) return;
      if (Platform.OS === 'ios') {
        AccessibilityInfo.announceForAccessibility(i18n.t('philosophy.saved'));
      }
      if (result.status === 'saved') {
        try {
          NativeHaptics?.notifySuccess();
        } catch {
          // A native invocation error must not reject the successful mutation.
        }
      }
    },
    onError: () => setFeedback('error'),
  });

  const saved = query.data?.status === 'saved' ? query.data.philosophy : null;
  const current = draft ?? (saved ? toDraft(saved) : emptyDraft);
  let restDays = draft ? savedRestDays : saved?.restDaysPerWeek ?? null;
  if (activeDaysEdited) restDays = previewRestDays(current.activeDaysPerWeek);
  let feedbackText = t('philosophy.invalid');
  if (feedback === 'saved') feedbackText = t('philosophy.saved');
  if (feedback === 'error') feedbackText = t('philosophy.saveError');

  function changeTarget(field: TargetField, value: string) {
    if (draft === null) setSavedRestDays(saved?.restDaysPerWeek ?? null);
    if (field === 'activeDaysPerWeek') setActiveDaysEdited(true);
    setDraft({ ...current, [field]: value });
    setInvalidFields(previous => previous.filter(item => item !== field));
    setFeedback(null);
  }

  function save() {
    if (mutation.isPending) return;
    const targets = parseDraft(current);
    setInvalidFields([]);
    if (!targets) {
      setFeedback('incomplete');
      return;
    }
    setFeedback(null);
    mutation.mutate(targets);
  }

  return (
    <PaperProvider theme={trainingPhilosophyTheme(dark)}>
      <View
        style={[styles.panel, { backgroundColor: palette.surface }]}
        accessibilityLabel={t('philosophy.title')}
      >
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: palette.text }]}
        >
          {t('philosophy.title')}
        </Text>
        {query.isPending && !query.data ? (
          <Text
            accessibilityLiveRegion="polite"
            style={{ color: palette.muted }}
          >
            {t('philosophy.loading')}
          </Text>
        ) : query.isError && !query.data ? (
          <>
            <Text accessibilityRole="alert" style={{ color: palette.text }}>
              {t('philosophy.loadError')}
            </Text>
            <Button mode="outlined" onPress={() => query.refetch()}>
              {t('philosophy.retry')}
            </Button>
          </>
        ) : (
          <>
            {query.data?.status === 'unset' && (
              <Text style={{ color: palette.muted }}>
                {t('philosophy.unset')}
              </Text>
            )}
            {fields.map(field => (
              <View key={field} style={styles.field}>
                <Text style={[styles.label, { color: palette.text }]}>
                  {t(`philosophy.${field}`)}
                </Text>
                <TextInput
                  mode="outlined"
                  accessibilityLabel={t(`philosophy.${field}`)}
                  keyboardType="number-pad"
                  value={current[field]}
                  disabled={mutation.isPending}
                  error={invalidFields.includes(field)}
                  onChangeText={value => changeTarget(field, value)}
                />
                {invalidFields.includes(field) && (
                  <Text
                    accessibilityRole="alert"
                    style={{ color: palette.text }}
                  >
                    {t('philosophy.outOfRange')}
                  </Text>
                )}
              </View>
            ))}
            <Text style={[styles.label, { color: palette.text }]}>
              {t('philosophy.restDaysPerWeek')}: {restDays ?? '—'}
            </Text>
            <Button
              mode="contained"
              disabled={mutation.isPending}
              loading={mutation.isPending}
              onPress={save}
            >
              {t('philosophy.save')}
            </Button>
            {mutation.isPending && (
              <Text
                accessibilityLiveRegion="polite"
                style={{ color: palette.muted }}
              >
                {t('philosophy.saving')}
              </Text>
            )}
            {feedback && (
              <Text
                accessibilityRole={feedback === 'saved' ? undefined : 'alert'}
                accessibilityLiveRegion="polite"
                style={{ color: palette.text }}
              >
                {feedbackText}
              </Text>
            )}
            {invalidFields.length > 0 && (
              <Text accessibilityRole="alert" style={{ color: palette.text }}>
                {t('philosophy.checkTargets')}
              </Text>
            )}
          </>
        )}
      </View>
    </PaperProvider>
  );
}

const styles = StyleSheet.create({
  panel: {
    borderRadius: surfaceRadius,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    fontSize: typeSize.heading,
    fontWeight: '700',
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    fontSize: typeSize.body,
  },
});
