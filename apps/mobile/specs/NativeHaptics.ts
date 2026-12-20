import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  notifySuccess(): void;
}

export default TurboModuleRegistry.get<Spec>('NativeHaptics');
