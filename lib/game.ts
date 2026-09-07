export const COLUMN_COUNT = 3;
export const MAX_ROWS = 14;
export const INITIAL_ROWS = 2;
export const TIME_LIMIT = 10;
export const LEVEL_SCORE_STEP = 60;
export const ROW_TIME_BONUS = 1;
export const MATCH_TIME_BONUS = 2;
export const COMBO_SCORE_BONUSES = [0, 1, 2, 3, 4] as const;
export const MAX_SCORING_COMBO = COMBO_SCORE_BONUSES.length;
export const FEVER_COMBO_THRESHOLD = 5;
export const SUPER_FEVER_COMBO_REQUIREMENT = 10;
export const SUPER_FEVER_DURATION = 5;
export const MAX_LEVEL_ROW_INTERVAL_MS = 3_000;
export const ITEM_SPAWN_CHANCE = 1 / 60;
export const ITEM_PITY_ROW_LIMIT = 36;
export const SPAWN_RANDOM_VALUE_COUNT = COLUMN_COUNT + 3;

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
] as const;

export const MAX_LEVEL = BLOCK_COLORS.length - 2;

export const ITEM_TYPES = [
  "clear-lane",
  "clear-color",
  "clear-rows",
] as const;

export type PlayableColor = (typeof BLOCK_COLORS)[number];
export type ItemType = (typeof ITEM_TYPES)[number];
export type CellColor = PlayableColor | "none";
export type ColumnIndex = 0 | 1 | 2;

export type Cell =
  | { readonly color: PlayableColor; readonly item?: never }
  | { readonly color: "none"; readonly item?: never }
  | { readonly color: "none"; readonly item: ItemType };
export type ItemCell = Extract<Cell, { readonly item: ItemType }>;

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
  readonly movedCell?: Cell;
  readonly sourceRow?: number;
  readonly destinationRow?: number;
  readonly reason?: "empty-source" | "full-destination" | "same-column";
}

export interface ItemActivationCell {
  readonly key: string;
  readonly row: number;
  readonly column: ColumnIndex;
  readonly cell: Cell;
}

export interface ItemActivationResult {
  readonly grid: GameGrid;
  readonly activated: boolean;
  readonly item?: ItemType;
  readonly removedCount: number;
  readonly removedCells: readonly ItemActivationCell[];
  readonly targetColor?: PlayableColor;
  readonly anchorRow?: number;
  readonly reason?:
    | "same-column"
    | "empty-source"
    | "not-item"
    | "empty-target"
    | "missing-color-target";
}

const EMPTY_CELL: Cell = { color: "none" };
const DEFAULT_SEED = 2_024_10_24;

export const isItemCell = (cell: Cell | undefined): cell is ItemCell =>
  cell?.item !== undefined;

export const isOccupiedCell = (cell: Cell | undefined): boolean =>
  cell !== undefined && (cell.color !== "none" || isItemCell(cell));

const cloneGrid = (grid: GameGrid): Cell[][] =>
  grid.map((row) => row.map((cell) => ({ ...cell })));

const trimEmptyRows = (grid: Cell[][]): GameGrid => {
  let lastOccupiedRow = grid.length - 1;

  while (
    lastOccupiedRow >= 0 &&
    grid[lastOccupiedRow].every((cell) => !isOccupiedCell(cell))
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

const normalizeRandomValue = (value: number | undefined): number =>
  Number.isFinite(value)
    ? Math.min(Math.max(value ?? 0, 0), 1 - Number.EPSILON)
    : 0;

export const createSpawnRowFromRandomValues = (
  palette: readonly PlayableColor[],
  randomValues: ReadonlyArray<number>,
  forceItem = false,
): ReadonlyArray<Cell> => {
  if (palette.length === 0) {
    throw new Error("A color palette must contain at least one color.");
  }

  const row: Cell[] = Array.from({ length: COLUMN_COUNT }, (_, index) => ({
    color: palette[
      Math.floor(normalizeRandomValue(randomValues[index]) * palette.length)
    ],
  }));
  const itemRoll = randomValues[COLUMN_COUNT];

  if (
    !forceItem &&
    (itemRoll === undefined ||
      normalizeRandomValue(itemRoll) >= ITEM_SPAWN_CHANCE)
  ) {
    return row;
  }

  const itemColumn = Math.floor(
    normalizeRandomValue(randomValues[COLUMN_COUNT + 1]) * COLUMN_COUNT,
  ) as ColumnIndex;
  const item = ITEM_TYPES[
    Math.floor(
      normalizeRandomValue(randomValues[COLUMN_COUNT + 2]) * ITEM_TYPES.length,
    )
  ];

  row[itemColumn] = { color: "none", item };
  return row;
};

export const createSpawnRow = (
  palette: readonly PlayableColor[],
  random: RandomSource = Math.random,
  forceItem = false,
): ReadonlyArray<Cell> =>
  createSpawnRowFromRandomValues(
    palette,
    Array.from({ length: SPAWN_RANDOM_VALUE_COUNT }, () => random()),
    forceItem,
  );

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
  Math.min(Math.floor(score / LEVEL_SCORE_STEP) + 1, MAX_LEVEL);

export const getAutomaticRowInterval = (level: number): number | null =>
  level >= MAX_LEVEL ? MAX_LEVEL_ROW_INTERVAL_MS : null;

export const getPaletteForLevel = (
  level: number,
): readonly PlayableColor[] =>
  BLOCK_COLORS.slice(0, Math.min(level + 2, BLOCK_COLORS.length));

export const getScoreMultiplier = (
  combo: number,
  isSuperFever = false,
): 1 | 2 | 4 => {
  const normalizedCombo = Math.max(0, Math.trunc(combo));

  if (isSuperFever) {
    return 4;
  }

  if (normalizedCombo >= FEVER_COMBO_THRESHOLD) {
    return 2;
  }

  return 1;
};

export const getSpawnPalette = (
  level: number,
  isSuperFever = false,
): readonly PlayableColor[] =>
  isSuperFever
    ? BLOCK_COLORS.slice(0, 2)
    : getPaletteForLevel(level);

export const getComboMoveLimit = (level: number): number => level + 2;

export const getMatchScore = (
  removedCount: number,
  combo: number,
  isSuperFever = false,
): number => {
  if (removedCount <= 0) {
    return 0;
  }

  const scoringCombo = Math.min(
    Math.max(Math.trunc(combo), 1),
    MAX_SCORING_COMBO,
  );
  const comboBonus = COMBO_SCORE_BONUSES[scoringCombo - 1];

  return (
    (removedCount + comboBonus) *
    getScoreMultiplier(combo, isSuperFever)
  );
};

export const getItemScore = (
  removedCount: number,
  combo: number,
  isSuperFever = false,
): number =>
  Math.max(0, Math.trunc(removedCount)) *
  getScoreMultiplier(combo, isSuperFever);

export const findBottomBlockRow = (
  grid: GameGrid,
  column: ColumnIndex,
): number => {
  for (let row = grid.length - 1; row >= 0; row -= 1) {
    if (isOccupiedCell(grid[row]?.[column])) {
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

  return {
    grid: trimEmptyRows(nextGrid),
    moved: true,
    movedCell: { ...movingCell },
    sourceRow,
    destinationRow,
  };
};

const removeCellsByKeys = (
  grid: GameGrid,
  cellKeys: readonly string[],
): GameGrid => {
  const removals = new Set(cellKeys);
  const compactedColumns = Array.from(
    { length: COLUMN_COUNT },
    (_, column) =>
      grid
        .map((row, rowIndex) => ({ cell: row[column], rowIndex }))
        .filter(
          ({ cell, rowIndex }) =>
            isOccupiedCell(cell) && !removals.has(`${rowIndex}:${column}`),
        )
        .map(({ cell }) => ({ ...cell })),
  );

  const rowCount = Math.max(0, ...compactedColumns.map((column) => column.length));

  return Array.from({ length: rowCount }, (_, row) =>
    compactedColumns.map((column) => column[row] ?? { ...EMPTY_CELL }),
  );
};

const getNearestColorTarget = (
  grid: GameGrid,
  column: ColumnIndex,
): { row: number; color: PlayableColor } | null => {
  for (let row = grid.length - 1; row >= 0; row -= 1) {
    const color = grid[row]?.[column]?.color;

    if (color !== undefined && color !== "none") {
      return { row, color };
    }
  }

  return null;
};

export const activateItemBlock = (
  grid: GameGrid,
  sourceColumn: ColumnIndex,
  destinationColumn: ColumnIndex,
): ItemActivationResult => {
  const emptyResult = (
    reason: NonNullable<ItemActivationResult["reason"]>,
  ): ItemActivationResult => ({
    grid,
    activated: false,
    removedCount: 0,
    removedCells: [],
    reason,
  });

  if (sourceColumn === destinationColumn) {
    return emptyResult("same-column");
  }

  const sourceRow = findBottomBlockRow(grid, sourceColumn);
  if (sourceRow < 0) {
    return emptyResult("empty-source");
  }

  const sourceCell = grid[sourceRow]?.[sourceColumn];
  if (sourceCell?.item === undefined) {
    return emptyResult("not-item");
  }

  const anchorRow = findBottomBlockRow(grid, destinationColumn);
  if (anchorRow < 0) {
    return emptyResult("empty-target");
  }

  const removalKeys = new Set<string>([`${sourceRow}:${sourceColumn}`]);
  let targetColor: PlayableColor | undefined;

  if (sourceCell.item === "clear-lane") {
    for (let row = 0; row < grid.length; row += 1) {
      if (isOccupiedCell(grid[row]?.[destinationColumn])) {
        removalKeys.add(`${row}:${destinationColumn}`);
      }
    }
  } else if (sourceCell.item === "clear-color") {
    const target = getNearestColorTarget(grid, destinationColumn);
    if (target === null) {
      return emptyResult("missing-color-target");
    }

    targetColor = target.color;
    for (let row = 0; row < grid.length; row += 1) {
      for (let column = 0; column < COLUMN_COUNT; column += 1) {
        if (grid[row]?.[column]?.color === targetColor) {
          removalKeys.add(`${row}:${column}`);
        }
      }
    }
  } else {
    const firstRow = Math.max(0, anchorRow - 2);
    for (let row = firstRow; row <= anchorRow; row += 1) {
      for (let column = 0; column < COLUMN_COUNT; column += 1) {
        if (isOccupiedCell(grid[row]?.[column])) {
          removalKeys.add(`${row}:${column}`);
        }
      }
    }
  }

  const sourceKey = `${sourceRow}:${sourceColumn}`;
  const removedCells: ItemActivationCell[] = [...removalKeys]
    .filter((key) => key !== sourceKey)
    .flatMap((key) => {
      const [rowValue, columnValue] = key.split(":").map(Number);
      const column = columnValue as ColumnIndex;
      const cell = grid[rowValue]?.[column];

      return isOccupiedCell(cell)
        ? [{ key, row: rowValue, column, cell: { ...cell } }]
        : [];
    });

  return {
    grid: removeCellsByKeys(grid, [...removalKeys]),
    activated: true,
    item: sourceCell.item,
    removedCount: removedCells.length,
    removedCells,
    targetColor,
    anchorRow,
  };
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
): GameGrid => removeCellsByKeys(grid, matchedCells);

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
