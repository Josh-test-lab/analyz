// 狀態判斷：只處理資料，不碰畫面，讓測試可以直接匯入。
const STALE_MS = 2 * 60 * 60 * 1000;
const KNOWN_STATES = ['ok', 'maintenance', 'down'];

export const LABELS = {
  ok: '正常',
  maintenance: '維護中',
  down: '異常',
  unknown: '狀態未更新',
};

// 資料缺少、格式不對或過舊時一律回傳 unknown，避免把舊的綠燈當成現況。
export function resolveState(service, now) {
  const age = now - Date.parse(service?.checked_at);
  const isFresh = age <= STALE_MS;
  return isFresh && KNOWN_STATES.includes(service.status) ? service.status : 'unknown';
}

export function summarize(states) {
  const count = (state) => states.filter((item) => item === state).length;
  if (count('down')) return { state: 'down', text: `${count('down')} 項服務異常` };
  if (count('unknown')) {
    const all = count('unknown') === states.length;
    return { state: 'unknown', text: all ? '狀態未更新' : `${count('unknown')} 項狀態未更新` };
  }
  if (count('maintenance')) return { state: 'maintenance', text: `${count('maintenance')} 項服務維護中` };
  return { state: 'ok', text: '全部正常' };
}
