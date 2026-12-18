import { Capacitor } from '@capacitor/core';

/** Application native (Capacitor), pas le navigateur. */
export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

/** Navigateur de téléphone ou de tablette. */
export function isMobile(): boolean {
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}
