import { useQuery } from '@tanstack/react-query';
import { en } from '@trainiq/translations';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { formatActivityDuration, formatLocalActivityDate } from './formatters';
import { Activity, fetchTrainingOverview } from './trainingOverview';

const MISSING = '—';

type TextColor = { color: string };

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
  },
  heading: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 24,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  label: {
    fontWeight: '600',
  },
  activity: {
    paddingVertical: 8,
  },
});

function StatRow({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: TextColor;
}) {
  return (
    <View style={styles.row}>
      <Text style={[styles.label, color]}>{label}</Text>
      <Text style={color}>{value}</Text>
    </View>
  );
}

function isKnownActivityType(
  type: string,
): type is keyof typeof en.activityTypes {
  return Object.hasOwn(en.activityTypes, type);
}

function ActivityRow({
  activity,
  color,
}: {
  activity: Activity;
  color: TextColor;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const date =
    activity.startDateLocal === null
      ? MISSING
      : formatLocalActivityDate(activity.startDateLocal, locale);

  if (activity.detailsRestricted) {
    return (
      <View style={styles.activity}>
        <Text style={color}>{date}</Text>
        <Text style={color}>{t('activity.detailsUnavailable')}</Text>
      </View>
    );
  }

  const duration =
    activity.movingTimeSeconds === null
      ? MISSING
      : formatActivityDuration(activity.movingTimeSeconds, locale);
  const load =
    activity.trainingLoad === null
      ? MISSING
      : new Intl.NumberFormat(locale).format(activity.trainingLoad);
  let typeLabel = activity.type ?? MISSING;
  if (activity.type !== null && isKnownActivityType(activity.type)) {
    typeLabel = t(`activityTypes.${activity.type}`);
  }

  return (
    <View style={styles.activity}>
      <Text style={[styles.label, color]}>{activity.name ?? MISSING}</Text>
      <Text style={color}>
        {date} · {typeLabel}
      </Text>
      <Text style={color}>
        {duration} · {t('activity.loadValue', { value: load })}
      </Text>
    </View>
  );
}

function TrainingOverviewScreen() {
  const { t, i18n } = useTranslation();
  const isDarkMode = useColorScheme() === 'dark';
  const textColor = { color: isDarkMode ? '#fff' : '#000' };

  const { data, isPending, isError } = useQuery({
    queryKey: ['trainingOverview'],
    queryFn: fetchTrainingOverview,
  });

  if (isPending) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator accessibilityLabel={t('overview.loading')} />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.centered}>
        <Text style={textColor}>{t('overview.loadError')}</Text>
      </View>
    );
  }

  const { trainingState, recentActivities } = data;
  const numberFormat = new Intl.NumberFormat(i18n.language);
  const formatStat = (value: number | null) =>
    value === null ? MISSING : numberFormat.format(value);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={[styles.title, textColor]}>TrainIQ</Text>

      <Text style={[styles.heading, textColor]}>
        {t('overview.trainingState')}
      </Text>
      <StatRow
        label={t('metrics.fitness')}
        value={formatStat(trainingState.fitness)}
        color={textColor}
      />
      <StatRow
        label={t('metrics.fatigue')}
        value={formatStat(trainingState.fatigue)}
        color={textColor}
      />
      <StatRow
        label={t('metrics.form')}
        value={formatStat(trainingState.form)}
        color={textColor}
      />

      <Text style={[styles.heading, textColor]}>
        {t('overview.recentActivities')}
      </Text>
      {recentActivities.length === 0 ? (
        <Text style={textColor}>{t('overview.empty')}</Text>
      ) : (
        recentActivities.map(activity => (
          <ActivityRow
            key={activity.id}
            activity={activity}
            color={textColor}
          />
        ))
      )}
    </ScrollView>
  );
}

export default TrainingOverviewScreen;
