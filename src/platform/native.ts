import { Capacitor } from '@capacitor/core';

/** Application native (Capacitor), pas le navigateur. */
export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}
