import { createFileRoute, useLoaderData } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { formatTrainingOverview } from '../lib/formatters/training-overview';
import { isKnownActivityType } from '../lib/i18n/i18n';
import { loadTrainingOverview } from '../lib/training-overview.functions';

function ActivityType({ type }: { type: string | null }) {
  const { t } = useTranslation();

  if (type === null) return '—';
  return isKnownActivityType(type) ? t(`activityTypes.${type}`) : type;
}

function Home() {
  const { t } = useTranslation();
  const overview = useLoaderData({ from: '/' });
  return (
    <main style={{ fontFamily: 'sans-serif', padding: '2rem' }}>
      <h1>TrainIQ</h1>

      {overview === null ? (
        <p>{t('overview.loadError')}</p>
      ) : (
        <>
          <h2>{t('overview.trainingState')}</h2>
          <table style={{ textAlign: 'left', borderSpacing: '1.5rem 0.25rem' }}>
            <tbody>
              <tr>
                <th scope="row">{t('metrics.fitness')}</th>
                <td>{overview.trainingState.fitness}</td>
              </tr>
              <tr>
                <th scope="row">{t('metrics.fatigue')}</th>
                <td>{overview.trainingState.fatigue}</td>
              </tr>
              <tr>
                <th scope="row">{t('metrics.form')}</th>
                <td>{overview.trainingState.form}</td>
              </tr>
            </tbody>
          </table>

          <h2>{t('overview.recentActivities')}</h2>
          {overview.recentActivities.length === 0 ? (
            <p>{t('overview.empty')}</p>
          ) : (
            <table style={{ textAlign: 'left', borderSpacing: '1.5rem 0.25rem' }}>
              <thead>
                <tr>
                  <th>{t('activity.date')}</th>
                  <th>{t('activity.name')}</th>
                  <th>{t('activity.type')}</th>
                  <th>{t('activity.movingTime')}</th>
                  <th>{t('activity.load')}</th>
                </tr>
              </thead>
              <tbody>
                {overview.recentActivities.map((activity) => (
                  <tr key={activity.id}>
                    <td>{activity.date}</td>
                    {activity.detailsRestricted ? (
                      <td colSpan={4}>{t('activity.detailsUnavailable')}</td>
                    ) : (
                      <>
                        <td>{activity.name}</td>
                        <td><ActivityType type={activity.type} /></td>
                        <td>{activity.duration}</td>
                        <td>{activity.load}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </main>
  );
}

function TrainingOverviewError() {
  const { t } = useTranslation();

  return (
    <main style={{ fontFamily: 'sans-serif', padding: '2rem' }}>
      <h1>TrainIQ</h1>
      <p>{t('overview.loadError')}</p>
    </main>
  );
}

export const Route = createFileRoute('/')({
  loader: async ({ context }) => {
    const overview = await loadTrainingOverview();
    return overview === null ? null : formatTrainingOverview(overview, context.locale.tag);
  },
  component: Home,
  errorComponent: TrainingOverviewError,
});
