'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { Camera, ChevronRight, LogOut, Settings } from 'lucide-react';
import clsx from 'clsx';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { Avatar } from '@/components/ui';
import { PROFILE_COLORS } from '@/lib/palette';

type Props = {
  userEmail: string;
  profile: {
    id: string;
    nickname: string;
    avatar_url: string | null;
    color: string;
  };
};

/**
 * 시안 07 마이페이지 기반.
 *  - 큰 아바타 (xl 112) + 개인색 링 + 하단 카메라 배지
 *  - 닉네임 인풋 (border 활성 시 accent, 우측 카운터)
 *  - 개인색 팔레트 6칸 (이미 사용 중은 opacity 0.35, 내 것은 outline)
 *  - 로그아웃은 하단 리스트로
 */
export function ProfileEditor({ userEmail, profile }: Props) {
  const router = useRouter();
  const supabase = createSupabaseBrowserClient();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [nickname, setNickname] = useState(profile.nickname);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatar_url);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const nicknameLen = nickname.length;
  const nicknameDirty = nickname.trim() !== profile.nickname;

  async function onSaveNickname(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);
    const trimmed = nickname.trim();
    if (!trimmed) {
      setError('닉네임을 입력해주세요.');
      return;
    }
    if (trimmed.length > 20) {
      setError('닉네임은 20자 이하로 입력해주세요.');
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({ nickname: trimmed })
      .eq('id', profile.id);
    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    setMessage('닉네임을 저장했습니다.');
    router.refresh();
  }

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMessage(null);
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('이미지 파일만 업로드 가능합니다.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('5MB 이하 이미지만 업로드 가능합니다.');
      return;
    }
    setUploading(true);
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `${profile.id}/${Date.now()}.${ext}`;

    const { error: upErr } = await supabase.storage
      .from('avatars')
      .upload(path, file, { upsert: true, contentType: file.type });
    if (upErr) {
      setUploading(false);
      setError(upErr.message);
      return;
    }
    const { data: pub } = supabase.storage.from('avatars').getPublicUrl(path);
    const publicUrl = pub.publicUrl;

    const { error: updErr } = await supabase
      .from('profiles')
      .update({ avatar_url: publicUrl })
      .eq('id', profile.id);
    setUploading(false);
    if (updErr) {
      setError(updErr.message);
      return;
    }
    setAvatarUrl(publicUrl);
    setMessage('프로필 사진을 변경했습니다.');
    router.refresh();
  }

  async function onLogout() {
    await supabase.auth.signOut();
    router.replace('/login');
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-5 px-6 py-6">
      {/* 아바타 */}
      <section className="flex flex-col items-center gap-3">
        <div className="relative">
          <Avatar
            nickname={nickname}
            color={profile.color}
            avatarUrl={avatarUrl}
            size="xl"
            ringed
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            aria-label="프로필 사진 변경"
            className="absolute -bottom-1 -right-1 grid h-9 w-9 place-items-center rounded-full border border-hairline bg-card text-text disabled:opacity-60"
          >
            <Camera className="h-5 w-5" strokeWidth={1.5} />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onPickFile}
          />
        </div>
        <div className="text-body-sm text-text-muted">{userEmail}</div>
      </section>

      {/* 닉네임 */}
      <form onSubmit={onSaveNickname} className="flex flex-col gap-2">
        <label className="text-label font-semibold text-text-muted">닉네임</label>
        <div
          className={clsx(
            'flex h-13 items-center justify-between rounded-button border bg-card px-3.5',
            nicknameDirty ? 'border-accent' : 'border-hairline',
          )}
        >
          <input
            type="text"
            value={nickname}
            maxLength={20}
            onChange={(e) => setNickname(e.target.value)}
            className="flex-1 bg-transparent text-body outline-none"
          />
          <span className="text-body-sm text-text-muted tabular">{nicknameLen} / 20</span>
        </div>
        <p className="text-body-sm text-text-muted">일정과 댓글에 이 이름으로 표시됩니다</p>
        {nicknameDirty && (
          <button
            type="submit"
            disabled={saving}
            className="mt-1 h-11 rounded-button bg-accent text-body font-semibold text-white disabled:bg-accent-disabled"
          >
            {saving ? '저장 중…' : '닉네임 저장'}
          </button>
        )}
      </form>

      {/* 개인색 (읽기 전용 표시 — 현재는 가입 시 자동 배정, 변경은 후속 phase) */}
      <section className="flex flex-col gap-2.5">
        <div className="text-label font-semibold text-text-muted">내 색상</div>
        <div className="flex flex-col gap-3.5 rounded-card bg-card p-4">
          <div className="flex flex-wrap gap-3">
            {PROFILE_COLORS.map((c) => {
              const isMine = c.toUpperCase() === profile.color.toUpperCase();
              return (
                <div
                  key={c}
                  aria-label={isMine ? `내 색상 ${c}` : `다른 가족 색상 ${c}`}
                  className={clsx(
                    'h-11 w-11 rounded-full',
                    isMine ? 'ring-2 ring-text ring-offset-2 ring-offset-card' : 'opacity-35',
                  )}
                  style={{ backgroundColor: c }}
                />
              );
            })}
          </div>
          <p className="text-body-sm text-text-muted">
            내 색상은 아바타 · 댓글 · 지도 마커에 함께 적용됩니다.
          </p>
        </div>
      </section>

      {(message || error) && (
        <div
          className={clsx(
            'rounded-button px-3 py-2 text-body-sm',
            error ? 'bg-danger-subtle text-danger-strong' : 'bg-success-subtle text-success-strong',
          )}
        >
          {error ?? message}
        </div>
      )}

      {/*
        여행 설정 진입점. 홈 커버 우측 상단은 활동 알림(종)이 쓰게 되었고,
        인원·Day 참여 같은 값은 한 번 맞추면 다시 안 들어가므로 여기가 맞다.
      */}
      <Link
        href="/trip-settings"
        className="mt-2 flex h-13 items-center gap-2 rounded-button border border-hairline bg-card px-4 text-body font-semibold text-text"
      >
        <Settings className="h-5 w-5 text-text-muted" strokeWidth={1.5} />
        <span className="flex-1">여행 설정</span>
        <ChevronRight className="h-5 w-5 text-text-muted" strokeWidth={1.5} />
      </Link>

      <button
        type="button"
        onClick={onLogout}
        className="mt-2 flex h-13 items-center justify-center gap-2 rounded-button border border-hairline bg-card text-body font-semibold text-text-muted"
      >
        <LogOut className="h-5 w-5" strokeWidth={1.5} />
        로그아웃
      </button>
    </div>
  );
}
