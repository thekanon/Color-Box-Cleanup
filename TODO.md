# TODO / Color Box Cleanup

> 칸반 원본: 이 파일의 open task를 읽어 `/home/leedo/project/side/project-kanban`에 표시한다.
> 분석 기준일: 2026-09-07
> 상태 신호: ROADMAP: In progress

이 파일은 이 프로젝트의 현재 남은 작업을 기록한다. 기존 설계서·로드맵·세부 TODO는 보존하며, 작업이 끝나면 해당 항목을 `[x]`로 바꾸고 근거를 남긴다.

## Open queue

- [x] [P1] [VERIFY] BAL-03 레벨·콤보 곡선을 100회 시뮬레이션으로 결정 <!-- id=color-bal03; size=M; confidence=direct; tags=balance,P2; source=Color-Box-Cleanup/ROADMAP.md §4 BAL-03 -->
  > 완료 조건: 100회 자동 시뮬레이션으로 레벨 분포를 확인하고 10초 Classic의 레벨·콤보 곡선을 확정한다.
  > 검증: `npx vitest run lib/balanceSimulation.test.ts` (고정 시드 20260907..20261006, 실제 아이템 생성, 초당 6입력 greedy bot, 행 추가 확률 0.5)
  > 결과: 현행 `60점/레벨`, `레벨+2회 이동 제한`을 유지한다. 레벨 분포는 1/2/3/4/5/6/7 = 13/40/35/11/1/0/0회, 평균 점수 113.56점(중앙 113점, 최대 247점), 평균 최대 콤보 3.93(중앙 4, 최대 9), 100회 모두 시간 종료였다. 레벨 6·7이 관측되지 않아 점수 간격 확대나 이동 제한 축소는 후반 접근성을 악화할 수 있으므로 현재 곡선을 변경하지 않는다.
  > 완료일: 2026-09-07

- [ ] [P1] [BLOCKED] TECH-02 WebKit CI gate를 통과시키고 배포 전 브라우저 증거 남기기 <!-- id=color-tech02; size=M; confidence=direct; tags=ci,e2e,gate; source=Color-Box-Cleanup/ROADMAP.md 구현 현황 / TECH-02 -->
  > 차단: 로컬 WebKit 실행에 필요한 `libgtk-4-1`, `libicu74`, GStreamer 등 호스트 라이브러리가 없고 `npx playwright install --with-deps webkit`는 sudo 비밀번호가 없어 실행할 수 없다. 원격 GitHub Actions의 실제 CI 결과도 이 환경에서는 확인할 수 없다.
  > 확인: `.github/workflows/ci.yml`에 Chromium·Firefox·WebKit 설치(`--with-deps`), 전체 E2E, 실패 시 `playwright-report/`·`test-results/` 업로드가 존재한다. WebKit 20개는 모두 browser launch 단계에서 동일 의존성 오류로 실패했고, 비-WebKit 핵심 흐름은 desktop Chromium/Firefox와 mobile Chromium 단일 worker 재실행에서 통과했다. 결과 화면의 최신 저장 포맷 회귀(`Best` placeholder)는 `—`로 수정하고 3개 브라우저에서 통과시켰다.
  > 재개 조건: WebKit 호스트 의존성 설치 권한을 제공하거나 `--with-deps`가 가능한 CI 실행 결과를 확인한 뒤 `env -u CI npx playwright test e2e/game.spec.ts --project=desktop-webkit`를 성공시킨다.

- [x] [P2] [VERIFY] FB-01 효과음·진동 설정과 로컬 저장 <!-- id=color-feedback; size=M; confidence=direct; tags=feedback,a11y; source=Color-Box-Cleanup/ROADMAP.md §5 FB-01 -->
  > 완료 조건: 선택·이동·매치·연쇄·콤보 종료를 서로 다른 효과음·진동 패턴으로 연결하고, 두 설정을 독립적으로 저장·복원한다.
  > 구현: `useGameFeedback`의 Web Audio 피드백과 지원 기기 진동, `feedbackSettings`의 버전 저장 형식, 게임 하단 접근 가능한 ON/OFF 제어를 추가했다. `prefers-reduced-motion`에서는 진동 기본값을 끄고 브라우저 미지원 시 진동 제어를 비활성화한다.
  > 검증: `npx vitest run lib/feedbackSettings.test.ts`, `env -u CI npx playwright test e2e/game.spec.ts -g "game HUD|sound and vibration" --project=desktop-chromium --project=mobile-chromium --project=desktop-firefox --workers=1`, `npm run check`
  > 결과: 저장·손상·미지원 환경 단위 테스트 4개, 피드백 설정 및 320px 레이아웃 E2E 6개, lint·typecheck·전체 단위 테스트 73개·Next build 통과.
  > 완료일: 2026-09-07

- [ ] [P3] [BLOCKED] MOD-01 Practice·Daily·Survival 모드 설계 <!-- id=color-modes; size=L; confidence=direct; tags=retention,mode; source=Color-Box-Cleanup/ROADMAP.md §6 MOD-01 -->
  > 차단: Practice·Daily·Survival의 설계 초안은 `ROADMAP.md` §6에 기록했지만 Daily의 기준 시간대가 `color-decisions` 정책 승인을 기다리고, Survival의 단계별 타이머·새 행 압박 수치는 장시간 세션 밸런스 검증 없이는 확정할 수 없다.
  > 확인: Classic 밸런스 100회 시뮬레이션, 기록 저장, 피드백 설정은 먼저 검증했으며 모드별 기록 분리·Practice 힌트 비변경·Daily 고정 시드·Survival 단계화 원칙을 문서화했다. 모드 구현 코드는 추가하지 않았다.
  > 재개 조건: Daily IANA 시간대와 Survival 단계별 수치·종료 조건을 제품 소유자가 승인하고, 각 모드의 별도 기록·고정 시드 E2E 계약을 정한다.

- [ ] [P2] [BLOCKED] 최고 기록 초기화·Daily timezone·익명 지표 기본값 결정 <!-- id=color-decisions; size=S; confidence=direct; tags=decision,privacy; source=Color-Box-Cleanup/ROADMAP.md §11 남은 결정 -->
  > 차단: 최고 기록 초기화 UI 제공 여부와 Daily 기준 시간대, 익명 플레이 지표 수집 여부·개인정보 처리 방침은 구현자가 안전하게 임의 결정할 수 없는 제품·정책 선택이다. FB-01에서 효과음 기본값은 `soundEnabled=true`, 진동은 지원·모션 설정 기반으로 확정했지만 나머지 정책은 별도 승인되지 않았다.
  > 필요한 결정: 기록 초기화의 노출 위치·확인 절차, Daily의 IANA 시간대, 익명 지표의 수집 항목·보관 기간·옵트아웃 및 개인정보 고지.
  > 확인: `ROADMAP.md` §11의 남은 결정과 현재 저장소의 로컬 전용 기록 구현을 확인했으며, 서버 계정·분석 SDK·원격 지표 코드는 추가하지 않았다.
  > 재개 조건: 제품 소유자가 위 정책을 승인하고 README·개인정보 안내에 반영할 범위를 정한 뒤 기록·Daily·분석 구현을 시작한다.

## Maintenance notes

- `DOC` 항목은 원본 문서에 직접 남아 있는 작업이다.
- `INFERRED` 항목은 현재 운영·검증 신호에서 도출한 다음 단계이며, 실행 전에 담당자가 범위를 확정한다.
- 비밀값·토큰·쿠키·원본 입력은 이 파일에 기록하지 않는다.
