export const COLUMN_COUNT = 3;
export const MAX_ROWS = 14;
export const INITIAL_ROWS = 7;
export const TIME_LIMIT = 10;
export const LEVEL_SCORE_STEP = 20;
export const ROW_TIME_BONUS = 1;
export const MATCH_TIME_BONUS = 2;
export const MAX_SCORING_COMBO = 5;

export const BLOCK_COLORS = [
  "red",
  "green",
  "blue",
  "yellow",
  "purple",
  "cyan",
  "magenta",
  "orange",
  "gray",
  "olive",
  "pink",
] as const;

export type PlayableColor = (typeof BLOCK_COLORS)[number];
export type CellColor = PlayableColor | "none";
export type ColumnIndex = 0 | 1 | 2;

export interface Cell {
  readonly color: CellColor;
}

export type GameGrid = ReadonlyArray<ReadonlyArray<Cell>>;
export type RandomSource = () => number;

export interface MatchedCell {
  readonly key: string;
  readonly row: number;
  readonly column: ColumnIndex;
  readonly color: PlayableColor;
}

export interface MatchWave {
  readonly cells: readonly MatchedCell[];
}

export interface MatchResolution {
  readonly grid: GameGrid;
  readonly removedCount: number;
  readonly cascades: number;
  readonly waves: readonly MatchWave[];
}

export interface MoveResult {
  readonly grid: GameGrid;
  readonly moved: boolean;
  readonly reason?: "empty-source" | "full-destination" | "same-column";
}

const EMPTY_CELL: Cell = { color: "none" };
const DEFAULT_SEED = 2_024_10_24;

const cloneGrid = (grid: GameGrid): Cell[][] =>
  grid.map((row) => row.map((cell) => ({ ...cell })));

const trimEmptyRows = (grid: Cell[][]): GameGrid => {
  let lastOccupiedRow = grid.length - 1;

  while (
    lastOccupiedRow >= 0 &&
    grid[lastOccupiedRow].every((cell) => cell.color === "none")
  ) {
    lastOccupiedRow -= 1;
  }

  return grid.slice(0, lastOccupiedRow + 1);
};

export const createSeededRandom = (seed: number): RandomSource => {
  let state = seed >>> 0;

  return () => {
    state = (state * 1_664_525 + 1_013_904_223) >>> 0;
    return state / 4_294_967_296;
  };
};

export const createRandomRow = (
  palette: readonly PlayableColor[],
  random: RandomSource = Math.random,
): ReadonlyArray<Cell> => {
  if (palette.length === 0) {
    throw new Error("A color palette must contain at least one color.");
  }

  return Array.from({ length: COLUMN_COUNT }, () => ({
    color: palette[Math.floor(random() * palette.length)],
  }));
};

export const createStartingGrid = (
  random: RandomSource = createSeededRandom(DEFAULT_SEED),
): GameGrid => {
  const palette = BLOCK_COLORS.slice(0, 3);
  const grid: Cell[][] = [];

  for (let rowIndex = 0; rowIndex < INITIAL_ROWS; rowIndex += 1) {
    const row: Cell[] = [];

    for (let column = 0; column < COLUMN_COUNT; column += 1) {
      const previous = grid[rowIndex - 1]?.[column]?.color;
      const beforePrevious = grid[rowIndex - 2]?.[column]?.color;
      const choices = palette.filter(
        (color) => color !== previous || color !== beforePrevious,
      );

      row.push({ color: choices[Math.floor(random() * choices.length)] });
    }

    grid.push(row);
  }

  return grid;
};

export const getLevel = (score: number): number =>
  Math.min(
    Math.floor(score / LEVEL_SCORE_STEP) + 1,
    BLOCK_COLORS.length - 2,
  );

export const getPaletteForLevel = (
  level: number,
): readonly PlayableColor[] =>
  BLOCK_COLORS.slice(0, Math.min(level + 2, BLOCK_COLORS.length));

export const getComboMoveLimit = (level: number): number => level + 2;

export const getMatchScore = (
  removedCount: number,
  combo: number,
): number => {
  if (removedCount <= 0) {
    return 0;
  }

  const scoringCombo = Math.min(
    Math.max(combo, 1),
    MAX_SCORING_COMBO,
  );
  const comboBonus = Math.ceil(
    (removedCount * (scoringCombo - 1)) / (MAX_SCORING_COMBO - 1),
  );

  return removedCount + comboBonus;
};

export const findBottomBlockRow = (
  grid: GameGrid,
  column: ColumnIndex,
): number => {
  for (let row = grid.length - 1; row >= 0; row -= 1) {
    const color = grid[row]?.[column]?.color;
    if (color !== undefined && color !== "none") {
      return row;
    }
  }

  return -1;
};

export const prependRow = (
  grid: GameGrid,
  row: ReadonlyArray<Cell>,
): GameGrid => [row.map((cell) => ({ ...cell })), ...cloneGrid(grid)];

export const moveBottomBlock = (
  grid: GameGrid,
  sourceColumn: ColumnIndex,
  destinationColumn: ColumnIndex,
): MoveResult => {
  if (sourceColumn === destinationColumn) {
    return { grid, moved: false, reason: "same-column" };
  }

  const sourceRow = findBottomBlockRow(grid, sourceColumn);
  if (sourceRow < 0) {
    return { grid, moved: false, reason: "empty-source" };
  }

  const destinationRow = findBottomBlockRow(grid, destinationColumn) + 1;
  if (destinationRow >= MAX_ROWS) {
    return { grid, moved: false, reason: "full-destination" };
  }

  const nextGrid = cloneGrid(grid);
  while (nextGrid.length <= destinationRow) {
    nextGrid.push(
      Array.from({ length: COLUMN_COUNT }, () => ({ ...EMPTY_CELL })),
    );
  }

  const movingCell = nextGrid[sourceRow][sourceColumn];
  nextGrid[sourceRow][sourceColumn] = { ...EMPTY_CELL };
  nextGrid[destinationRow][destinationColumn] = { ...movingCell };

  return { grid: trimEmptyRows(nextGrid), moved: true };
};

export const findMatchingCellKeys = (grid: GameGrid): readonly string[] => {
  const matches = new Set<string>();

  for (let column = 0; column < COLUMN_COUNT; column += 1) {
    let runStart = 0;

    while (runStart < grid.length) {
      const color = grid[runStart]?.[column]?.color ?? "none";
      let runEnd = runStart + 1;

      while (
        runEnd < grid.length &&
        grid[runEnd]?.[column]?.color === color
      ) {
        runEnd += 1;
      }

      if (color !== "none" && runEnd - runStart >= 3) {
        for (let row = runStart; row < runEnd; row += 1) {
          matches.add(`${row}:${column}`);
        }
      }

      runStart = runEnd;
    }
  }

  return [...matches];
};

export const removeMatchedCells = (
  grid: GameGrid,
  matchedCells: readonly string[],
): GameGrid => {
  const matches = new Set(matchedCells);
  const compactedColumns = Array.from(
    { length: COLUMN_COUNT },
    (_, column) =>
      grid
        .map((row, rowIndex) => ({ cell: row[column], rowIndex }))
        .filter(
          ({ cell, rowIndex }) =>
            cell.color !== "none" && !matches.has(`${rowIndex}:${column}`),
        )
        .map(({ cell }) => ({ ...cell })),
  );

  const rowCount = Math.max(0, ...compactedColumns.map((column) => column.length));

  return Array.from({ length: rowCount }, (_, row) =>
    compactedColumns.map((column) => column[row] ?? { ...EMPTY_CELL }),
  );
};

export const resolveMatches = (grid: GameGrid): MatchResolution => {
  let resolvedGrid = cloneGrid(grid);
  let removedCount = 0;
  let cascades = 0;
  const waves: MatchWave[] = [];

  while (true) {
    const matches = findMatchingCellKeys(resolvedGrid);
    if (matches.length === 0) {
      break;
    }

    const cells: MatchedCell[] = [];

    for (const key of matches) {
      const [rowValue, columnValue] = key.split(":").map(Number);
      const column = columnValue as ColumnIndex;
      const color = resolvedGrid[rowValue]?.[column]?.color;

      if (color !== undefined && color !== "none") {
        cells.push({ key, row: rowValue, column, color });
      }
    }

    waves.push({ cells });
    removedCount += cells.length;
    cascades += 1;
    resolvedGrid = cloneGrid(removeMatchedCells(resolvedGrid, matches));
  }

  return { grid: resolvedGrid, removedCount, cascades, waves };
};
