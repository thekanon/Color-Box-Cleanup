import Link from "next/link";

export default function NotFound() {
  return (
    <main className="not-found-page">
      <p>404 / EMPTY LANE</p>
      <h1>이곳에는 블록이 없어요.</h1>
      <span>주소를 다시 확인하거나 게임으로 돌아가세요.</span>
      <Link href="/intro">가이드로 돌아가기 ↗</Link>
    </main>
  );
}
