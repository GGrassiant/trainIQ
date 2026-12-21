import { Platform, TurboModuleRegistry } from 'react-native';
import type { TurboModule } from 'react-native';

interface SourceCode extends TurboModule {
  getConstants(): { scriptURL: string };
}

// Set this to the deployed HTTPS API origin before making a release build.
const PRODUCTION_API_URL = '';

function productionApiUrl(value: string): string {
  // React Native 0.89's URL polyfill does not validate origins or handle IPv6 hosts.
  const [, host = '', port = '443'] =
    /^https:\/\/(\[[a-f\d:.]+\]|[a-z\d.-]+)(?::(\d{1,5}))?\/?$/i.exec(value) ??
    [];
  const validHost =
    host.startsWith('[') ||
    host
      .split('.')
      .every(label => /^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(label));
  const portNumber = Number(port);
  if (!validHost || portNumber < 1 || portNumber > 65535) {
    throw new Error('Configure an HTTPS production API URL in apiUrl.ts');
  }

  return value.replace(/\/$/, '');
}

function developmentApiUrl(platform: string, scriptUrl?: string): string {
  const host = scriptUrl?.match(
    /^https?:\/\/(\[[^\]]+\]|[^/:]+)(?::\d+)?\//,
  )?.[1];
  if (host) {
    return `http://${host}:3000`;
  }

  return platform === 'android'
    ? 'http://10.0.2.2:3000'
    : 'http://localhost:3000';
}

export function resolveApiUrl(
  development: boolean,
  platform: string,
  scriptUrl?: string,
  productionUrl = PRODUCTION_API_URL,
): string {
  return development
    ? developmentApiUrl(platform, scriptUrl)
    : productionApiUrl(productionUrl);
}

export const TRAINIQ_API_URL = resolveApiUrl(
  __DEV__,
  Platform.OS,
  __DEV__
    ? TurboModuleRegistry.get<SourceCode>('SourceCode')?.getConstants()
        .scriptURL
    : undefined,
);
