import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canShowRewardedAd, completedMonetagReward, markRewardedAdValued,
  isMonetagConfigured, MONETAG_ZONE, REWARDED_AD_COOLDOWN_MS, showMonetagRewarded
} from '../ads.js';

function memoryStorage() {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) };
}

test('only Monetag valued events count as completed rewards', () => {
  assert.equal(completedMonetagReward(undefined), false);
  assert.equal(completedMonetagReward({ reward_event_type: 'valued' }), true);
  for (const result of [{ reward_event_type: 'closed' }, { reward_event_type: 'skip' }, { done: true }, null]) {
    assert.equal(completedMonetagReward(result), false);
  }
});

test('an unconfigured zone never requests an ad', async () => {
  const result = await showMonetagRewarded({ zone: '', storage: memoryStorage() });
  assert.equal(result.completed, false);
  assert.equal(result.reward_event_type, 'unconfigured');
});

test('Brain Zap uses its own Monetag TMA zone and keeps a 60 second cooldown', () => {
  assert.equal(MONETAG_ZONE, '12430617');
  assert.equal(isMonetagConfigured(), true);
  assert.equal(isMonetagConfigured('12345678'), true);
  assert.equal(isMonetagConfigured('0'), false);
  assert.equal(isMonetagConfigured('Orbit123'), false);
  assert.equal(REWARDED_AD_COOLDOWN_MS, 60_000);
  const storage = memoryStorage();
  assert.equal(canShowRewardedAd(100_000, storage), true);
  markRewardedAdValued(100_000, storage);
  assert.equal(canShowRewardedAd(159_999, storage), false);
  assert.equal(canShowRewardedAd(160_000, storage), true);
});

test('a valued event grants completion and stores cooldown; skipped ads do not', async () => {
  const storage = memoryStorage();
  const originalWindow = globalThis.window;
  let payload;
  globalThis.window = { show_12345678: async (request) => { payload = request; return { reward_event_type: 'valued' }; } };
  try {
    const result = await showMonetagRewarded({ zone: '12345678', requestVar: 'brain_zap_bonus_coins', now: 10, storage });
    assert.equal(result.completed, true);
    assert.equal(payload.requestVar, 'brain_zap_bonus_coins');
    assert.ok(payload.ymid);
    assert.equal(canShowRewardedAd(Date.now(), storage), false);
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});

test('a skipped ad does not grant completion or start cooldown', async () => {
  const storage = memoryStorage();
  const originalWindow = globalThis.window;
  globalThis.window = { show_12345678: async () => ({ reward_event_type: 'closed' }) };
  try {
    const result = await showMonetagRewarded({ zone: '12345678', storage });
    assert.equal(result.completed, false);
    assert.equal(canShowRewardedAd(Date.now(), storage), true);
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});
