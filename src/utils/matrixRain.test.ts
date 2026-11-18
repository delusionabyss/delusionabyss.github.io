import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MATRIX_GLYPHS,
  createMatrixColumns,
  pickMatrixGlyph,
  stepMatrixColumn,
} from './matrixRain';

test('pickMatrixGlyph always returns a valid character from MATRIX_GLYPHS', () => {
  for (const sample of [0, 0.25, 0.5, 0.9999]) {
    const ch = pickMatrixGlyph(() => sample);
    assert.equal(ch.length, 1);
    assert.ok(MATRIX_GLYPHS.includes(ch));
  }
});

test('createMatrixColumns builds requested column count with valid speeds', () => {
  const cols = createMatrixColumns(40, 30, () => 0.5);
  assert.equal(cols.length, 40);
  for (const c of cols) {
    assert.ok(c.speedRowsPerTick >= 0.75 && c.speedRowsPerTick <= 1.45);
    assert.ok(MATRIX_GLYPHS.includes(c.headGlyph));
  }
});

test('stepMatrixColumn advances row position and resets past viewport bottom when triggered', () => {
  const initial = { row: 10, speedRowsPerTick: 1.0, headGlyph: 'ｱ' };
  const advanced = stepMatrixColumn(initial, 30, () => 0.2);
  assert.equal(advanced.row, 11);

  const pastBottom = { row: 32, speedRowsPerTick: 1.0, headGlyph: 'ｱ' };
  const reset = stepMatrixColumn(pastBottom, 30, () => 0.99);
  assert.ok(reset.row <= 0);
});
