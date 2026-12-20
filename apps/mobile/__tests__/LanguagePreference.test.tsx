import { createAsyncStorage } from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Platform } from 'react-native';
import { getLocales } from 'react-native-localize';
import App from '../App';
import type { TrainingOverview } from '../trainingOverview';

jest.mock('@react-native-async-storage/async-storage', () => {
  const storage = {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
  };
  return { createAsyncStorage: () => storage };
});

jest.mock('react-native-localize', () =>
  require('react-native-localize/mock/jest'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const storage = jest.mocked(createAsyncStorage('trainiq'));
const tabRole = Platform.OS === 'ios' ? 'button' : 'tab';
const overview: TrainingOverview = {
  trainingState: { fitness: 1234, fatigue: 40, form: 10 },
  recentActivities: [
    {
      id: 'ride',
      name: 'Morning ride',
      type: 'Ride',
      startDateLocal: '2026-10-11T23:30:00',
      movingTimeSeconds: 3827,
      trainingLoad: 12.5,
    },
  ],
};

// Keep navigation updates flushable while faking the Query cache cleanup timer.
jest.useFakeTimers({ doNotFake: ['setImmediate'] });

beforeEach(() => {
  jest.mocked(getLocales).mockReturnValue([
    {
      languageCode: 'en',
      countryCode: 'GB',
      languageTag: 'en-GB',
      isRTL: false,
    },
    {
      languageCode: 'fr',
      countryCode: 'CA',
      languageTag: 'fr-CA',
      isRTL: false,
    },
  ]);
  storage.getItem.mockReset().mockResolvedValue(null);
  storage.setItem.mockReset().mockResolvedValue(undefined);
  storage.removeItem.mockReset().mockResolvedValue(undefined);
  jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async url =>
      Response.json(
        String(url).includes('/api/training-philosophy')
          ? { status: 'unset' }
          : overview,
      ),
    );
});

afterEach(() => {
  jest.restoreAllMocks();
});

test('switches tabs and translates them without leaving Profile or refetching Today', async () => {
  await render(<App />);

  expect(await screen.findByText('Current training state')).toBeOnTheScreen();
  expect(
    screen.getByRole(tabRole, { name: 'Today', selected: true }),
  ).toBeOnTheScreen();
  expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
  expect(screen.getByText('11 Oct · Ride')).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('My Week'));
  expect(screen.getByText('Weekly planning coming soon.')).toBeOnTheScreen();
  expect(screen.queryByText('Morning ride')).not.toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('My Profile'));
  await screen.findByLabelText('Active days per week');
  await fireEvent.changeText(
    screen.getByLabelText('Active days per week'),
    '4',
  );
  expect(
    screen.getByRole('radio', { name: 'Automatic (system)', checked: true }),
  ).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('radio', { name: 'Français' }));
  expect(
    screen.getByRole(tabRole, { name: 'Mon profil', selected: true }),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText('Ma semaine')).toBeOnTheScreen();
  expect(
    screen.getByRole('radio', { name: 'Français', checked: true }),
  ).toBeOnTheScreen();
  expect(storage.setItem).toHaveBeenLastCalledWith('languagePreference', 'fr');

  await fireEvent.press(screen.getByLabelText('Aujourd’hui'));
  expect(screen.getByText('État de forme')).toBeOnTheScreen();
  expect(screen.getByText('64 min · Charge\u00a0: 12,5')).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('Mon profil'));
  expect(screen.getByLabelText('Jours actifs par semaine')).toHaveDisplayValue(
    '4',
  );
  await fireEvent.press(screen.getByRole('radio', { name: 'Español' }));
  expect(
    screen.getByRole('radio', { name: 'Español', checked: true }),
  ).toBeOnTheScreen();
  expect(storage.setItem).toHaveBeenLastCalledWith('languagePreference', 'es');

  await fireEvent.press(screen.getByLabelText('Hoy'));
  expect(screen.getByText('Estado de forma')).toBeOnTheScreen();
  expect(screen.getByText('11 oct · Ciclismo')).toBeOnTheScreen();
  expect(screen.getByText('64 min · Carga: 12,5')).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('Mi perfil'));
  await fireEvent.press(screen.getByRole('radio', { name: 'English' }));
  expect(
    screen.getByRole('radio', { name: 'English', checked: true }),
  ).toBeOnTheScreen();
  expect(storage.setItem).toHaveBeenLastCalledWith('languagePreference', 'en');

  await fireEvent.press(
    screen.getByRole('radio', { name: 'Automatic (system)' }),
  );
  expect(
    screen.getByRole('radio', { name: 'Automatic (system)', checked: true }),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Today'));
  expect(screen.getByText('Morning ride')).toBeOnTheScreen();
  expect(screen.getByText('11 Oct · Ride')).toBeOnTheScreen();
  expect(storage.removeItem).toHaveBeenCalledWith('languagePreference');
  expect(storage.setItem).toHaveBeenCalledTimes(3);
  expect(
    jest
      .mocked(globalThis.fetch)
      .mock.calls.filter(([url]) =>
        String(url).includes('/api/training-overview'),
      ),
  ).toHaveLength(1);
});

test('waits for storage before rendering and restores the saved language', async () => {
  const stored = Promise.withResolvers<string>();
  storage.getItem.mockReturnValueOnce(stored.promise);
  jest.mocked(getLocales).mockReturnValue([
    {
      languageCode: 'es',
      countryCode: 'MX',
      languageTag: 'es-MX',
      isRTL: false,
    },
  ]);
  await render(<App />);

  expect(
    screen.getByLabelText('Cargando datos de entrenamiento'),
  ).toBeOnTheScreen();
  expect(
    screen.queryByRole('radio', { name: 'English' }),
  ).not.toBeOnTheScreen();
  expect(screen.queryByText('Current training state')).not.toBeOnTheScreen();
  expect(screen.queryByLabelText('Today')).not.toBeOnTheScreen();
  expect(screen.queryByLabelText('Hoy')).not.toBeOnTheScreen();
  expect(globalThis.fetch).not.toHaveBeenCalled();

  await act(async () => stored.resolve('fr'));

  expect(await screen.findByText('État de forme')).toBeOnTheScreen();
  expect(
    screen.getByRole(tabRole, { name: 'Aujourd’hui', selected: true }),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Mon profil'));
  expect(
    screen.getByRole('radio', { name: 'Français', checked: true }),
  ).toBeOnTheScreen();
});

test.each([
  [
    'invalid stored preference',
    () => storage.getItem.mockResolvedValueOnce('fr-CA'),
  ],
  [
    'storage read failure',
    () => storage.getItem.mockRejectedValueOnce(new Error('Read failed')),
  ],
])('uses device preferences on %s', async (_description, mockRead) => {
  mockRead();
  await render(<App />);

  expect(await screen.findByText('Current training state')).toBeOnTheScreen();
  expect(screen.getByText('11 Oct · Ride')).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('My Profile'));
  expect(
    screen.getByRole('radio', { name: 'Automatic (system)', checked: true }),
  ).toBeOnTheScreen();
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(storage.removeItem).not.toHaveBeenCalled();
});

test('keeps the new language on a write failure and allows retry without overlapping writes', async () => {
  const write = Promise.withResolvers<void>();
  storage.setItem.mockReturnValueOnce(write.promise);
  await render(<App />);
  await screen.findByText('Current training state');

  await fireEvent.press(screen.getByLabelText('My Profile'));
  await fireEvent.press(screen.getByRole('radio', { name: 'Français' }));

  expect(
    screen.getByRole(tabRole, { name: 'Mon profil', selected: true }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole('radio', {
      name: 'Français',
      checked: true,
      disabled: true,
    }),
  ).toBeOnTheScreen();
  await fireEvent.press(
    screen.getByRole('radio', { name: 'Español', disabled: true }),
  );
  expect(storage.setItem).toHaveBeenCalledTimes(1);

  await act(async () => write.reject(new Error('Write failed')));
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Impossible d’enregistrer votre préférence de langue. Réessayez.',
  );
  expect(
    screen.getByRole('radio', {
      name: 'Français',
      checked: true,
      disabled: false,
    }),
  ).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
  expect(storage.setItem).toHaveBeenCalledTimes(2);
  expect(storage.setItem).toHaveBeenLastCalledWith('languagePreference', 'fr');
  expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText('Aujourd’hui'));
  expect(screen.getByText('État de forme')).toBeOnTheScreen();
});

test('keeps language selection usable while a training target save fails', async () => {
  const save = Promise.withResolvers<Response>();
  jest.mocked(globalThis.fetch).mockImplementation(async (url, options) => {
    if (options?.method === 'PUT') return save.promise;
    if (String(url).includes('/api/training-philosophy')) {
      return Response.json({ status: 'unset' });
    }
    return Response.json(overview);
  });
  await render(<App />);
  await screen.findByText('Current training state');
  await fireEvent.press(screen.getByLabelText('My Profile'));
  await screen.findByLabelText('Active days per week');
  await fireEvent.changeText(
    screen.getByLabelText('Active days per week'),
    '4',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Cardio sessions per week'),
    '3',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Strength sessions per week'),
    '2',
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Save targets' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Français' }));
  expect(screen.getByLabelText('Jours actifs par semaine')).toHaveDisplayValue(
    '4',
  );
  await act(async () => save.resolve(Response.json({}, { status: 503 })));
  expect(
    await screen.findByText(
      'Impossible d’enregistrer vos objectifs. Réessayez.',
    ),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText('Jours actifs par semaine')).toHaveDisplayValue(
    '4',
  );
});

test('does not announce a completed save on another tab but retains the saved result', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  const save = Promise.withResolvers<Response>();
  const updated = {
    status: 'saved',
    philosophy: {
      activeDaysPerWeek: 4,
      restDaysPerWeek: 3,
      cardioSessionsPerWeek: 3,
      strengthSessionsPerWeek: 2,
    },
  };
  let saved = false;
  jest.mocked(globalThis.fetch).mockImplementation(async (url, options) => {
    if (options?.method === 'PUT') return save.promise;
    if (String(url).includes('/api/training-philosophy')) {
      if (saved) return new Promise<Response>(() => {});
      return Response.json({ status: 'unset' });
    }
    return Response.json(overview);
  });
  await render(<App />);
  await screen.findByText('Current training state');
  await fireEvent.press(screen.getByLabelText('My Profile'));
  await screen.findByLabelText('Active days per week');
  await fireEvent.changeText(
    screen.getByLabelText('Active days per week'),
    '4',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Cardio sessions per week'),
    '3',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Strength sessions per week'),
    '2',
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Save targets' }));
  await fireEvent.press(screen.getByLabelText('Today'));
  await act(async () => {
    saved = true;
    save.resolve(Response.json(updated));
  });
  expect(announce).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByLabelText('My Profile'));
  expect(await screen.findByText('Training targets saved.')).toBeOnTheScreen();
  expect(screen.getByLabelText('Active days per week')).toHaveDisplayValue('4');
});
