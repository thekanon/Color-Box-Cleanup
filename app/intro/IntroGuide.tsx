"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

const steps = [
  {
    label: "목표",
    title: "컬러 박스를\n가볍게 정리하세요.",
    description:
      "피처폰 퍼즐의 손맛을 브라우저에 옮겼습니다. 블록을 골라 옆 레인으로 보내고, 같은 색을 모아 점수를 얻으세요.",
    visual: "overview",
  },
  {
    label: "이동",
    title: "맨 아래 블록만\n움직일 수 있어요.",
    description:
      "먼저 출발 레인을 누르고, 이어서 도착 레인을 누르세요. 맨 아래가 아이템이면 다른 레인을 고르는 순간 효과가 발동합니다.",
    visual: "move",
  },
  {
    label: "매치",
    title: "같은 색 세 개를\n세로로 맞추세요.",
    description:
      "같은 기호의 블록을 세 개 이상 모으세요. 레벨+2회 이동 안에 다시 정리하면 콤보가 이어지고, 5콤보부터 점수 2배, 10콤보 충전 시 5초 동안 점수 4배가 됩니다.",
    visual: "match",
  },
  {
    label: "조작",
    title: "터치도, 키보드도\n한 손이면 충분해요.",
    description:
      "화면에서는 세 레인을 직접 누르세요. 키보드는 왼쪽·아래·오른쪽 화살표로 레인을 고르고, 위 화살표로 새 행을 추가합니다.",
    visual: "controls",
  },
  {
    label: "시작",
    title: "10초 동안\n최대한 많이 정리하세요.",
    description:
      "첫 레인을 고르는 순간 10초 타이머가 시작됩니다. 랜덤 아이템이 포함될 수 있는 다음 행을 미리 확인하고, 매치하거나 새 행을 추가해 시간을 늘려보세요.",
    visual: "ready",
  },
] as const;

const GuideVisual = ({ visual }: { visual: (typeof steps)[number]["visual"] }) => {
  if (visual === "overview") {
    return (
      <div className="guide-image guide-image--wide">
        <Image
          src="/intro/step1-2.png"
          alt="세 개의 레인에 여러 색 블록이 쌓인 게임 보드"
          width={764}
          height={502}
          priority
          sizes="(max-width: 720px) 88vw, 540px"
        />
        <span>3 LANES / VERTICAL MATCH</span>
      </div>
    );
  }

  if (visual === "move") {
    return (
      <div className="guide-image guide-image--portrait">
        <Image
          src="/intro/step1-1.png"
          alt="한 레인에 세로로 쌓여 있는 파란색과 초록색 블록"
          width={244}
          height={338}
          sizes="244px"
        />
        <div>
          <span>01</span>
          <p>출발 레인 선택</p>
          <span>02</span>
          <p>도착 레인 선택</p>
        </div>
      </div>
    );
  }

  if (visual === "match") {
    return (
      <div className="guide-match" aria-label="같은 색 세 블록 매치 예시">
        <div>
          <i />
          <i />
          <i />
        </div>
        <span aria-hidden="true">→</span>
        <strong>+003</strong>
        <p>MATCH CLEAR</p>
      </div>
    );
  }

  if (visual === "controls") {
    return (
      <div className="guide-controls" aria-label="키보드 조작법">
        <div className="guide-controls__keys">
          <kbd>←</kbd>
          <kbd>↓</kbd>
          <kbd>→</kbd>
          <span>레인 선택 / 이동</span>
        </div>
        <div className="guide-controls__keys">
          <kbd>↑</kbd>
          <span>새 행 추가 · 1초 보너스</span>
        </div>
      </div>
    );
  }

  return (
    <div className="guide-ready" aria-label="게임 시작 준비">
      <span>READY</span>
      <strong>10</strong>
      <p>SECONDS ON THE CLOCK</p>
    </div>
  );
};

interface IntroGuideProps {
  readonly introHref?: string;
  readonly gameHref?: string;
}

const IntroGuide = ({
  introHref = "/intro",
  gameHref = "/game",
}: IntroGuideProps) => {
  const [currentStep, setCurrentStep] = useState(0);
  const step = steps[currentStep];
  const isLastStep = currentStep === steps.length - 1;

  const changeStep = (direction: -1 | 1) => {
    setCurrentStep((value) =>
      Math.min(steps.length - 1, Math.max(0, value + direction)),
    );

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  };

  return (
    <div className="intro-page">
      <a className="skip-link" href="#guide-content">
        가이드 내용으로 바로가기
      </a>

      <header className="intro-header">
        <Link
          className="brand-mark"
          href={introHref}
          aria-label="가이드 첫 화면"
          onClick={() => setCurrentStep(0)}
        >
          <span className="brand-mark__blocks" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span>
            COLOR BOX
            <small>CLEANUP</small>
          </span>
        </Link>
        <Link className="text-link" href={gameHref}>
          건너뛰고 시작
        </Link>
      </header>

      <main id="guide-content" className="guide-shell">
        <aside className="guide-rail" aria-label="가이드 진행 단계">
          <p>QUICK GUIDE</p>
          <strong aria-hidden="true">
            {String(currentStep + 1).padStart(2, "0")}
          </strong>
          <ol>
            {steps.map((item, index) => (
              <li
                key={item.label}
                className={index === currentStep ? "is-current" : undefined}
                aria-current={index === currentStep ? "step" : undefined}
              >
                <span>{String(index + 1).padStart(2, "0")}</span>
                {item.label}
              </li>
            ))}
          </ol>
          <div
            className="sponsor-slot sponsor-slot--intro"
            data-cb-embedded="banner-group"
            data-campaign-id="yqezhiipibzc"
          />
        </aside>

        <section className="guide-content" aria-live="polite">
          <div className="guide-copy">
            <p className="guide-copy__eyebrow">
              STEP {String(currentStep + 1).padStart(2, "0")} · {step.label}
            </p>
            <h1>
              {step.title.split("\n").map((line) => (
                <span key={line}>{line}</span>
              ))}
            </h1>
            <p className="guide-copy__description">{step.description}</p>
          </div>

          <GuideVisual visual={step.visual} />

          <footer className="guide-actions">
            <button
              type="button"
              className="guide-actions__back"
              onClick={() => changeStep(-1)}
              disabled={currentStep === 0}
            >
              이전
            </button>
            <span>
              {currentStep + 1} / {steps.length}
            </span>
            {isLastStep ? (
              <Link className="guide-actions__next" href={gameHref}>
                게임 시작 <span aria-hidden="true">↗</span>
              </Link>
            ) : (
              <button
                type="button"
                className="guide-actions__next"
                onClick={() => changeStep(1)}
              >
                다음 <span aria-hidden="true">→</span>
              </button>
            )}
          </footer>
        </section>
      </main>
    </div>
  );
};

export default IntroGuide;
