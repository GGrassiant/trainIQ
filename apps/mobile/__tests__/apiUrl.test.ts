import { resolveApiUrl } from '../apiUrl';

test('uses the Metro host for a physical iPhone', () => {
  expect(resolveApiUrl(true, 'ios', 'http://192.0.2.8:8081/index.bundle')).toBe(
    'http://192.0.2.8:3000',
  );
});

test('keeps simulator and Android reverse forwarding on localhost', () => {
  expect(resolveApiUrl(true, 'ios', 'http://localhost:8081/index.bundle')).toBe(
    'http://localhost:3000',
  );
  expect(
    resolveApiUrl(true, 'android', 'http://localhost:8081/index.bundle'),
  ).toBe('http://localhost:3000');
});

test('supports the Android emulator host and missing Metro URLs', () => {
  expect(
    resolveApiUrl(true, 'android', 'http://10.0.2.2:8081/index.bundle'),
  ).toBe('http://10.0.2.2:3000');
  expect(resolveApiUrl(true, 'android')).toBe('http://10.0.2.2:3000');
  expect(resolveApiUrl(true, 'ios')).toBe('http://localhost:3000');
});

test('does not fall back to a development endpoint in release', () => {
  expect(() => resolveApiUrl(false, 'ios')).toThrow(
    'Configure an HTTPS production API URL',
  );
});

test('accepts an HTTPS production origin', () => {
  expect(
    resolveApiUrl(false, 'ios', undefined, 'https://api.example.com/'),
  ).toBe('https://api.example.com');
});

test.each([
  'http://api.example.com',
  'https://user:password@api.example.com',
  'https://api.example.com?token=secret',
  'https://api.example.com/path',
  'https://:443',
  'https://api..example.com',
  'https://api.example.com:99999',
])('rejects invalid production origin %s', url => {
  expect(() => resolveApiUrl(false, 'ios', undefined, url)).toThrow(
    'Configure an HTTPS production API URL',
  );
});
