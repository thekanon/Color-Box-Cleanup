import type { Metadata } from "next";
import IntroGuide from "@/app/intro/IntroGuide";

export const metadata: Metadata = {
  title: "컬러 박스 게임 가이드",
  description: "Color Box Cleanup의 규칙과 조작법을 빠르게 익혀보세요.",
};

export default function ColorBoxPage() {
  return (
    <IntroGuide
      introHref="/color-box"
      gameHref="/color-box/game"
    />
  );
}
