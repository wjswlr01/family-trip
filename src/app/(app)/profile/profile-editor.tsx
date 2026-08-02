'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import Image from 'next/image';
import { LogOut, Upload } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

type Props = {
  userEmail: string;
  profile: {
    id: string;
    nickname: string;
    avatar_url: string | null;
    color: string;
  };
};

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

  const initial = nickname.trim().slice(0, 1) || '?';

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
    <div className="flex flex-col gap-8">
      {/* 아바타 + 색상 */}
      <section className="flex items-center gap-4">
        <div
          className="relative grid h-20 w-20 place-items-center overflow-hidden rounded-full text-2xl font-semibold text-white"
          style={{ backgroundColor: profile.color }}
        >
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt="프로필 사진"
              fill
              sizes="80px"
              className="object-cover"
              unoptimized
            />
          ) : (
            <span>{initial}</span>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-sm text-zinc-500">{userEmail}</p>
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            개인색
            <span
              aria-label={`개인색 ${profile.color}`}
              className="inline-block h-4 w-4 rounded-full border border-zinc-200"
              style={{ backgroundColor: profile.color }}
            />
            <span className="font-mono">{profile.color}</span>
          </div>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="mt-1 inline-flex w-fit items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-700 disabled:opacity-60"
          >
            <Upload className="h-3.5 w-3.5" />
            {uploading ? '업로드 중…' : '사진 변경'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={onPickFile}
          />
        </div>
      </section>

      {/* 닉네임 편집 */}
      <form onSubmit={onSaveNickname} className="flex flex-col gap-2">
        <label className="text-sm text-zinc-600">닉네임</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={nickname}
            maxLength={20}
            onChange={(e) => setNickname(e.target.value)}
            className="flex-1 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-base outline-none focus:border-zinc-400"
          />
          <button
            type="submit"
            disabled={saving || nickname.trim() === profile.nickname}
            className="rounded-xl bg-zinc-900 px-4 py-3 text-sm font-medium text-white disabled:opacity-40"
          >
            {saving ? '저장 중…' : '저장'}
          </button>
        </div>
      </form>

      {(message || error) && (
        <div
          className={
            error
              ? 'rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700'
              : 'rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700'
          }
        >
          {error ?? message}
        </div>
      )}

      <button
        type="button"
        onClick={onLogout}
        className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-700"
      >
        <LogOut className="h-4 w-4" />
        로그아웃
      </button>
    </div>
  );
}
