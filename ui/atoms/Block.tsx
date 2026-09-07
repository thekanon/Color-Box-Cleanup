import type { CellColor, ItemType } from "@/lib/game";
import {
  ITEM_PRESENTATIONS,
  getBlockPresentation,
} from "@/lib/blockPresentation";

interface BlockProps {
  readonly color: CellColor;
  readonly item?: ItemType;
  readonly isSelected?: boolean;
  readonly isRemoving?: boolean;
  readonly isGhost?: boolean;
}

const Block = ({
  color,
  item,
  isSelected = false,
  isRemoving = false,
  isGhost = false,
}: BlockProps) => {
  const mark =
    item === undefined
      ? getBlockPresentation(color).mark
      : ITEM_PRESENTATIONS[item].mark;

  return (
    <span
      aria-hidden="true"
      data-color={item === undefined && color !== "none" ? color : undefined}
      data-item={item}
      data-mark={mark || undefined}
      className={`game-block game-block--${color}${
        item === undefined
          ? ""
          : ` game-block--item game-block--item-${item}`
      }${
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
