<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Color Box Cleanup 작업 하네스

### 작업 범위와 우선순위

- 현재 플레이 계약의 기준은 `README.md`다. 게임 규칙, 점수 예시, 조작, 접근성 약속을 바꾸면 같은 변경에서 구현·테스트·README를 함께 갱신한다.
- `ROADMAP.md`는 계획 문서다. 명시적으로 요청되지 않은 로드맵 항목을 선행 구현하지 않는다.
- 작은 수정도 세 레인, 맨 아래 블록 이동, 세 개 이상 세로 매치, 10초 Classic 모드라는 게임 정체성을 유지한다.
- 비밀값은 읽거나 출력하거나 저장소에 추가하지 않는다. `.env*`, `.vercel/`, 테스트 산출물, `.next/`는 로컬 상태다.

### 아키텍처 경계

- `lib/game.ts`는 게임 규칙의 단일 소스다. React·DOM·브라우저 저장소·시간 접근 없이, 입력을 변경하지 않는 순수 함수로 유지한다. 규칙 변경은 여기와 `lib/*.test.ts`에서 먼저 정의한다.
- `app/hooks/useGame.ts`의 reducer가 세션 상태, 타이머, 점수, 콤보, Fever, 일시정지와 게임 종료를 소유한다. UI에서 이 상태를 중복 계산하거나 직접 변경하지 않는다.
- `app/containers/GameContainer.tsx`는 상태와 입력을 연결하고, `ui/`는 표현에 집중한다. 새 UI는 action을 전달하고 계산된 상태를 렌더링한다.
- 기록 저장은 `lib/gameRecords.ts`와 `useGameRecords.ts`를 통해서만 다룬다. 손상되거나 오래된 로컬 저장 데이터와 저장 실패가 플레이를 막아서는 안 된다.
- 난수는 주입 가능한 `RandomSource`로 다룬다. 일반 플레이에는 비결정적 시작 보드를, 자동화에는 `?seed=20241024` 형식의 고정 시드를 사용한다.

### 보호할 게임·접근성 불변식

- 시작 직후 매치가 없는 일반 블록 두 개씩의 보드를 만들며, 첫 유효한 출발 레인 선택 전에는 타이머가 감소하지 않는다.
- 유효하지 않은 이동(빈 출발지, 같은 레인, 가득 찬 목적지)은 보드·점수·콤보 이동 횟수를 바꾸지 않는다.
- 블록은 색만으로 식별하지 않는다. 색, 기호, 패턴과 스크린 리더 설명을 함께 갱신한다.
- 포인터·터치·방향키 입력은 같은 게임 action으로 수렴해야 하며, 한 번의 실제 터치가 중복 이동을 만들면 안 된다.
- 모달·범례·일시정지는 키보드 포커스와 타이머/Fever 시간을 보존한다. `prefers-reduced-motion` 및 강제 색상 모드는 기능을 제거하지 않는다.

### 변경 절차와 검증

1. 규칙/상태 변경은 먼저 `lib/game.test.ts`, `lib/game.invariants.test.ts`, `app/hooks/useGame.test.ts` 중 해당 계약 테스트를 추가 또는 수정한다.
2. 입력·보드·HUD·접근성 변경은 `e2e/game.spec.ts`의 고정 시드 흐름을 갱신하고, 데스크톱과 영향받는 모바일 흐름을 실제 브라우저로 확인한다.
3. 변경 범위에 맞는 가장 좁은 검증을 먼저 실행한다.
   - 엔진: `npx vitest run lib/game.test.ts lib/game.invariants.test.ts`
   - reducer/타이머: `npx vitest run app/hooks/useGame.test.ts`
   - 저장·표현·입력: 해당 `lib/*.test.ts`
   - UI/입력: `npx playwright test e2e/game.spec.ts --project=desktop-chromium`; 터치 변경은 `--project=mobile-chromium`도 실행한다.
4. 릴리스 전에는 `npm run check`와 `npm run test:e2e`를 모두 통과시킨다. CI는 Chromium·Firefox·WebKit 및 모바일 Chromium을 모두 실행한다.
5. Playwright 설정은 `CI`에서 독립 프로덕션 서버를 시작하고, 로컬에서는 기존 개발 서버를 재사용한다. 로컬 셸에 `CI=true`가 남아 있고 포트 23000의 개발 서버를 재사용해야 하면 `env -u CI npm run test:e2e`를 사용한다. CI에서는 환경을 해제하지 않는다.

### 명령과 릴리스

- 패키지 관리자는 npm 10, 런타임은 Node.js 20.9 이상이다. 개발 서버는 `npm run dev`로 포트 23000에서 실행한다.
- Vercel에 연결된 프로젝트다. 애플리케이션 변경은 릴리스 검증이 통과하면 프로덕션 배포까지 완료한다. 문서·하네스·로컬 설정만 바꾼 작업은 배포하지 않는다.
- 배포 결과에는 대상 URL, 상태, 검증 명령 결과와 실패 시 롤백 판단 근거를 기록한다.
