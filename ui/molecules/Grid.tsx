import Block from "../atoms/Block";
import { getLaneAccessibility } from "@/lib/blockPresentation";
import { isNonPointerClick, isPrimaryPointerPress } from "@/lib/input";
import {
  MAX_ROWS,
  findBottomBlockRow,
  type ColumnIndex,
  type GameGrid,
  type PlayableColor,
} from "@/lib/game";

interface GridImpactCell {
  readonly key: string;
  readonly color: PlayableColor;
  readonly wave: number;
}

interface GridImpact {
  readonly id: number;
  readonly cells: readonly GridImpactCell[];
}

interface GridProps {
  readonly grid: GameGrid;
  readonly selectedColumn: ColumnIndex | null;
  readonly impact?: GridImpact | null;
  readonly onColumnSelect: (column: ColumnIndex) => void;
  readonly disabled?: boolean;
}

const lanes = [
  { column: 0, label: "왼쪽", shortcut: "←" },
  { column: 1, label: "가운데", shortcut: "↓" },
  { column: 2, label: "오른쪽", shortcut: "→" },
] as const;

const Grid = ({
  grid,
  selectedColumn,
  impact = null,
  onColumnSelect,
  disabled = false,
}: GridProps) => {
  const impactCells = new Map<string, GridImpactCell[]>();
  const selectedRow =
    selectedColumn === null
      ? -1
      : findBottomBlockRow(grid, selectedColumn);
  const selectedItem =
    selectedColumn === null || selectedRow < 0
      ? undefined
      : grid[selectedRow]?.[selectedColumn]?.item;

  for (const cell of impact?.cells ?? []) {
    const cellsAtPosition = impactCells.get(cell.key) ?? [];
    cellsAtPosition.push(cell);
    impactCells.set(cell.key, cellsAtPosition);
  }

  return (
    <div className="game-board" role="group" aria-label="컬러 블록 보드">
      {lanes.map(({ column, label, shortcut }) => {
        const selectedRow = findBottomBlockRow(grid, column);
        const isSelected = selectedColumn === column;
        const laneSummaryId = `game-lane-${column}-summary`;
        const { blockCount, bottomBlockName, sequenceDescription } =
          getLaneAccessibility(grid, column);
        const isItemTarget =
          selectedItem !== undefined &&
          selectedColumn !== column &&
          blockCount > 0;
        const itemTargetDescription = isItemTarget
          ? selectedItem === "clear-lane"
            ? ", 레인 전체 제거 아이템 대상"
            : selectedItem === "clear-color"
              ? ", 가장 가까운 일반 블록 색상 제거 아이템 대상"
              : ", 충돌 지점 기준 3행 제거 아이템 대상"
          : "";
        const accessibleName = `${label} 레인, ${
          blockCount === 0
            ? "블록 없음"
            : `블록 ${blockCount}개, 맨 아래 ${bottomBlockName}`
        }${isSelected ? ", 선택됨" : ""}${itemTargetDescription}`;

        return (
          <button
            key={column}
            type="button"
            className={`game-lane${isSelected ? " game-lane--selected" : ""}${
              isItemTarget ? " game-lane--item-target" : ""
            }`}
            onPointerDown={(event) => {
              if (isPrimaryPointerPress(event)) {
                onColumnSelect(column);
              }
            }}
            onClick={(event) => {
              if (isNonPointerClick(event)) {
                onColumnSelect(column);
              }
            }}
            disabled={disabled}
            aria-pressed={isSelected}
            aria-label={accessibleName}
            aria-describedby={laneSummaryId}
          >
            <span className="game-lane__label">
              <span>{label}</span>
              <kbd>{shortcut}</kbd>
            </span>
            <span className="game-lane__cells">
              {Array.from({ length: MAX_ROWS }, (_, rowIndex) => {
                const cellKey = `${rowIndex}:${column}`;
                const ghosts = impactCells.get(cellKey) ?? [];

                return (
                  <span className="game-cell" key={`${column}-${rowIndex}`}>
                    <Block
                      color={grid[rowIndex]?.[column]?.color ?? "none"}
                      item={grid[rowIndex]?.[column]?.item}
                      isSelected={isSelected && selectedRow === rowIndex}
                    />
                    {ghosts.map((ghost) => (
                      <Block
                        key={`${impact?.id}-${ghost.wave}-${ghost.key}`}
                        color={ghost.color}
                        isRemoving
                        isGhost
                      />
                    ))}
                  </span>
                );
              })}
            </span>
            <span id={laneSummaryId} className="sr-only">
              {label} 레인 {sequenceDescription}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export default Grid;
