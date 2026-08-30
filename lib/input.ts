import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";

type PointerPress = Pick<
  ReactPointerEvent<HTMLElement>,
  "button" | "isPrimary"
>;

type ClickPress = Pick<ReactMouseEvent<HTMLElement>, "detail">;

export const isPrimaryPointerPress = (event: PointerPress): boolean =>
  event.isPrimary && event.button === 0;

export const isNonPointerClick = (event: ClickPress): boolean =>
  event.detail === 0;
