// 환경 변수 검증 모듈.
//
// - "필수" 변수는 서버 부팅 시 (또는 이 모듈이 처음 로드될 때) 한꺼번에
//   검사하고, 누락된 것이 있으면 어떤 변수가 없는지 한 번에 나열해서 던진다.
//   Supabase 라이브러리의 불친절한 "Your project's URL and Key are required"
//   런타임 에러를 방지한다.
//
// - "선택" (Google Maps/Routes/Translate/Vision) 은 앱 시작에는 필요하지
//   않으므로 사용 시점에서 require* 함수로 확인한다.
//
// - 서버 전용 변수는 브라우저에서 접근되면 명시적으로 에러를 던진다.
//   (Next 는 NEXT_PUBLIC_ 접두어가 없는 변수를 클라이언트 번들에 넣지
//    않으므로 실제로는 undefined 이지만, 개발 중 실수 방지용으로 가드.)
//
// ⚠️ Next.js 규칙 (중요) — 브라우저에서 읽히는 NEXT_PUBLIC_ 변수는
//    **반드시 `process.env.NEXT_PUBLIC_XXX` 리터럴 형태로 접근**한다.
//    `process.env[name]` 같은 동적 접근은 Next 의 빌드 시 정적 치환 대상이
//    아니라서 클라이언트 번들에서 undefined 로 뜬다. 이 파일의 require*
//    함수들이 예전에 헬퍼로 묶여 있었지만 그 버그 때문에 리터럴 접근으로
//    풀어놓았다. 헬퍼로 다시 묶지 말 것.

const isServer = typeof window === 'undefined';

function assertServer(name: string): void {
  if (!isServer) {
    throw new Error(
      `[env] '${name}' 는 서버 전용입니다. 클라이언트 코드에서 읽으면 안 됩니다.`,
    );
  }
}

// -------- 필수 변수 (부팅 시 검증) --------

type RequiredVar = {
  name: string;
  value: string | undefined;
  serverOnly: boolean;
};

const REQUIRED_ALWAYS: RequiredVar[] = [
  {
    name: 'NEXT_PUBLIC_SUPABASE_URL',
    value: process.env.NEXT_PUBLIC_SUPABASE_URL,
    serverOnly: false,
  },
  {
    name: 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    value: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    serverOnly: false,
  },
];

const REQUIRED_SERVER_ONLY: RequiredVar[] = [
  {
    name: 'SUPABASE_SERVICE_ROLE_KEY',
    value: process.env.SUPABASE_SERVICE_ROLE_KEY,
    serverOnly: true,
  },
  {
    name: 'INVITE_CODE',
    value: process.env.INVITE_CODE,
    serverOnly: true,
  },
];

function validateRequired(): void {
  const toCheck = isServer
    ? [...REQUIRED_ALWAYS, ...REQUIRED_SERVER_ONLY]
    : REQUIRED_ALWAYS;

  const missing = toCheck
    .filter((v) => !v.value || v.value.trim() === '')
    .map((v) => v.name);

  if (missing.length > 0) {
    const list = missing.map((n) => `  - ${n}`).join('\n');
    const where = isServer ? '서버' : '클라이언트';
    throw new Error(
      `[env] 다음 환경 변수가 비어 있습니다 (${where}):\n${list}\n\n` +
        `해결: 프로젝트 루트에 .env.local 을 만들고 값을 채우세요.\n` +
        `자세한 절차는 README 의 "환경변수 복구" 섹션 참고.`,
    );
  }
}

validateRequired();

// 검증을 통과한 값을 non-null 로 노출.
// 서버 전용 값은 getter 로 감싸 브라우저 접근을 차단.
export const clientEnv = {
  SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string,
};

export const serverEnv = {
  get SUPABASE_SERVICE_ROLE_KEY(): string {
    assertServer('SUPABASE_SERVICE_ROLE_KEY');
    return process.env.SUPABASE_SERVICE_ROLE_KEY as string;
  },
  get INVITE_CODE(): string {
    assertServer('INVITE_CODE');
    return process.env.INVITE_CODE as string;
  },
};

// -------- 선택 변수 (사용 시점 검증) --------
//
// 반드시 리터럴 접근. 헬퍼로 묶어 `process.env[name]` 같은 동적 접근으로
// 만들지 말 것 — Next 가 클라이언트 번들에서 값을 못 찾는다.

/**
 * 브라우저에서 Google Places/Maps JS 호출 시 사용.
 * (사진 프록시 서버 라우트에서도 동일 키를 서버 쪽에서 사용한다.)
 */
export function requireGoogleMapsKey(): string {
  const v = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!v || v.trim() === '') {
    throw new Error(
      `[env] 'NEXT_PUBLIC_GOOGLE_MAPS_API_KEY' 가 설정되지 않았습니다. .env.local 에 값을 추가하세요.`,
    );
  }
  return v;
}

/** 서버 라우트에서 Routes API 호출 시 (Phase 4). */
export function requireGoogleRoutesKey(): string {
  assertServer('GOOGLE_ROUTES_API_KEY');
  const v = process.env.GOOGLE_ROUTES_API_KEY;
  if (!v || v.trim() === '') {
    throw new Error(
      `[env] 'GOOGLE_ROUTES_API_KEY' 가 설정되지 않았습니다. .env.local 에 값을 추가하세요.`,
    );
  }
  return v;
}

/** 서버 라우트에서 Translation API 호출 시 (Phase 7). */
export function requireGoogleTranslateKey(): string {
  assertServer('GOOGLE_TRANSLATE_API_KEY');
  const v = process.env.GOOGLE_TRANSLATE_API_KEY;
  if (!v || v.trim() === '') {
    throw new Error(
      `[env] 'GOOGLE_TRANSLATE_API_KEY' 가 설정되지 않았습니다. .env.local 에 값을 추가하세요.`,
    );
  }
  return v;
}

/** 서버 라우트에서 Vision API 호출 시 (Phase 7). */
export function requireGoogleVisionKey(): string {
  assertServer('GOOGLE_VISION_API_KEY');
  const v = process.env.GOOGLE_VISION_API_KEY;
  if (!v || v.trim() === '') {
    throw new Error(
      `[env] 'GOOGLE_VISION_API_KEY' 가 설정되지 않았습니다. .env.local 에 값을 추가하세요.`,
    );
  }
  return v;
}

/** 서버 라우트에서 LLM 요약 호출 시. 브라우저에 절대 노출하지 않는다. */
export function requireAnthropicKey(): string {
  assertServer('ANTHROPIC_API_KEY');
  const v = process.env.ANTHROPIC_API_KEY;
  if (!v || v.trim() === '') {
    throw new Error(
      `[env] 'ANTHROPIC_API_KEY' 가 설정되지 않았습니다. .env.local 에 값을 추가하세요.`,
    );
  }
  return v;
}
