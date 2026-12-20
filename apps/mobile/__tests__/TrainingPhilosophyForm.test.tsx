import { NavigationContainer } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { I18nextProvider } from 'react-i18next';
import { AccessibilityInfo, Platform } from 'react-native';
import { TrainingPhilosophyForm } from '../TrainingPhilosophyForm';
import { i18n } from '../i18n';

jest.mock('react-native-localize', () =>
  require('react-native-localize/mock/jest'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const saved = {
  status: 'saved',
  philosophy: {
    activeDaysPerWeek: 5,
    restDaysPerWeek: 2,
    cardioSessionsPerWeek: 3,
    strengthSessionsPerWeek: 2,
  },
};

jest.useFakeTimers({ doNotFake: ['setImmediate'] });

async function setup() {
  await i18n.changeLanguage('en');
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  await render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={i18n}>
        <NavigationContainer>
          <TrainingPhilosophyForm />
        </NavigationContainer>
      </I18nextProvider>
    </QueryClientProvider>,
  );
  return client;
}

afterEach(() => {
  jest.restoreAllMocks();
});

test('retains edits through refetch and language change, then caches the saved response', async () => {
  const fetchMock = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(saved))
    .mockResolvedValueOnce(
      Response.json({
        ...saved,
        philosophy: {
          ...saved.philosophy,
          activeDaysPerWeek: 6,
          restDaysPerWeek: 1,
        },
      }),
    )
    .mockResolvedValueOnce(Response.json(saved));
  const client = await setup();
  await screen.findByLabelText('Active days per week');
  await fireEvent.changeText(
    screen.getByLabelText('Active days per week'),
    '4',
  );
  expect(screen.getByText('Rest days per week: 3')).toBeOnTheScreen();
  await act(async () => {
    await client.refetchQueries({ queryKey: ['trainingPhilosophy'] });
    await i18n.changeLanguage('fr');
  });
  expect(screen.getByLabelText('Jours actifs par semaine')).toHaveDisplayValue(
    '4',
  );
  await fireEvent.press(
    screen.getByRole('button', { name: 'Enregistrer les objectifs' }),
  );
  expect(
    await screen.findByText('Objectifs d’entraînement enregistrés.'),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText('Jours actifs par semaine')).toHaveDisplayValue(
    '5',
  );
  expect(client.getQueryData(['trainingPhilosophy'])).toEqual(saved);
  expect(JSON.parse(String(fetchMock.mock.calls[2][1]?.body))).toEqual({
    activeDaysPerWeek: 4,
    cardioSessionsPerWeek: 3,
    strengthSessionsPerWeek: 2,
  });
});

test('shows unset, preserves a failed draft, and handles Rails field validation', async () => {
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({ status: 'unset' }))
    .mockResolvedValueOnce(Response.json({ status: 'error' }, { status: 503 }))
    .mockResolvedValueOnce(
      Response.json(
        { status: 'invalid', fields: ['activeDaysPerWeek'] },
        { status: 422 },
      ),
    );
  await setup();
  expect(
    await screen.findByText('You have not set your training targets yet.'),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Save targets' }));
  expect(
    screen.getByText('Enter a valid whole number for each target.'),
  ).toBeOnTheScreen();
  await fireEvent.changeText(
    screen.getByLabelText('Active days per week'),
    '8',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Cardio sessions per week'),
    '3',
  );
  await fireEvent.changeText(
    screen.getByLabelText('Strength sessions per week'),
    '2',
  );
  expect(screen.getByText('Rest days per week: —')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Save targets' }));
  expect(
    await screen.findByText('Could not save your training targets. Try again.'),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText('Active days per week')).toHaveDisplayValue('8');
  await fireEvent.press(screen.getByRole('button', { name: 'Save targets' }));
  expect(
    await screen.findByText('This target is outside the allowed range.'),
  ).toBeOnTheScreen();
  expect(screen.getByLabelText('Active days per week')).toHaveDisplayValue('8');
});

test('offers retry when the initial read is unavailable', async () => {
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json({}, { status: 503 }))
    .mockResolvedValueOnce(Response.json(saved));
  await setup();
  expect(
    await screen.findByText('Could not load your training targets.'),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() =>
    expect(screen.getByLabelText('Active days per week')).toHaveDisplayValue(
      '5',
    ),
  );
});

test('uses the saved rest value until active days are edited, including across refetch', async () => {
  const initial = {
    ...saved,
    philosophy: { ...saved.philosophy, restDaysPerWeek: 1 },
  };
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(initial))
    .mockResolvedValueOnce(Response.json(saved))
    .mockResolvedValueOnce(Response.json(initial));
  const client = await setup();
  expect(await screen.findByText('Rest days per week: 1')).toBeOnTheScreen();
  await fireEvent.changeText(
    screen.getByLabelText('Cardio sessions per week'),
    '4',
  );
  await act(async () => {
    await client.refetchQueries({ queryKey: ['trainingPhilosophy'] });
  });
  expect(screen.getByText('Rest days per week: 1')).toBeOnTheScreen();
  await fireEvent.changeText(
    screen.getByLabelText('Active days per week'),
    '4',
  );
  expect(screen.getByText('Rest days per week: 3')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Save targets' }));
  expect(await screen.findByText('Training targets saved.')).toBeOnTheScreen();
  expect(screen.getByText('Rest days per week: 1')).toBeOnTheScreen();
});

test('ignores an older read that finishes after a successful save', async () => {
  const pendingRead = Promise.withResolvers<Response>();
  const updated = {
    ...saved,
    philosophy: {
      ...saved.philosophy,
      activeDaysPerWeek: 4,
      restDaysPerWeek: 3,
    },
  };
  const fetchMock = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(saved))
    .mockReturnValueOnce(pendingRead.promise)
    .mockResolvedValueOnce(Response.json(updated));
  const client = await setup();
  await screen.findByLabelText('Active days per week');
  await fireEvent.changeText(
    screen.getByLabelText('Active days per week'),
    '4',
  );
  await act(() => {
    client.refetchQueries({ queryKey: ['trainingPhilosophy'] });
  });
  expect(fetchMock).toHaveBeenCalledTimes(2);
  await fireEvent.press(screen.getByRole('button', { name: 'Save targets' }));
  expect(await screen.findByText('Training targets saved.')).toBeOnTheScreen();
  await act(async () => pendingRead.resolve(Response.json(saved)));
  expect(client.getQueryData(['trainingPhilosophy'])).toEqual(updated);
  expect(screen.getByLabelText('Active days per week')).toHaveDisplayValue('4');
  expect(screen.getByText('Rest days per week: 3')).toBeOnTheScreen();
});

test('announces a successful save on iOS in the current language', async () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(saved))
    .mockResolvedValueOnce(Response.json(saved));
  await setup();
  await screen.findByLabelText('Active days per week');
  await act(async () => i18n.changeLanguage('fr'));
  await fireEvent.press(
    screen.getByRole('button', { name: 'Enregistrer les objectifs' }),
  );
  await waitFor(() =>
    expect(announce).toHaveBeenCalledWith(
      'Objectifs d’entraînement enregistrés.',
    ),
  );
});
