import test from 'node:test';
import assert from 'node:assert/strict';
import { buildServices, checkAll, checkService } from '../scripts/check_services.mjs';

const ENV = {
  CLOSURE_BACKUP_URL: 'https://backup.test/', COUNTER_URL: 'https://counter.test/', HARVEST_STATUS_URL: 'https://harvest.test/',
};
const NOW = Date.parse('2027-01-01T12:00:00Z');
const CLOSURE_OK = { areas: { 臺北市: { summary: ['暫無公告 (No announcements)'] } } };
const service = (id) => buildServices(ENV).find((item) => item.id === id);
const json = (data, status = 200) => () => Response.json(data, { status });

// 依序使用每次嘗試的回應；最後一個會重複使用。
async function run(id, ...replies) {
  const calls = { fetch: 0, sleep: 0 };
  const fetcher = async () => {
    const reply = replies[Math.min(calls.fetch, replies.length - 1)];
    calls.fetch += 1;
    return reply();
  };
  const status = await checkService(service(id), { fetcher, sleep: async () => { calls.sleep += 1; } });
  return { status, ...calls };
}
const fail = () => { throw new Error('逾時'); };

test('第一次成功就不重試', async () => {
  assert.deepEqual(await run('website', () => new Response('')), { status: 'ok', fetch: 1, sleep: 0 });
});

test('逾時或錯誤後重試成功視為正常', async () => {
  const result = await run('website', fail, () => new Response('', { status: 502 }), () => new Response(''));
  assert.deepEqual(result, { status: 'ok', fetch: 3, sleep: 2 });
});

test('連續三次失敗才算異常', async () => {
  assert.deepEqual(await run('website', fail), { status: 'down', fetch: 3, sleep: 2 });
});

test('停班課回 200 但沒有有效資料時視為異常', async () => {
  const failed = { areas: { 臺北市: { summary: ['無法取得資訊 (Unable to fetch data)'] } } };
  assert.equal((await run('closure', json(CLOSURE_OK))).status, 'ok');
  for (const reply of [json(failed), json({ areas: {} }), json({}), () => new Response('<html>')]) {
    assert.equal((await run('closure', reply)).status, 'down');
  }
});

test('Harvest 分辨正常、維護中與異常', async () => {
  assert.equal((await run('harvest', json({ status: 'ok', maintenance: false }))).status, 'ok');
  assert.equal((await run('harvest', json({ status: 'ok', maintenance: true }, 503))).status, 'maintenance');
  assert.equal((await run('harvest', json({ status: 'error', maintenance: false }))).status, 'down');
});

const options = (calls) => ({
  now: () => NOW,
  sleep: async () => {},
  fetcher: async (url) => {
    calls.push(url);
    return Response.json({ ...CLOSURE_OK, status: 'ok', version: '不可公開' });
  },
});
const closureAt = (status, time) => ({ services: { closure: { status, checked_at: time } } });

test('停班課每小時檢查一次，但異常時每次都重新檢查', async () => {
  const closure = [service('closure')];
  const cases = [
    [closureAt('ok', '2027-01-01T11:30:00Z'), 0],
    [closureAt('ok', '2027-01-01T11:00:00Z'), 1],
    [closureAt('down', '2027-01-01T11:30:00Z'), 1],
    [closureAt('ok', '2027-01-01T13:00:00Z'), 1],
    [null, 1],
  ];
  for (const [previous, expected] of cases) {
    const calls = [];
    await checkAll(closure, previous, options(calls));
    assert.equal(calls.length, expected);
  }
});

test('沒有設定網址的服務會略過，結果只含狀態與時間', async () => {
  const result = await checkAll(buildServices({}), null, options([]));
  assert.deepEqual(Object.keys(result.services), ['website', 'speedtest', 'closure']);
  assert.deepEqual(result.services.closure, { status: 'ok', checked_at: '2027-01-01T12:00:00.000Z' });
});

test('計數器網址貼成 /count 時仍只檢查登入頁', () => {
  const services = buildServices({ COUNTER_URL: 'https://counter.test/count?page=home' });
  assert.equal(services.find(({ id }) => id === 'counter').url, 'https://counter.test/');
});
