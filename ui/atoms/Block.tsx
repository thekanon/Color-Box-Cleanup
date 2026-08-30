import type { CellColor } from "@/lib/game";

interface BlockProps {
  readonly color: CellColor;
  readonly isSelected?: boolean;
  readonly isRemoving?: boolean;
  readonly isGhost?: boolean;
}

const Block = ({
  color,
  isSelected = false,
  isRemoving = false,
  isGhost = false,
}: BlockProps) => (
  <span
    aria-hidden="true"
    className={`game-block game-block--${color}${
      isSelected ? " game-block--selected" : ""
    }${isRemoving ? " game-block--removing" : ""}${
      isGhost ? " game-block--ghost" : ""
    }`}
  />
);

export default Block;
