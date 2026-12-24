import { appConfig } from "@/lib/app-config";

function storageKey(userId) {
  return `king-fitness:profile:${appConfig.basePath}:${userId}`;
}

export function readRememberedProfile(userId) {
  try {
    const id = localStorage.getItem(storageKey(userId));
    return id && id.length <= 200 ? id : null;
  } catch { return null; }
}

export function rememberProfile(userId, profileId) {
  try { localStorage.setItem(storageKey(userId), profileId); }
  catch { /* Profile selection still works when browser storage is unavailable. */ }
}

export function forgetProfile(userId, profileId) {
  try {
    if (!profileId || readRememberedProfile(userId) === profileId) {
      localStorage.removeItem(storageKey(userId));
    }
  } catch { /* Storage may be blocked by browser privacy settings. */ }
}
