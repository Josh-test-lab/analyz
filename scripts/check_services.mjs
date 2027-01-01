// 檢查各服務並寫出 status.json。由 GitHub Actions 定時執行，不會上線。
// 執行紀錄與 status.json 都是公開的：只能輸出服務代號與狀態，不可輸出網址、回應內容或錯誤訊息。
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const SITE = 'https://yao-chih.netlify.app';
const ATTEMPTS = 3;
const RETRY_DELAY_MS = 10_000;
const TIMEOUT_MS = 20_000;
// GitHub 排程常延遲，所以用「距離上次多久」判斷是否該檢查，不看目前是幾分。
const HOURLY_MS = 50 * 60 * 1000;

const checkPage = async (response) => (response.ok ? 'ok' : null);

// 來源抓取失敗時 API 仍會回 200，只在各縣市摘要寫「無法取得資訊」。
async function checkClosure(response) {
  if (!response.ok) return null;
  const areas = Object.values((await response.json()).areas ?? {});
  const hasData = areas.length > 0 && !JSON.stringify(areas).includes('無法取得資訊');
  return hasData ? 'ok' : null;
}

async function checkHarvest(response) {
  const data = await response.json();
  if (data.maintenance === true) return 'maintenance';
  return response.ok && data.status === 'ok' ? 'ok' : null;
}

export function buildServices(env) {
  return [
    { id: 'website', url: `${SITE}/`, check: checkPage },
    { id: 'speedtest', url: `${SITE}/speedtest/`, check: checkPage },
    { id: 'closure', url: `${SITE}/api/workschoolclose`, check: checkClosure, interval: HOURLY_MS },
    { id: 'closure_backup', url: env.CLOSURE_BACKUP_URL, check: checkClosure, interval: HOURLY_MS },
    // 一律只用根目錄的登入頁；就算設定貼成 /count 也不會增加瀏覽數。
    { id: 'counter', url: env.COUNTER_URL && new URL('/', env.COUNTER_URL).href, check: checkPage },
    { id: 'harvest', url: env.HARVEST_STATUS_URL, check: checkHarvest },
  ];
}

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// check 回傳 null 或發生任何錯誤都算失敗；連續失敗才判定異常，避免短暫中斷造成誤報。
export async function checkService(service, { fetcher = fetch, sleep = wait } = {}) {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      const response = await fetcher(service.url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      const status = await service.check(response);
      if (status) return status;
    } catch {
      // 錯誤訊息可能含網址，不輸出。
    }
    if (attempt < ATTEMPTS) await sleep(RETRY_DELAY_MS);
  }
  return 'down';
}

export async function checkAll(services, previous, options = {}) {
  const now = options.now ?? Date.now;
  const entries = await Promise.all(services.map(async (service) => {
    if (!service.url) return null;
    const last = previous?.services?.[service.id];
    const age = now() - Date.parse(last?.checked_at);
    // 只有正常的結果才沿用；異常時每次都重新檢查，才能盡快恢復綠燈。
    if (service.interval && last?.status === 'ok' && age >= 0 && age < service.interval) {
      return [service.id, { status: last.status, checked_at: last.checked_at }];
    }
    const status = await checkService(service, options);
    return [service.id, { status, checked_at: new Date(now()).toISOString() }];
  }));
  return {
    updated_at: new Date(now()).toISOString(),
    services: Object.fromEntries(entries.filter(Boolean)),
  };
}

async function main() {
  const [previousPath, outputPath] = process.argv.slice(2);
  const previous = await readFile(previousPath, 'utf8').then(JSON.parse).catch(() => null);
  const services = buildServices(process.env);
  const result = await checkAll(services, previous);
  await writeFile(outputPath, `${JSON.stringify(result, null, 2)}\n`);
  for (const { id } of services) console.log(`${id}: ${result.services[id]?.status ?? '未設定網址，略過'}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
