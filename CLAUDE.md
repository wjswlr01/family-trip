@AGENTS.md

# 프로젝트 안전 규칙 (에이전트 필독)

## 🚫 절대 금지 — `.env.local` 은 어떤 이유로도 만지지 않는다

- `.env.local` 은 사용자만 소유·편집한다. 이 파일은 `.gitignore` 에 있어
  삭제되면 **복구 불가**하다.
- 다음 명령을 이 파일에 사용하지 않는다:
  - `rm .env.local`
  - `cat > .env.local <<EOF ...` / `echo ... > .env.local` (덮어쓰기)
  - `mv`, `cp`, `sed -i`, `>>` (append 포함), 어떤 편집기 실행도 금지
- 이 파일을 초기화·이동·백업 목적으로도 만지지 않는다. 필요하면 사용자에게
  요청한다.

### 대신 이렇게 한다 — 빌드 테스트에 env 값이 필요할 때

**옵션 A (권장): 인라인 env 로 명령을 실행.** `.env.local` 을 만지지 않고
Next 에게 값을 전달한다.
```bash
NEXT_PUBLIC_SUPABASE_URL=https://placeholder.supabase.co \
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJplaceholder \
SUPABASE_SERVICE_ROLE_KEY=eyJplaceholder \
INVITE_CODE=placeholder \
npm run build
```

**옵션 B: `.env.test` 같은 별도 파일 사용.** Next 는 `NODE_ENV=test` 일 때
`.env.test.local` 을 우선 로드한다. 임시 파일명은 반드시 `.env.local` 이
아닌 다른 이름이어야 한다.

**옵션 C: env 없이 검증 가능한 명령만 실행.** `npx tsc --noEmit`, `npm run lint`
는 env 없이도 돌아간다. 전체 `npm run build` 가 꼭 필요하지 않으면 여기서
멈추고 사용자에게 실제 빌드는 요청한다.

## 🚫 파괴적 명령 일반 금칙

다음은 사용자의 명시적 승인 없이는 절대 실행하지 않는다:

- `git clean` (특히 `-x`, `-fdx`, `-fdX`) — untracked/gitignored 파일을 지운다.
  `.env.local`, `node_modules`, 로컬 로그를 통째로 날린다.
- `git reset --hard`, `git checkout -- <path>`, `git restore --staged --worktree`
  같은 워크트리 파괴 명령.
- `rm -rf` 를 프로젝트 루트나 사용자 홈에 대해. (`rm -rf .next` 처럼
  빌드 산출물 폴더로 한정된 경우는 허용, 그러나 실행 전 폴더명을 명시.)
- `git push --force`, `git push --force-with-lease` — 원격 히스토리 재작성.
- 파일 삭제·이동·덮어쓰기가 필요한 정리 작업. 정리가 필요하면 **삭제 대상을
  목록으로 나열하고 사용자에게 먼저 확인받는다.**

## ✅ 인증 로직 무손상 규칙 (design-system 브랜치 등에서)

`design-system` 처럼 UI/디자인 성격의 브랜치에서는 다음 파일을 **읽기 전용** 으로
취급한다:
- `src/app/api/signup/route.ts`
- `src/proxy.ts`
- `src/lib/supabase/*.ts` (client / server / admin / middleware)
- `src/lib/env.ts`, `src/lib/palette.ts`, `src/lib/rate-limit.ts`
- `supabase/migrations/*.sql`

변경이 필요하다고 판단되면 브랜치를 나누고 사용자에게 먼저 알린다.

## 🚫 브라우저 기본 다이얼로그 금지 — `confirm` / `alert` / `prompt`

`window.confirm`, `window.alert`, `window.prompt` 를 **쓰지 않는다.**

이유: iOS 사파리는 이 다이얼로그들을 무시하거나 막는 경우가 있다. 그러면 확인
단계에서 흐름이 그대로 멈춰 **삭제가 아예 되지 않는다.** 데스크톱에서는 정상
동작하므로 개발 중에는 눈치채지 못한다 (실제로 이 버그를 겪었다).

대신:
- **확인이 필요한 동작** — `@/components/ui` 의 `ConfirmSheet` + `useConfirmSheet`.
  `if (!(await ask({ title, description }))) return;` 형태로 `confirm` 자리에 그대로
  들어간다. 되돌릴 수 없는 동작이므로 확인 버튼은 danger 색이다.
  편집 시트를 열어 둔 채 확인을 받을 때는 `<ConfirmSheet {...confirmProps} stacked />`.
- **알림만 필요한 동작** — 화면 안에 `bg-danger-subtle` / `text-danger-strong`
  메시지 카드로 띄운다 (기존 `errorMsg` 패턴). 새 다이얼로그를 만들지 않는다.

---

관련 문서:
- `docs/SPEC.md` — 정본 스펙
- `docs/DESIGN_TOKENS.md` — 시안에서 뽑은 토큰·컴포넌트 목록
- `README.md` — 셋업 · 환경변수 복구 방법
