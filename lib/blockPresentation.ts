import type {
  Cell,
  CellColor,
  ColumnIndex,
  GameGrid,
  ItemType,
  PlayableColor,
} from "@/lib/game";
import { isOccupiedCell } from "@/lib/game";

export interface BlockPresentation {
  readonly colorName: string;
  readonly mark: string;
  readonly markName: string;
}

export const BLOCK_PRESENTATIONS = {
  none: { colorName: "빈 칸", mark: "", markName: "기호 없음" },
  red: { colorName: "빨강", mark: "●", markName: "채운 원" },
  green: { colorName: "초록", mark: "+", markName: "더하기" },
  blue: { colorName: "파랑", mark: "=", markName: "등호" },
  yellow: { colorName: "노랑", mark: "◆", markName: "채운 마름모" },
  purple: { colorName: "보라", mark: "×", markName: "곱하기" },
  cyan: { colorName: "청록", mark: "○", markName: "빈 원" },
  magenta: { colorName: "자홍", mark: "*", markName: "별표" },
  orange: { colorName: "주황", mark: "▲", markName: "채운 삼각형" },
  gray: { colorName: "회색", mark: "■", markName: "채운 사각형" },
} as const satisfies Record<CellColor, BlockPresentation>;

export const getBlockPresentation = (
  color: CellColor,
): BlockPresentation => BLOCK_PRESENTATIONS[color];

export const getBlockAccessibleName = (
  color: PlayableColor,
): string => {
  const { colorName, markName } = getBlockPresentation(color);

  return `${colorName}, ${markName} 기호`;
};

export interface ItemPresentation {
  readonly name: string;
  readonly shortLabel: string;
  readonly mark: string;
  readonly description: string;
}

export const ITEM_PRESENTATIONS = {
  "clear-lane": {
    name: "레인 제거 아이템",
    shortLabel: "LANE",
    mark: "↕",
    description: "목적지 레인의 모든 블록을 제거합니다.",
  },
  "clear-color": {
    name: "색상 제거 아이템",
    shortLabel: "COLOR",
    mark: "◎",
    description: "목적지에서 가장 가까운 일반 블록과 같은 색을 모두 제거합니다.",
  },
  "clear-rows": {
    name: "3행 제거 아이템",
    shortLabel: "3 ROW",
    mark: "≡",
    description: "목적지 충돌 행부터 위쪽으로 최대 3행을 제거합니다.",
  },
} as const satisfies Record<ItemType, ItemPresentation>;

export const getCellAccessibleName = (cell: Cell): string =>
  cell.item === undefined
    ? cell.color === "none"
      ? "빈 칸"
      : getBlockAccessibleName(cell.color)
    : ITEM_PRESENTATIONS[cell.item].name;

export interface LaneAccessibility {
  readonly blockCount: number;
  readonly bottomBlockName: string | null;
  readonly sequenceDescription: string;
}

export const getLaneAccessibility = (
  grid: GameGrid,
  column: ColumnIndex,
): LaneAccessibility => {
  const cellsBottomToTop = [...grid]
    .reverse()
    .map((row) => row[column])
    .filter((cell): cell is Cell => isOccupiedCell(cell));

  if (cellsBottomToTop.length === 0) {
    return {
      blockCount: 0,
      bottomBlockName: null,
      sequenceDescription: "블록이 없습니다.",
    };
  }

  return {
    blockCount: cellsBottomToTop.length,
    bottomBlockName: getCellAccessibleName(cellsBottomToTop[0]),
    sequenceDescription: `아래에서 위 순서: ${cellsBottomToTop
      .map(getCellAccessibleName)
      .join(", ")}.`,
  };
};
