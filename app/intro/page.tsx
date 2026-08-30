import type { Metadata } from "next";
import IntroGuide from "./IntroGuide";

export const metadata: Metadata = {
  title: "게임 가이드",
  description: "Color Box Cleanup의 규칙과 조작법을 빠르게 익혀보세요.",
};

export default function IntroPage() {
  return <IntroGuide />;
}
