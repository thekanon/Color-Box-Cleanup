import { describe, expect, it } from "vitest";
import { isNonPointerClick, isPrimaryPointerPress } from "./input";

describe("input helpers", () => {
  it("accepts only the primary pointer button", () => {
    expect(isPrimaryPointerPress({ isPrimary: true, button: 0 })).toBe(true);
    expect(isPrimaryPointerPress({ isPrimary: false, button: 0 })).toBe(false);
    expect(isPrimaryPointerPress({ isPrimary: true, button: 2 })).toBe(false);
  });

  it("keeps keyboard and assistive clicks separate from pointer clicks", () => {
    expect(isNonPointerClick({ detail: 0 })).toBe(true);
    expect(isNonPointerClick({ detail: 1 })).toBe(false);
  });
});
