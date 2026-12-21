import { Platform, TurboModuleRegistry } from 'react-native';
import type { TurboModule } from 'react-native';

interface SourceCode extends TurboModule {
  getConstants(): { scriptURL: string };
}

// Set this to the deployed HTTPS API origin before making a release build.
const PRODUCTION_API_URL = '';

export function resolveApiUrl(
  development: boolean,
  platform: string,
  scriptUrl?: string,
  productionUrl = PRODUCTION_API_URL,
): string {
  if (!development) {
    const origin = productionUrl.match(
      /^https:\/\/(?:[a-z\d](?:[a-z\d-]*[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]*[a-z\d])?)*|\[[a-f\d:.]+\])(?::(\d{1,5}))?\/?$/i,
    );
    if (!origin || (origin[1] && (+origin[1] < 1 || +origin[1] > 65535))) {
      throw new Error('Configure an HTTPS production API URL in apiUrl.ts');
    }
    return productionUrl.replace(/\/$/, '');
  }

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

export const TRAINIQ_API_URL = resolveApiUrl(
  __DEV__,
  Platform.OS,
  __DEV__
    ? TurboModuleRegistry.get<SourceCode>('SourceCode')?.getConstants()
        .scriptURL
    : undefined,
);
