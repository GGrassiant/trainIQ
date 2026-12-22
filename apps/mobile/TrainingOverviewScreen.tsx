import { useQuery } from '@tanstack/react-query';
import { en } from '@trainiq/translations';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { formatActivityDuration, formatLocalActivityDate } from './formatters';
import {
  brand,
  palettes,
  spacing,
  surfaceRadius,
  type Palette,
  typeSize,
} from './theme';
import { Activity, fetchTrainingOverview } from './trainingOverview';

const MISSING = '—';

function TrainingMetric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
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
  palette,
}: {
  activity: Activity;
  palette: Palette;
}) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const date =
    activity.startDateLocal === null
      ? MISSING
      : formatLocalActivityDate(activity.startDateLocal, locale);
  const surface = { backgroundColor: palette.surface };
  const secondaryText = [styles.activityDetail, { color: palette.muted }];

  if (activity.detailsRestricted) {
    return (
      <View style={[styles.activity, surface]}>
        <Text style={[styles.activityName, { color: palette.text }]}>
          {date}
        </Text>
        <Text style={secondaryText}>{t('activity.detailsUnavailable')}</Text>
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
    <View style={[styles.activity, surface]}>
      <Text style={[styles.activityName, { color: palette.text }]}>
        {activity.name ?? MISSING}
      </Text>
      <Text style={secondaryText}>
        {date} · {typeLabel}
      </Text>
      <Text style={secondaryText}>
        {duration} · {t('activity.loadValue', { value: load })}
      </Text>
    </View>
  );
}

export default function TrainingOverviewScreen() {
  const { t, i18n } = useTranslation();
  const palette = useColorScheme() === 'dark' ? palettes.dark : palettes.light;
  const { fontScale } = useWindowDimensions();
  const surface = {
    backgroundColor: palette.surface,
    borderColor: palette.border,
  };
  const message = [styles.message, { color: palette.muted }];

  const { data, isPending, isError } = useQuery({
    queryKey: ['trainingOverview'],
    queryFn: fetchTrainingOverview,
  });

  if (isPending) {
    return (
      <View style={[styles.state, surface]}>
        <ActivityIndicator
          accessible
          accessibilityLabel={t('overview.loading')}
          color={palette.accent}
        />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={[styles.state, surface]}>
        <Text accessibilityRole="alert" style={message}>
          {t('overview.loadError')}
        </Text>
      </View>
    );
  }

  const { trainingState, recentActivities } = data;
  const numberFormat = new Intl.NumberFormat(i18n.language);
  const formatStat = (value: number | null) =>
    value === null ? MISSING : numberFormat.format(value);

  return (
    <>
      {data.demo && <Text style={message}>{t('overview.demoData')}</Text>}
      <View style={styles.trainingState}>
        <Text accessibilityRole="header" style={styles.trainingHeading}>
          {t('overview.trainingState')}
        </Text>
        <View
          style={[styles.metrics, fontScale >= 1.5 && styles.stackedMetrics]}
        >
          <TrainingMetric
            label={t('metrics.fitness')}
            value={formatStat(trainingState.fitness)}
          />
          <TrainingMetric
            label={t('metrics.fatigue')}
            value={formatStat(trainingState.fatigue)}
          />
          <TrainingMetric
            label={t('metrics.form')}
            value={formatStat(trainingState.form)}
          />
        </View>
      </View>
      <View style={styles.recentActivities}>
        <Text
          accessibilityRole="header"
          style={[styles.heading, { color: palette.text }]}
        >
          {t('overview.recentActivities')}
        </Text>
        {recentActivities.length === 0 ? (
          <View style={[styles.state, surface]}>
            <Text style={message}>{t('overview.empty')}</Text>
          </View>
        ) : (
          <View
            style={[styles.activityList, { backgroundColor: palette.border }]}
          >
            {recentActivities.map(activity => (
              <ActivityRow
                key={activity.id}
                activity={activity}
                palette={palette}
              />
            ))}
          </View>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  state: {
    minHeight: 96,
    justifyContent: 'center',
    padding: spacing.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: surfaceRadius,
  },
  message: {
    fontSize: typeSize.body,
  },
  trainingState: {
    backgroundColor: brand.electric,
    borderRadius: surfaceRadius,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  trainingHeading: {
    color: brand.lime,
    fontSize: typeSize.label,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  metrics: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  stackedMetrics: {
    flexDirection: 'column',
  },
  metric: {
    flexGrow: 1,
    flexBasis: 84,
    gap: spacing.xs,
  },
  metricValue: {
    color: brand.onElectric,
    fontSize: typeSize.display,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  metricLabel: {
    color: brand.onElectric,
    fontSize: typeSize.detail,
    textAlign: 'center',
  },
  recentActivities: {
    gap: spacing.md,
  },
  heading: {
    fontSize: typeSize.heading,
    fontWeight: '700',
  },
  activityList: {
    borderRadius: surfaceRadius,
    overflow: 'hidden',
    gap: StyleSheet.hairlineWidth,
  },
  activity: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    gap: spacing.xs,
  },
  activityName: {
    fontSize: typeSize.body,
    fontWeight: '700',
  },
  activityDetail: {
    fontSize: typeSize.detail,
  },
});
