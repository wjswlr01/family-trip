import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: '개인정보처리방침 · 가족여행',
  description: '가족여행 앱의 개인정보처리방침',
};

const CONTACT = 'wjswlr01@gmail.com';
const EFFECTIVE = '2026년 11월 12일';

/**
 * 개인정보처리방침 — 로그인 없이 열린다 (proxy.ts 의 OPEN_PATHS).
 * 구글 OAuth 동의 화면에 이 주소를 등록한다. 앱 레이아웃(하단 탭) 밖에 둔다.
 *
 * 앱이 실제로 저장·전송하는 것을 바꾸면 이 문서도 함께 고친다.
 */
export default function PrivacyPage() {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-app bg-card">
      <main className="flex flex-col gap-7 px-6 pt-12 pb-16 text-body text-text">
        <header className="flex flex-col gap-1.5">
          <h1 className="text-title-lg font-semibold">개인정보처리방침</h1>
          <p className="text-body-sm text-text-muted">시행일 {EFFECTIVE}</p>
        </header>

        <Section title="어떤 앱인가요">
          <p>
            가족여행은 한 가족이 여행 준비와 일정을 함께 보려고 만든 <b>비공개 앱</b>입니다. 가족에게
            나눠 준 초대 코드가 있어야 가입할 수 있고, 가족 외의 사람에게는 공개하지 않습니다.
            광고를 넣지 않고, 정보를 팔거나 다른 곳에 넘기지 않습니다.
          </p>
        </Section>

        <Section title="저장하는 정보">
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li>
              <b>프로필</b> — 이메일, 닉네임, 프로필 사진, 개인 색상
            </li>
            <li>
              <b>일정</b> — 저장한 장소, Day 별 일정, 예약 정보와 바우처, 예산·지출, 준비물, 여행 메모
            </li>
            <li>
              <b>코멘트</b> — 장소에 남긴 글, 먹고 싶은 것
            </li>
            <li>
              <b>사진</b> — 앨범에 올린 사진 원본과, 누가 어느 Day 에 올렸는지
            </li>
          </ul>
        </Section>

        <Section title="저장 위치">
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li>
              사진을 뺀 모든 정보는 <b>Supabase</b>(데이터베이스·로그인·파일 저장소)에 저장됩니다.
              가족으로 로그인한 사람만 읽을 수 있습니다.
            </li>
            <li>
              앨범 사진 원본은 앱을 관리하는 가족 한 명의 <b>Google Drive</b> 에
              &ldquo;시드니 가족여행&rdquo; 폴더로 저장됩니다. 다른 가족은 구글 계정을 연결하지 않습니다.
            </li>
            <li>
              장소 검색·길찾기·번역을 할 때는 검색어나 번역할 글·사진이 Google 지도·번역·문자 인식
              서비스로 전달되고, 사진 번역 요약에는 사진에서 읽은 글자만 Anthropic(Claude) 으로
              전달됩니다.
              이 서비스들에 따로 보관해 달라고 요청하지 않습니다.
            </li>
          </ul>
        </Section>

        <Section title="Google Drive 접근 범위">
          <p>
            앱은 Google Drive 의 <code className="rounded bg-mute px-1 text-body-sm">drive.file</code>{' '}
            권한만 씁니다. <b>앱이 직접 만든 폴더와 파일에만</b> 접근할 수 있고, 드라이브에 원래 있던
            다른 파일은 보거나 바꾸거나 지울 수 없습니다. 드라이브에서 받은 정보는 앨범 사진을
            저장하고 보여 주는 데만 쓰며, 다른 사람에게 넘기거나 광고에 쓰지 않습니다.
          </p>
          <p>
            앨범에서 사진을 지우면 드라이브에서도 휴지통으로 옮겨집니다. 연결을 끊고 싶으면 Google
            계정 설정의 &ldquo;서드파티 액세스&rdquo;에서 이 앱의 권한을 언제든 삭제할 수 있습니다.
          </p>
        </Section>

        <Section title="삭제 요청 · 문의">
          <p>
            내 정보나 사진을 지워 달라고 하거나 궁금한 점이 있으면 아래로 연락해 주세요. 확인 후
            지체 없이 삭제합니다.
          </p>
          <p>
            <a href={`mailto:${CONTACT}`} className="font-semibold text-accent underline">
              {CONTACT}
            </a>
          </p>
        </Section>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-h3 font-semibold">{title}</h2>
      {children}
    </section>
  );
}
