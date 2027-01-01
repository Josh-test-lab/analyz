import { renderSky } from './sky.js';
import { LABELS, resolveState, summarize } from './status.js';
import { drawWires } from './wires.js';

// 由 GitHub Actions 更新；不可指向 workers.dev，以免訪客耗用共用額度。
const STATUS_URL = 'https://raw.githubusercontent.com/Josh-test-lab/analyz/status/status.json';
const services = [...document.querySelectorAll('.service')];

async function loadStatus() {
  try {
    const response = await fetch(STATUS_URL, { cache: 'no-cache', signal: AbortSignal.timeout(10000) });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

function renderStatus(data) {
  const now = Date.now();
  // 首頁與作品集都屬於主站，共用同一個檢查結果，統計時只算一次。
  const states = new Map();
  for (const service of services) {
    const id = service.dataset.service;
    const state = resolveState(data?.services?.[id], now);
    states.set(id, state);
    service.dataset.state = state;
    const label = service.querySelector('.state');
    label.dataset.state = state;
    label.textContent = LABELS[state];
  }

  const overall = document.querySelector('#overall');
  const summary = summarize([...states.values()]);
  overall.dataset.state = summary.state;
  overall.textContent = summary.text;

  const updatedAt = new Date(data?.updated_at ?? NaN);
  if (!Number.isNaN(updatedAt.getTime())) {
    const time = updatedAt.toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' });
    document.querySelector('#updated').textContent = `最後檢查：${time}`;
  }
}

// 滑過與鍵盤焦點由 CSS 顯示卡片；點擊則固定開啟，讓觸控也能使用。
function openCard(selected) {
  for (const service of services) {
    const isOpen = service === selected;
    service.classList.toggle('open', isOpen);
    service.querySelector('button').setAttribute('aria-expanded', String(isOpen));
  }
}

document.addEventListener('click', (event) => {
  const service = event.target.closest('.service');
  if (event.target.closest('.card')) return;
  openCard(service?.classList.contains('open') ? null : service);
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  openCard(null);
  document.activeElement?.blur();
});

const updateSky = () => renderSky(new Date());
updateSky();
setInterval(updateSky, 60000);

renderStatus(await loadStatus());
drawWires();
addEventListener('resize', () => {
  updateSky();
  drawWires();
});
