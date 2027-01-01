import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSky } from '../public/sky.js';

const at = (time) => computeSky(new Date(`${time}+08:00`));

test('太陽從東邊升起、西邊落下，正午最高', () => {
  for (const day of ['2027-01-01', '2027-06-21']) {
    const [morning, noon, evening] = ['07:30', '12:00', '16:30'].map((time) => at(`${day}T${time}:00`).sun);
    assert.ok(morning.east > 0.5 && evening.east < -0.5);
    assert.ok(noon.height > morning.height && noon.height > evening.height);
  }
});

test('半夜太陽在地平線下、星星全亮；正午沒有星星', () => {
  const night = at('2027-01-01T00:00:00');
  assert.ok(night.sun.altitude < -18);
  assert.equal(night.palette.stars, 1);
  assert.equal(at('2027-01-01T12:00:00').palette.stars, 0);
});

test('滿月在半夜高掛，並成為光源', () => {
  const sky = at('2027-01-22T23:30:00');
  assert.ok(sky.moonFraction > 0.97);
  assert.equal(sky.light, sky.moon);
  assert.ok(sky.power > 0.3);
});

test('全天每 10 分鐘都能算出有效的顏色與數值', () => {
  for (let minute = 0; minute < 1440; minute += 10) {
    const sky = computeSky(new Date(Date.parse('2027-06-21T00:00:00+08:00') + minute * 60000));
    assert.doesNotMatch(JSON.stringify(sky), /NaN|null/);
  }
});
