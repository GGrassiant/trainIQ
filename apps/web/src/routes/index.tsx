import { createFileRoute, useLoaderData } from '@tanstack/react-router';
import Activity from 'lucide-react/icons/activity';
import LockKeyhole from 'lucide-react/icons/lock-keyhole';
import { useTranslation } from 'react-i18next';
import { formatTrainingOverview } from '../lib/formatters/training-overview';
import { isKnownActivityType } from '../lib/i18n/i18n';
import { loadTrainingOverview } from '../lib/training-overview.functions';

function ActivityType({ type }: { type: string | null }) {
  const { t } = useTranslation();

  if (type === null) return '—';
  return isKnownActivityType(type) ? t(`activityTypes.${type}`) : type;
}

function TrainingOverviewError() {
  const { t } = useTranslation();

  return (
    <div className="portal-page">
      <h1>{t('navigation.dashboard')}</h1>
      <p className="portal-message">{t('overview.loadError')}</p>
    </div>
  );
}

function Home() {
  const { t } = useTranslation();
  const overview = useLoaderData({ from: '/' });

  if (overview === null) return <TrainingOverviewError />;

  return (
    <div className="portal-page">
      <h1>{t('navigation.dashboard')}</h1>
      {overview.demo && <p className="portal-message">{t('overview.demoData')}</p>}
      <section className="training-state">
        <div className="training-state-heading">
          <h2>{t('overview.trainingState')}</h2>
          <Activity size={24} aria-hidden="true" />
        </div>
        <dl className="training-metrics">
          <div>
            <dt>{t('metrics.fitness')}</dt>
            <dd>{overview.trainingState.fitness}</dd>
          </div>
          <div>
            <dt>{t('metrics.fatigue')}</dt>
            <dd>{overview.trainingState.fatigue}</dd>
          </div>
          <div>
            <dt>{t('metrics.form')}</dt>
            <dd>{overview.trainingState.form}</dd>
          </div>
        </dl>
      </section>

      <section className="recent-activities">
        <h2 id="recent-activities-heading">{t('overview.recentActivities')}</h2>
        {overview.recentActivities.length === 0 ? (
          <p className="empty-activities">{t('overview.empty')}</p>
        ) : (
          <div className="activity-scroll" role="region" aria-labelledby="recent-activities-heading" tabIndex={0}>
            <table className="activity-table" aria-labelledby="recent-activities-heading">
              <thead>
                <tr>
                  <th scope="col">{t('activity.date')}</th>
                  <th scope="col">{t('activity.name')}</th>
                  <th scope="col">{t('activity.type')}</th>
                  <th scope="col" className="activity-number">{t('activity.movingTime')}</th>
                  <th scope="col" className="activity-number">{t('activity.load')}</th>
                </tr>
              </thead>
              <tbody>
                {overview.recentActivities.map((activity) => (
                  <tr key={activity.id}>
                    <td>{activity.date}</td>
                    {activity.detailsRestricted ? (
                      <td colSpan={4} className="restricted-activity">
                        <span>
                          <LockKeyhole size={16} aria-hidden="true" />
                          {t('activity.detailsUnavailable')}
                        </span>
                      </td>
                    ) : (
                      <>
                        <td>{activity.name}</td>
                        <td><ActivityType type={activity.type} /></td>
                        <td className="activity-number">{activity.duration}</td>
                        <td className="activity-number">{activity.load}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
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
