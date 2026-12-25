/** En qué celular y navegador estamos, para dar los pasos correctos. */
export type Device = { ios: boolean; android: boolean; inApp: boolean; chrome: boolean };
export function device(ua: string, mac = false): Device {
  const ios = /iPhone|iPad|iPod/.test(ua) || mac, android = /Android/.test(ua), inApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|; wv\)/.test(ua);
  return { ios, android, inApp, chrome: android && !inApp && /Chrome\/\d/.test(ua) && !/SamsungBrowser|OPR\/|EdgA|Firefox|DuckDuckGo|YaBrowser/.test(ua) };
}
const n = globalThis.navigator;
export const here = device(n?.userAgent ?? "", n?.platform === "MacIntel" && n?.maxTouchPoints > 1), ios = here.ios;
/** Abre esta misma página en Chrome desde Facebook, Instagram u otro navegador de Android. */
export const inChrome = () => `intent://${location.host}/#Intent;scheme=https;package=com.android.chrome;end`;
