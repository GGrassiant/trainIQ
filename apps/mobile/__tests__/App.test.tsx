import { render, screen } from '@testing-library/react-native';
import { getLocales } from 'react-native-localize';
import App from '../App';

jest.mock('@react-native-async-storage/async-storage', () => ({
  createAsyncStorage: () => ({ getItem: jest.fn().mockResolvedValue(null) }),
}));
jest.mock('react-native-localize', () =>
  require('react-native-localize/mock/jest'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// TanStack Query starts a five-minute cache cleanup timer when App unmounts.
jest.useFakeTimers();

afterEach(() => {
  jest.restoreAllMocks();
});

test.each([
  ['en-US', 'Loading training data'],
  ['es-MX', 'Cargando datos de entrenamiento'],
])(
  'shows the loading indicator in %s while the training overview is fetched',
  async (languageTag, label) => {
    const [languageCode, countryCode] = languageTag.split('-');
    jest
      .mocked(getLocales)
      .mockReturnValue([
        { languageTag, languageCode, countryCode, isRTL: false },
      ]);
    jest.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}));

    await render(<App />);

    expect(screen.getByLabelText(label)).toBeOnTheScreen();
  },
);
