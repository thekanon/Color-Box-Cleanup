# Color Box Cleanup

같은 색 블록을 세로로 세 개 이상 맞춰 정리하는 짧고 빠른 컬러 퍼즐 게임입니다. 피처폰 게임 `액션 퍼즐 패밀리`의 미니게임 `이모의 정리정돈`에서 아이디어를 얻어 웹으로 다시 만들었습니다.

**플레이:** [color-box-cleanup.vercel.app](https://color-box-cleanup.vercel.app)

## 게임 방법

1. 옮길 블록이 있는 레인을 선택합니다.
2. 블록을 보낼 다른 레인을 선택합니다.
3. 같은 색 블록을 세로로 세 개 이상 모으면 블록이 사라지고 점수를 얻습니다.
4. 시간이 끝나거나 보드가 가득 차기 전에 최대한 높은 점수를 만듭니다.

같은 레인을 다시 선택하면 선택이 취소됩니다. 새 행을 추가하면 1초, 매치를 완성하면 연쇄 단계마다 2초가 늘어납니다.

### 조작

| 동작 | 터치·마우스 | 키보드 |
| --- | --- | --- |
| 왼쪽 레인 | 왼쪽 레인 선택 | `←` |
| 가운데 레인 | 가운데 레인 선택 | `↓` |
| 오른쪽 레인 | 오른쪽 레인 선택 | `→` |
| 새 행 추가 | 하단 버튼 | `↑` |

## 기술 스택

- Next.js 16 App Router와 Turbopack
- React 19.2
- TypeScript 5.9
- Tailwind CSS 4
- Vitest 4, Playwright 1.62
- Vercel

Node.js 20.9 이상과 npm을 사용합니다.

```bash
npm install
npm run dev
```

개발 서버는 `http://localhost:23000`에서 실행됩니다.

## 명령어

| 명령어 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 실행 |
| `npm run lint` | ESLint 검사 |
| `npm run typecheck` | TypeScript 검사 |
| `npm run test` | 게임 엔진·상태 로직 단위 테스트 |
| `npm run test:e2e` | 데스크톱·모바일 Chromium 사용자 흐름 테스트 |
| `npm run build` | 프로덕션 빌드 |
| `npm run check` | 린트, 타입, 단위 테스트, 빌드를 순서대로 실행 |

Playwright를 처음 실행할 때는 브라우저를 한 번 설치해야 합니다.

```bash
npx playwright install chromium
npm run test:e2e
```

## 구조

```text
app/
  containers/GameContainer.tsx  게임 화면과 입력 처리
  hooks/useGame.ts              reducer 기반 게임 상태와 타이머
  intro/                        온보딩 가이드
lib/
  game.ts                       프레임워크에 독립적인 게임 엔진
ui/                             블록과 보드 표현 컴포넌트
e2e/                            Playwright 사용자 흐름 테스트
```

게임 규칙은 [`lib/game.ts`](./lib/game.ts)의 순수 함수로 분리되어 있습니다. React 화면과 무관하게 이동, 세로 매치, 연쇄, 레벨 계산을 테스트할 수 있습니다.

## 참고

- [게임 아이디어 영상](https://youtu.be/DHVqpf5JU48?si=KqExQaULcOG9nm7n&t=905)
- [초기 플레이 영상](https://youtube.com/shorts/3BUB_GRCcuc)
