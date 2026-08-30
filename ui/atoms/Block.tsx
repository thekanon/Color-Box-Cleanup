import type { CellColor } from "@/lib/game";

interface BlockProps {
  readonly color: CellColor;
  readonly isSelected?: boolean;
  readonly isRemoving?: boolean;
  readonly isGhost?: boolean;
}

const BLOCK_MARKS: Record<CellColor, string> = {
  none: "",
  red: "●",
  green: "+",
  blue: "=",
  yellow: "◆",
  purple: "×",
  cyan: "○",
  magenta: "*",
  orange: "▲",
  gray: "■",
  olive: "//",
  pink: "◇",
};

const Block = ({
  color,
  isSelected = false,
  isRemoving = false,
  isGhost = false,
}: BlockProps) => {
  const mark = BLOCK_MARKS[color];

  return (
    <span
      aria-hidden="true"
      data-mark={mark || undefined}
      className={`game-block game-block--${color}${
        isSelected ? " game-block--selected" : ""
      }${isRemoving ? " game-block--removing" : ""}${
        isGhost ? " game-block--ghost" : ""
      }`}
    >
      {mark && <span className="game-block__mark">{mark}</span>}
    </span>
  );
};

export default Block;
