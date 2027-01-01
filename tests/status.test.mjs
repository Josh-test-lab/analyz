import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveState, summarize } from '../public/status.js';

const now = Date.parse('2027-01-01T12:00:00Z');
const at = (time, status = 'ok') => ({ status, checked_at: time });

test('兩小時內的已知狀態照原值顯示', () => {
  for (const status of ['ok', 'maintenance', 'down']) {
    assert.equal(resolveState(at('2027-01-01T11:30:00Z', status), now), status);
  }
  assert.equal(resolveState(at('2027-01-01T10:00:00Z'), now), 'ok');
});

test('過舊、缺少或格式錯誤的資料視為未更新', () => {
  assert.equal(resolveState(at('2027-01-01T09:59:59Z'), now), 'unknown');
  for (const bad of [undefined, null, {}, 'ok', { status: 'ok' }, at('壞掉的時間'), at('2027-01-01T11:30:00Z', '其他')]) {
    assert.equal(resolveState(bad, now), 'unknown');
  }
});

test('整體狀態依異常、未更新、維護、正常的順序判斷', () => {
  assert.deepEqual(summarize(['ok', 'ok']), { state: 'ok', text: '全部正常' });
  assert.deepEqual(summarize(['ok', 'maintenance']), { state: 'maintenance', text: '1 項服務維護中' });
  assert.deepEqual(summarize(['maintenance', 'unknown']), { state: 'unknown', text: '1 項狀態未更新' });
  assert.deepEqual(summarize(['unknown', 'unknown']), { state: 'unknown', text: '狀態未更新' });
  assert.deepEqual(summarize(['unknown', 'down', 'down']), { state: 'down', text: '2 項服務異常' });
});
