import { render, screen } from '@testing-library/react-native';
import App from '../App';
import { i18n } from '../i18n';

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
  async (language, label) => {
    await i18n.changeLanguage(language);
    jest.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {}));

    await render(<App />);

    expect(screen.getByLabelText(label)).toBeOnTheScreen();
  },
);
