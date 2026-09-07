import type { Metadata } from "next";
import Game from "@/app/containers/GameContainer";

export const metadata: Metadata = {
  title: "컬러 박스 게임",
  description: "세로로 같은 색 블록 세 개를 맞춰 정리하는 컬러 퍼즐 게임",
};

export default function ColorBoxGamePage() {
  return <Game introHref="/color-box" />;
}
