export const MATRIX_GLYPHS =
  'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789:=*+-<>¦|_';

export interface MatrixColumnState {
  row: number;
  speedRowsPerTick: number;
  headGlyph: string;
}

export function pickMatrixGlyph(randomFn: () => number = Math.random): string {
  const idx = Math.floor(randomFn() * MATRIX_GLYPHS.length);
  return MATRIX_GLYPHS.charAt(Math.max(0, Math.min(MATRIX_GLYPHS.length - 1, idx)));
}

export function createMatrixColumns(
  columnCount: number,
  maxInitialRows = 28,
  randomFn: () => number = Math.random
): MatrixColumnState[] {
  const safeCount = Math.max(0, Math.floor(columnCount));
  const cols: MatrixColumnState[] = [];
  for (let i = 0; i < safeCount; i++) {
    cols.push({
      // Stagger starts above and across the viewport so rain cascades naturally
      row: Math.floor(randomFn() * (maxInitialRows + 16)) - 16,
      speedRowsPerTick: 0.75 + randomFn() * 0.7,
      headGlyph: pickMatrixGlyph(randomFn),
    });
  }
  return cols;
}

export function stepMatrixColumn(
  col: MatrixColumnState,
  totalRows: number,
  randomFn: () => number = Math.random
): MatrixColumnState {
  const nextRow = col.row + col.speedRowsPerTick;
  if (nextRow > totalRows && randomFn() > 0.96) {
    return {
      row: -Math.floor(randomFn() * 12),
      speedRowsPerTick: 0.75 + randomFn() * 0.7,
      headGlyph: pickMatrixGlyph(randomFn),
    };
  }
  return {
    ...col,
    row: nextRow,
    headGlyph: pickMatrixGlyph(randomFn),
  };
}
