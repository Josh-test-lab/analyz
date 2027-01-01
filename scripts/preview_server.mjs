// 本機預覽：提供 public/ 的檔案，並用假資料模擬各種狀態。不會上線。
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const PORT = 4180;
const PUBLIC_DIR = new URL('../public/', import.meta.url);
const FILES = ['index.html', 'style.css', 'app.js', 'status.js', 'sky.js', 'wires.js', 'vendor/suncalc.js'];
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
const IDS = ['website', 'closure', 'speedtest', 'harvest', 'closure_backup', 'counter'];
const SCENARIOS = {
  ok: '全部正常', down: '部分異常', maintenance: 'Harvest 維護中', stale: '資料過舊', missing: '讀取失敗',
};

function buildStatus(scenario) {
  const ageMinutes = scenario === 'stale' ? 180 : 12;
  const time = new Date(Date.now() - ageMinutes * 60000).toISOString();
  const services = Object.fromEntries(IDS.map((id) => [id, { status: 'ok', checked_at: time }]));
  if (scenario === 'down') {
    services.closure.status = 'down';
    services.counter.status = 'down';
  }
  if (scenario === 'maintenance') services.harvest.status = 'maintenance';
  return JSON.stringify({ updated_at: time, services });
}

// 工具列只加在預覽回應裡，不會寫進 public/。
function buildToolbar(current) {
  const links = Object.entries(SCENARIOS).map(([key, label]) =>
    `<a href="/?demo=${key}" style="color:#fff;padding:6px;${key === current ? 'font-weight:700' : ''}">${label}</a>`);
  return `<style>footer{padding-bottom:100px!important}</style><div style="position:fixed;bottom:0;right:0;z-index:9;display:flex;flex-wrap:wrap;background:#000;color:#fff;font-size:13px;padding:4px 8px"><span style="padding:6px">草稿・假資料</span>${links.join('')}
<label style="display:flex;align-items:center;gap:6px;padding:6px">台灣時間 <input id="demo-time" type="range" min="0" max="1439" step="5" style="width:160px"> <output id="demo-clock">目前</output></label></div>
<script type="module">
import { renderSky } from './sky.js';
const input = document.querySelector('#demo-time');
const initial = new URLSearchParams(location.search).get('time');
let selected = null;
// 以今天的台灣日期加上選定的分鐘數；每秒重畫一次，避免被頁面的定時更新蓋掉。
const draw = () => {
  if (selected === null) return;
  const day = new Date(Date.now() + 288e5).toISOString().slice(0, 10);
  renderSky(new Date(Date.parse(day + 'T00:00:00+08:00') + selected * 60000));
  const pad = (value) => String(value).padStart(2, '0');
  document.querySelector('#demo-clock').textContent = pad(Math.floor(selected / 60)) + ':' + pad(selected % 60);
};
input.addEventListener('input', () => { selected = Number(input.value); draw(); });
if (initial) { const [hour, minute] = initial.split(':').map(Number); selected = hour * 60 + minute; input.value = selected; draw(); }
setInterval(draw, 1000);
</script>`;
}

createServer(async (request, response) => {
  const url = new URL(request.url, `http://localhost:${PORT}`);
  const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  const send = (code, type, body) => response
    .writeHead(code, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store' })
    .end(body);

  if (name === 'status.json') {
    const referer = URL.parse(request.headers.referer ?? '');
    const scenario = referer?.searchParams.get('demo') ?? 'ok';
    return scenario === 'missing' ? send(404, 'text/plain', '') : send(200, 'application/json', buildStatus(scenario));
  }
  if (!FILES.includes(name)) return send(404, 'text/plain', '找不到檔案');

  let body = await readFile(new URL(name, PUBLIC_DIR), 'utf8');
  if (name === 'index.html') body = body.replace('</body>', `${buildToolbar(url.searchParams.get('demo') ?? 'ok')}</body>`);
  // 預覽改讀假資料，不連到真正的狀態檔。
  if (name === 'app.js') body = body.replace(/https:\/\/raw\.githubusercontent\.com[^']+/, 'status.json');
  return send(200, TYPES[extname(name)], body);
}).listen(PORT, '127.0.0.1', () => console.log(`預覽：http://localhost:${PORT}`));
