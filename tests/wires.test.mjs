import test from 'node:test';
import assert from 'node:assert/strict';
import { pickWireState } from '../public/wires.js';

test('訊號線取兩端較嚴重的狀態', () => {
  assert.equal(pickWireState(['ok', 'ok']), 'ok');
  assert.equal(pickWireState(['ok', 'down']), 'down');
  assert.equal(pickWireState(['maintenance', 'unknown']), 'unknown');
  assert.equal(pickWireState([undefined, undefined]), 'unknown');
});
