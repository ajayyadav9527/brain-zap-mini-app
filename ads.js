// Main SDK zone created specifically for @BrainZapAjayBot in Monetag.
export const MONETAG_ZONE = '12430617';
export const MONETAG_SDK_URL = 'https://libtl.com/sdk.js';
export const REWARDED_AD_COOLDOWN_MS = 60_000;

const COOLDOWN_KEY = 'brain_zap_rewarded_last_valued_ts';
let sdkPromise;

function sessionStore() {
  try { return globalThis.sessionStorage; } catch { return null; }
}

export function canShowRewardedAd(now = Date.now(), storage = sessionStore()) {
  try {
    const lastValued = Number(storage?.getItem(COOLDOWN_KEY) || 0);
    return !Number.isFinite(lastValued) || lastValued <= 0 || now - lastValued >= REWARDED_AD_COOLDOWN_MS;
  } catch { return true; }
}

export function markRewardedAdValued(now = Date.now(), storage = sessionStore()) {
  try { storage?.setItem(COOLDOWN_KEY, String(now)); } catch {}
}

export function completedMonetagReward(result) {
  // Monetag's promise also resolves on an early close. Only a valued event
  // from the SDK is proof that the rewarded view completed.
  return result?.reward_event_type === 'valued';
}

export function isMonetagConfigured(zone = MONETAG_ZONE) {
  return /^\d+$/.test(String(zone)) && Number(zone) > 0;
}

function loadShowFunction(zone) {
  const functionName = `show_${zone}`;
  if (typeof globalThis.window?.[functionName] === 'function') return Promise.resolve(globalThis.window[functionName]);
  if (typeof document === 'undefined') return Promise.reject(new Error('Rewarded ads only run in a browser.'));
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.async = true;
    script.src = MONETAG_SDK_URL;
    script.dataset.zone = zone;
    script.dataset.sdk = functionName;
    let timer;
    const fail = (message) => {
      clearTimeout(timer);
      script.onload = script.onerror = null;
      script.remove();
      sdkPromise = null;
      reject(new Error(message));
    };
    timer = setTimeout(() => fail('Ad service timed out. Please try again later.'), 10_000);
    script.onload = () => {
      clearTimeout(timer);
      const show = globalThis.window?.[functionName];
      if (typeof show !== 'function') return fail('Ad service is unavailable right now.');
      resolve(show);
    };
    script.onerror = () => fail('Ad service could not be loaded.');
    document.head.append(script);
  });
  return sdkPromise;
}

export async function showMonetagRewarded({ zone = MONETAG_ZONE, requestVar = 'brain_zap_bonus_coins', now = Date.now(), storage = sessionStore() } = {}) {
  if (!isMonetagConfigured(zone)) {
    return { completed: false, reward_event_type: 'unconfigured', reason: 'Brain Zap ads are not configured yet.' };
  }
  if (!canShowRewardedAd(now, storage)) {
    return { completed: false, reward_event_type: 'cooldown', reason: 'Please wait a little before watching another rewarded ad.' };
  }
  try {
    const show = await loadShowFunction(zone);
    const ymid = globalThis.crypto?.randomUUID?.() || `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    // The generated TMA API accepts tracking options, not a generic format
    // selector. The result distinguishes a valued view from an early close.
    const result = await show({ ymid, requestVar });
    if (completedMonetagReward(result)) {
      markRewardedAdValued(Date.now(), storage);
      return { completed: true, reward_event_type: 'valued' };
    }
    return { completed: false, reward_event_type: result?.reward_event_type || 'closed', reason: 'The ad was not completed, so no reward was added.' };
  } catch (error) {
    sdkPromise = null;
    return { completed: false, reward_event_type: 'error', reason: error?.message || 'Ad service is unavailable right now.' };
  }
}
