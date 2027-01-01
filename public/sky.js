// 依台灣目前的日月位置，更新天空顏色、日月、建築受光面與地上的影子。全部在瀏覽器計算，不會連線。
import { getMoonIllumination, getMoonPosition, getPosition, getTimes } from './vendor/suncalc.js';

// 台灣本島的地理中心附近；位置依絕對時間計算，所以訪客在任何時區看到的都是台灣的天空。
const LATITUDE = 23.97;
const LONGITUDE = 120.98;
const UTC_OFFSET_MINUTES = 480;
const RAD = Math.PI / 180;

// 依太陽高度（度）設定的色彩，中間的高度用內插。tintAmount 是環境光蓋在建築上的比例。
const KEYFRAMES = [
  { altitude: -18, top: '#0d1730', low: '#2c2a55', hill: '#1c1d3f', tint: '#0f1638', tintAmount: 0.5, stars: 1, glow: 1 },
  { altitude: -8, top: '#16244a', low: '#5b3f70', hill: '#2b2550', tint: '#1a1c46', tintAmount: 0.42, stars: 0.7, glow: 1 },
  { altitude: -1, top: '#2a4a78', low: '#e0836a', hill: '#553a66', tint: '#4a2a5a', tintAmount: 0.26, stars: 0.1, glow: 0.8 },
  { altitude: 5, top: '#2c6c92', low: '#f4bd86', hill: '#75618a', tint: '#ff9a5a', tintAmount: 0.14, stars: 0, glow: 0.4 },
  { altitude: 18, top: '#256f9c', low: '#bfe0e2', hill: '#6f93a0', tint: '#ffffff', tintAmount: 0.05, stars: 0, glow: 0.1 },
  { altitude: 60, top: '#1f6aa0', low: '#a9dbe8', hill: '#6a9aa2', tint: '#ffffff', tintAmount: 0.1, stars: 0, glow: 0 },
];

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const lerp = (from, to, ratio) => from + (to - from) * ratio;

function mixHex(from, to, ratio) {
  const channel = (hex, index) => parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(lerp(channel(from, i), channel(to, i), ratio))).join(' ')})`;
}

function pickPalette(altitude) {
  const value = clamp(altitude, KEYFRAMES[0].altitude, KEYFRAMES.at(-1).altitude);
  const next = Math.max(1, KEYFRAMES.findIndex((frame) => frame.altitude >= value));
  const [from, to] = [KEYFRAMES[next - 1], KEYFRAMES[next]];
  const ratio = (value - from.altitude) / (to.altitude - from.altitude);
  const palette = {};
  for (const key of ['top', 'low', 'hill', 'tint']) palette[key] = mixHex(from[key], to[key], ratio);
  for (const key of ['tintAmount', 'stars', 'glow']) palette[key] = lerp(from[key], to[key], ratio);
  return palette;
}

// 面向南方看天空：東在左、西在右。east 為 1（正東）到 -1（正西），height 為 0（地平線）到 1（天頂）。
function project({ azimuth, altitude }) {
  return {
    altitude,
    east: Math.sin(azimuth * RAD) * Math.cos(altitude * RAD),
    height: Math.sin(altitude * RAD),
  };
}

export function computeSky(date) {
  const sun = project(getPosition(date, LATITUDE, LONGITUDE));
  const moon = project(getMoonPosition(date, LATITUDE, LONGITUDE));
  const moonFraction = getMoonIllumination(date).fraction;
  const sunPower = clamp((sun.altitude + 1) / 8, 0, 1);
  const moonPower = clamp(moon.altitude / 10, 0, 1) * moonFraction * 0.5 * (1 - sunPower);
  const light = sunPower >= moonPower ? sun : moon;
  return { sun, moon, moonFraction, light, power: Math.max(sunPower, moonPower), palette: pickPalette(sun.altitude) };
}

// 亮面預設朝右，畫好後再轉向太陽。
function buildMoonPath(fraction, radius) {
  const inner = radius * Math.abs(1 - 2 * fraction);
  const sweep = fraction > 0.5 ? 1 : 0;
  return `M0 ${-radius}A${radius} ${radius} 0 0 1 0 ${radius}A${inner} ${radius} 0 0 ${sweep} 0 ${-radius}Z`;
}

const formatTime = (date) => date.toLocaleTimeString('zh-TW', {
  timeZone: 'Asia/Taipei', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function describeTime(date) {
  const today = getTimes(date, LATITUDE, LONGITUDE, 0, UTC_OFFSET_MINUTES);
  let next = `${formatTime(today.sunset)} 日落`;
  if (date < today.sunrise) next = `${formatTime(today.sunrise)} 日出`;
  else if (date >= today.sunset) {
    const tomorrow = getTimes(new Date(date.getTime() + 86400000), LATITUDE, LONGITUDE, 0, UTC_OFFSET_MINUTES);
    next = `明天 ${formatTime(tomorrow.sunrise)} 日出`;
  }
  return `台灣時間 ${formatTime(date)}，${next}`;
}

export function renderSky(date) {
  const scene = document.querySelector('.scene');
  const { sun, moon, moonFraction, light, power, palette } = computeSky(date);

  // 日月的軌道介於標題下方與大樓的地面之間，不會蓋到文字。
  const box = scene.getBoundingClientRect();
  const peak = scene.querySelector('.intro').getBoundingClientRect().bottom - box.top + 56;
  const horizon = scene.querySelector('.tower').getBoundingClientRect().bottom - box.top;
  const place = (body) => ({
    x: box.width * (0.5 - body.east * 0.44),
    y: horizon - body.height * (horizon - peak),
  });
  const sunAt = place(sun);
  const moonAt = place(moon);
  const moonTurn = Math.atan2(sunAt.y - moonAt.y, sunAt.x - moonAt.x) / RAD;

  const moveTo = (selector, { x, y }) => {
    scene.querySelector(selector).style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  };
  moveTo('.sun', sunAt);
  moveTo('.moon', moonAt);
  const moonFace = scene.querySelector('.moon path');
  moonFace.setAttribute('d', buildMoonPath(moonFraction, 24));
  moonFace.setAttribute('transform', `rotate(${moonTurn.toFixed(1)})`);

  // 光源越低影子越長，方向與光源相反。
  const styles = {
    '--sky-top': palette.top,
    '--sky-low': palette.low,
    '--hill': palette.hill,
    '--tint': palette.tint,
    '--tint-amount': `${(palette.tintAmount * 100).toFixed(1)}%`,
    '--stars': palette.stars.toFixed(2),
    '--glow': palette.glow.toFixed(2),
    '--shade-left': (power * clamp(-light.east, 0, 1) * 0.45 + 0.04).toFixed(3),
    '--shade-right': (power * clamp(light.east, 0, 1) * 0.45 + 0.04).toFixed(3),
    '--shadow-skew': `${(Math.atan(light.east / Math.max(light.height, 0.3)) / RAD).toFixed(1)}deg`,
    '--shadow-length': clamp(0.25 / Math.max(light.height, 0.1), 0.3, 1).toFixed(2),
    '--shadow-power': (power * 0.6).toFixed(2),
  };
  for (const [name, value] of Object.entries(styles)) scene.style.setProperty(name, value);
  scene.querySelector('#clock').textContent = describeTime(date);
}
