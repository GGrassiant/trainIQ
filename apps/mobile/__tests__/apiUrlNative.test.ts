import { TurboModuleRegistry } from 'react-native';
import { TRAINIQ_API_URL } from '../apiUrl';

jest.mock('react-native', () => ({
  Platform: { OS: 'ios' },
  TurboModuleRegistry: {
    get: jest.fn(() => ({
      getConstants: () => ({
        scriptURL: 'http://192.0.2.8:8081/index.bundle',
      }),
    })),
  },
}));

test('uses the SourceCode TurboModule bundle host for the API', () => {
  expect(TurboModuleRegistry.get).toHaveBeenCalledWith('SourceCode');
  expect(TRAINIQ_API_URL).toBe('http://192.0.2.8:3000');
});
