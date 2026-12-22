import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { getLocales } from 'react-native-localize';
import TrainingOverviewScreen from '../TrainingOverviewScreen';
import { getDeviceLanguageTag, i18n } from '../i18n';
import { TrainingOverview } from '../trainingOverview';

jest.mock('react-native-localize', () =>
  require('react-native-localize/mock/jest'),
);

async function renderScreen(response: Response) {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(response);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });

  await render(
    <QueryClientProvider client={queryClient}>
      <I18nextProvider i18n={i18n}>
        <TrainingOverviewScreen />
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('en-US');
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('renders the training state and recent activities', async () => {
  const overview: TrainingOverview = {
    trainingState: { fitness: 1234, fatigue: 56, form: -7 },
    recentActivities: [
      {
        id: 'i1',
        name: 'Morning ride',
        type: 'Ride',
        startDateLocal: '2026-10-11T23:30:00',
        movingTimeSeconds: 3827,
        trainingLoad: 88,
      },
    ],
  };

  await renderScreen(Response.json(overview));

  expect(await screen.findByText('Current training state')).toBeOnTheScreen();
  expect(screen.queryByText('Demo data')).toBeNull();
  expect(globalThis.fetch).toHaveBeenCalledWith(
    'http://localhost:3000/api/training-overview',
  );
  expect(screen.getByText('Fitness')).toBeOnTheScreen();
  expect(screen.getByText('1,234')).toBeOnTheScreen();
  expect(screen.getByText('Fatigue')).toBeOnTheScreen();
  expect(screen.getByText('56')).toBeOnTheScreen();
  expect(screen.getByText('Form')).toBeOnTheScreen();
  expect(screen.getByText('-7')).toBeOnTheScreen();
  expect(screen.getByText('Recent activities')).toBeOnTheScreen();
  expect(screen.getByText('Morning ride')).toBeOnTheScreen();
  expect(screen.getByText('Oct 11 · Ride')).toBeOnTheScreen();
  expect(screen.getByText('64 min · Load 88')).toBeOnTheScreen();
});

test('shows the demo indicator only when the API marks the overview', async () => {
  await renderScreen(
    Response.json({
      demo: true,
      trainingState: { fitness: 48, fatigue: 55, form: -7 },
      recentActivities: [],
    }),
  );
  expect(await screen.findByText('Demo data')).toBeOnTheScreen();
});

test('shows zero values instead of treating them as missing', async () => {
  const overview: TrainingOverview = {
    trainingState: { fitness: 0, fatigue: 0, form: 0 },
    recentActivities: [
      {
        id: 'i1',
        name: 'Stretching',
        type: 'Yoga',
        startDateLocal: '2026-10-11T08:00:00',
        movingTimeSeconds: 0,
        trainingLoad: 0,
      },
    ],
  };

  await renderScreen(Response.json(overview));

  expect(await screen.findByText('0 min · Load 0')).toBeOnTheScreen();
  expect(screen.getAllByText('0')).toHaveLength(3);
  expect(screen.queryByText(/—/)).not.toBeOnTheScreen();
});

test('shows missing values as a dash', async () => {
  const overview: TrainingOverview = {
    trainingState: { fitness: null, fatigue: null, form: null },
    recentActivities: [
      {
        id: 'i1',
        name: null,
        type: null,
        startDateLocal: null,
        movingTimeSeconds: null,
        trainingLoad: null,
      },
    ],
  };

  await renderScreen(Response.json(overview));

  expect(await screen.findByText('— · —')).toBeOnTheScreen();
  expect(screen.getByText('— · Load —')).toBeOnTheScreen();
  expect(screen.getAllByText('—')).toHaveLength(4);
});

test('shows the activity date and explains why restricted details are missing', async () => {
  const overview: TrainingOverview = {
    trainingState: { fitness: 50, fatigue: 40, form: 10 },
    recentActivities: [
      {
        id: 'i1',
        name: null,
        type: null,
        startDateLocal: '2026-12-15T18:30:00',
        movingTimeSeconds: null,
        trainingLoad: null,
        detailsRestricted: true,
      },
    ],
  };

  await renderScreen(Response.json(overview));

  expect(
    await screen.findByText('Activity details unavailable.'),
  ).toBeOnTheScreen();
  expect(screen.getByText('Dec 15')).toBeOnTheScreen();
  expect(screen.queryByText(/—/)).not.toBeOnTheScreen();
});

test('says when there are no recent activities', async () => {
  const overview: TrainingOverview = {
    trainingState: { fitness: 50, fatigue: 40, form: 10 },
    recentActivities: [],
  };

  await renderScreen(Response.json(overview));

  expect(await screen.findByText('No activities yet.')).toBeOnTheScreen();
});

test('shows an error when the API responds with a failure', async () => {
  await renderScreen(
    Response.json({ error: 'Unable to load training data.' }, { status: 502 }),
  );

  expect(
    await screen.findByText('Unable to load training data.'),
  ).toBeOnTheScreen();
  expect(screen.queryByText('Current training state')).not.toBeOnTheScreen();
});

const german = {
  languageCode: 'de',
  countryCode: 'DE',
  languageTag: 'de-DE',
  isRTL: false,
};
const french = {
  languageCode: 'fr',
  countryCode: 'CA',
  languageTag: 'fr-CA',
  isRTL: false,
};
const spanish = {
  languageCode: 'es',
  countryCode: 'MX',
  languageTag: 'es-MX',
  isRTL: false,
};

test('preserves the Latin America formatting region from the device', () => {
  jest
    .mocked(getLocales)
    .mockReturnValueOnce([
      { ...spanish, countryCode: 'UN', languageTag: 'es-UN' },
    ]);

  expect(getDeviceLanguageTag()).toBe('es-419');
});

test.each([
  {
    locales: [german, french, spanish],
    heading: 'État de forme',
    ride: '11 oct. · Vélo',
    unknown: '11 oct. · CustomSport',
    load: '64 min · Charge\u00a0: 12,5',
    restricted: 'Détails de l’activité indisponibles.',
  },
  {
    locales: [german, spanish, french],
    heading: 'Estado de forma',
    ride: '11 oct · Ciclismo',
    unknown: '11 oct · CustomSport',
    load: '64 min · Carga: 12.5',
    restricted: 'Los detalles de la actividad no están disponibles.',
  },
  {
    locales: [german],
    heading: 'Current training state',
    ride: 'Oct 11 · Ride',
    unknown: 'Oct 11 · CustomSport',
    load: '64 min · Load 12.5',
    restricted: 'Activity details unavailable.',
  },
])(
  'renders $heading using the first supported locale or English fallback',
  async ({ locales, heading, ride, unknown, load, restricted }) => {
    jest.mocked(getLocales).mockReturnValueOnce(locales);
    await i18n.changeLanguage(getDeviceLanguageTag());

    const rideActivity = {
      id: 'ride',
      name: 'activityTypes.Run',
      type: 'Ride',
      startDateLocal: '2026-10-11T23:30:00',
      movingTimeSeconds: 3827,
      trainingLoad: 12.5,
    };
    const overview: TrainingOverview = {
      trainingState: { fitness: 50, fatigue: 40, form: 10 },
      recentActivities: [
        rideActivity,
        {
          ...rideActivity,
          id: 'unknown',
          name: 'Lunch training',
          type: 'CustomSport',
          trainingLoad: null,
        },
        {
          ...rideActivity,
          id: 'restricted',
          name: null,
          type: null,
          movingTimeSeconds: null,
          trainingLoad: null,
          detailsRestricted: true,
        },
      ],
    };

    await renderScreen(Response.json(overview));

    expect(await screen.findByText(heading)).toBeOnTheScreen();
    expect(screen.getByText('activityTypes.Run')).toBeOnTheScreen();
    expect(screen.getByText(ride)).toBeOnTheScreen();
    expect(screen.getByText(unknown)).toBeOnTheScreen();
    expect(screen.getByText(load)).toBeOnTheScreen();
    expect(screen.getByText(restricted)).toBeOnTheScreen();
  },
);

test('shows the empty state in French', async () => {
  await i18n.changeLanguage('fr-CA');
  await renderScreen(
    Response.json({
      trainingState: { fitness: 50, fatigue: 40, form: 10 },
      recentActivities: [],
    }),
  );

  expect(
    await screen.findByText('Aucune activité pour le moment.'),
  ).toBeOnTheScreen();
});

test('shows the local error message in Spanish', async () => {
  await i18n.changeLanguage('es-MX');
  await renderScreen(
    Response.json({ error: 'Unable to load training data.' }, { status: 502 }),
  );

  expect(
    await screen.findByText(
      'No se pudieron cargar los datos de entrenamiento.',
    ),
  ).toBeOnTheScreen();
});
