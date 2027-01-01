// 跨服務的訊號線：依建築目前的位置畫線，顏色跟著兩端服務的狀態。
// 新增關聯時，在這裡加一組 data-node 的名稱即可。
const LINKS = [
  { from: 'home', to: 'counter' },
  { from: 'closure', to: 'closure_backup' },
];
const SVG_NS = 'http://www.w3.org/2000/svg';
const PRIORITY = ['down', 'unknown', 'maintenance', 'ok'];

export function pickWireState(states) {
  return PRIORITY.find((state) => states.includes(state)) ?? 'unknown';
}

function create(name, attributes) {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

export function drawWires() {
  const svg = document.querySelector('.wires');
  const origin = svg.getBoundingClientRect();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  svg.replaceChildren(...LINKS.flatMap(({ from, to }) => {
    const source = document.querySelector(`[data-node="${from}"]`);
    const target = document.querySelector(`[data-node="${to}"]`);
    const floor = source.getBoundingClientRect();
    const house = target.querySelector('svg').getBoundingClientRect();

    // 從靠近目標那一側的樓層外牆出發，接到房子頂端的天線。
    const endX = house.left + house.width / 2 - origin.left;
    const endY = house.top + house.height * 0.06 - origin.top;
    const goesRight = endX + origin.left > floor.left + floor.width / 2;
    const startX = (goesRight ? floor.right : floor.left) - origin.left;
    const startY = floor.top + floor.height / 2 - origin.top;
    const reach = Math.max(24, Math.abs(endX - startX) * 0.6) * (goesRight ? 1 : -1);
    const d = `M${startX} ${startY}C${startX + reach} ${startY} ${endX} ${Math.min(startY, endY - 40)} ${endX} ${endY}`;

    const state = pickWireState([source, target].map((item) => item.dataset.state));
    const group = create('g', { 'data-state': state });
    group.append(create('path', { d }), create('circle', { cx: startX, cy: startY, r: 5 }), create('circle', { cx: endX, cy: endY, r: 5 }));
    if (state === 'ok' && !reduceMotion) {
      const pulse = create('circle', { class: 'pulse', r: 5 });
      pulse.append(create('animateMotion', { path: d, dur: '2.8s', repeatCount: 'indefinite' }));
      group.append(pulse);
    }
    return group;
  }));
}
