import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canShowRewardedAd, completedMonetagReward, markRewardedAdValued,
  MONETAG_ZONE, REWARDED_AD_COOLDOWN_MS, showMonetagRewarded
} from '../ads.js';

function memoryStorage() {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) };
}

test('only Monetag valued events count as completed rewards', () => {
  assert.equal(completedMonetagReward({ reward_event_type: 'valued' }), true);
  for (const result of [{ reward_event_type: 'closed' }, { reward_event_type: 'skip' }, { done: true }, null]) {
    assert.equal(completedMonetagReward(result), false);
  }
});

test('rewarded ads use the Orbit Merge Monetag TMA zone and a 60 second cooldown', () => {
  assert.equal(MONETAG_ZONE, '12304789');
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
  globalThis.window = {
    [`show_${MONETAG_ZONE}`]: async (request) => { payload = request; return { reward_event_type: 'valued' }; }
  };
  try {
    const result = await showMonetagRewarded({ requestVar: 'brain_zap_bonus_coins', now: 10, storage });
    assert.equal(result.completed, true);
    assert.equal(payload.type, 'end');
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
  globalThis.window = { [`show_${MONETAG_ZONE}`]: async () => ({ reward_event_type: 'closed' }) };
  try {
    const result = await showMonetagRewarded({ storage });
    assert.equal(result.completed, false);
    assert.equal(canShowRewardedAd(Date.now(), storage), true);
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});
