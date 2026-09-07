import { describe, expect, it } from "vitest";
import {
  BLOCK_PRESENTATIONS,
  ITEM_PRESENTATIONS,
  getBlockAccessibleName,
  getCellAccessibleName,
  getLaneAccessibility,
} from "./blockPresentation";
import { BLOCK_COLORS, type GameGrid } from "./game";

describe("block presentation", () => {
  it("gives every playable color a unique visible mark", () => {
    const marks = BLOCK_COLORS.map(
      (color) => BLOCK_PRESENTATIONS[color].mark,
    );

    expect(marks.every(Boolean)).toBe(true);
    expect(new Set(marks).size).toBe(BLOCK_COLORS.length);
  });

  it("provides a stable spoken name instead of relying on the symbol", () => {
    expect(getBlockAccessibleName("gray")).toBe(
      "회색, 채운 사각형 기호",
    );
  });

  it("gives every item a distinct symbol and spoken purpose", () => {
    expect(
      Object.values(ITEM_PRESENTATIONS).map((item) => item.mark),
    ).toEqual(["↕", "◎", "≡"]);
    expect(
      getCellAccessibleName({ color: "none", item: "clear-color" }),
    ).toBe("색상 제거 아이템");
  });
});

describe("lane accessibility", () => {
  it("describes occupied blocks from bottom to top and skips empty cells", () => {
    const grid: GameGrid = [
      [{ color: "red" }, { color: "none" }, { color: "none" }],
      [{ color: "none" }, { color: "none" }, { color: "none" }],
      [{ color: "blue" }, { color: "none" }, { color: "none" }],
      [{ color: "green" }, { color: "none" }, { color: "none" }],
    ];

    expect(getLaneAccessibility(grid, 0)).toEqual({
      blockCount: 3,
      bottomBlockName: "초록, 더하기 기호",
      sequenceDescription:
        "아래에서 위 순서: 초록, 더하기 기호, 파랑, 등호 기호, 빨강, 채운 원 기호.",
    });
  });

  it("describes an empty lane without inventing a bottom block", () => {
    const grid: GameGrid = [
      [{ color: "red" }, { color: "none" }, { color: "blue" }],
    ];

    expect(getLaneAccessibility(grid, 1)).toEqual({
      blockCount: 0,
      bottomBlockName: null,
      sequenceDescription: "블록이 없습니다.",
    });
  });

  it("counts and names an item as an occupied lane block", () => {
    const grid: GameGrid = [
      [{ color: "red" }, { color: "none" }, { color: "blue" }],
      [
        { color: "none", item: "clear-rows" },
        { color: "none" },
        { color: "none" },
      ],
    ];

    expect(getLaneAccessibility(grid, 0)).toEqual({
      blockCount: 2,
      bottomBlockName: "3행 제거 아이템",
      sequenceDescription:
        "아래에서 위 순서: 3행 제거 아이템, 빨강, 채운 원 기호.",
    });
  });
});
