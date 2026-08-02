'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Camera, ImagePlus, Settings } from 'lucide-react';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  tripDateRange,
  tripDday,
  useCurrentTrip,
  useUpdateTrip,
} from '@/lib/hooks/use-current-trip';

const MAX_BYTES = 8 * 1024 * 1024;

/**
 * 홈 최상단 여행 커버 — 가족 사진을 full-bleed 로 깔고 아래쪽에만 그라데이션을 덮어
 * 제목·D-day 를 흰 글씨로 얹는다. 사진 전체를 어둡게 하지 않아야 얼굴이 산다.
 *
 * 사진 변경은 커버를 탭하거나 우측 상단 카메라 아이콘. 둘 다 같은 파일 선택기를 연다.
 */
export function TripCover() {
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;
  const updateTrip = useUpdateTrip();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function onPick(file: File) {
    if (!trip) return;
    setErrorMsg(null);
    if (!file.type.startsWith('image/')) {
      setErrorMsg('이미지 파일만 올릴 수 있어요.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setErrorMsg('8MB 이하 사진만 올릴 수 있어요.');
      return;
    }
    setUploading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${trip.id}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from('covers')
        .upload(path, file, { contentType: file.type });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from('covers').getPublicUrl(path);
      await updateTrip.mutateAsync({ id: trip.id, patch: { cover_url: pub.publicUrl } });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '사진을 바꾸지 못했어요.');
    } finally {
      setUploading(false);
    }
  }

  if (!trip) {
    return <div className="aspect-4/3 w-full animate-pulse bg-mute" />;
  }

  const hasCover = !!trip.cover_url;

  return (
    <section className="flex flex-col">
      <div className="relative aspect-4/3 w-full overflow-hidden bg-mute">
        {hasCover && (
          <Image
            src={trip.cover_url!}
            alt={`${trip.title} 커버 사진`}
            fill
            priority
            sizes="480px"
            className="object-cover"
          />
        )}

        {/* 사진 위 어디를 눌러도 사진을 바꿀 수 있다. 아이콘 버튼은 이 위에 따로 올린다. */}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          aria-label={hasCover ? '커버 사진 변경' : '커버 사진 추가'}
          className="absolute inset-0 z-10"
        />

        {!hasCover && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center">
            <div className="grid h-14 w-14 place-items-center rounded-card bg-card text-text-muted">
              <ImagePlus className="h-6 w-6" strokeWidth={1.5} />
            </div>
            <p className="text-body font-semibold text-text">가족 사진을 올려 주세요</p>
            <p className="text-body-sm text-text-muted">눌러서 이 여행의 커버로 씁니다</p>
          </div>
        )}

        {hasCover && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-cover-scrim to-transparent" />
        )}

        <div className="absolute right-3 top-3 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            aria-label={hasCover ? '커버 사진 변경' : '커버 사진 추가'}
            className="grid h-11 w-11 place-items-center rounded-pill bg-card/85 text-text shadow-fab backdrop-blur-sm disabled:text-text-disabled"
          >
            <Camera className="h-5 w-5" strokeWidth={1.5} />
          </button>
          <Link
            href="/trip-settings"
            aria-label="여행 설정"
            className="grid h-11 w-11 place-items-center rounded-pill bg-card/85 text-text shadow-fab backdrop-blur-sm"
          >
            <Settings className="h-5 w-5" strokeWidth={1.5} />
          </Link>
        </div>

        {hasCover && (
          <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col gap-1 p-5 text-white">
            <span className="w-fit rounded-pill bg-accent px-2.5 py-1 text-label font-semibold text-white">
              {tripDday(trip)}
            </span>
            <h1 className="text-display font-semibold">{trip.title}</h1>
            <p className="text-body-sm tabular opacity-90">{tripDateRange(trip)}</p>
          </div>
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) onPick(f);
          }}
        />
      </div>

      {/* 커버가 없으면 제목·D-day 를 사진 대신 아래에 둔다 (오버레이할 배경이 없다). */}
      {!hasCover && (
        <div className="flex flex-col gap-1 px-6 pt-4">
          <span className="w-fit rounded-pill bg-accent px-2.5 py-1 text-label font-semibold text-white">
            {tripDday(trip)}
          </span>
          <h1 className="text-title-lg font-semibold text-text">{trip.title}</h1>
          <p className="text-body-sm tabular text-text-muted">{tripDateRange(trip)}</p>
        </div>
      )}

      {uploading && (
        <p className="px-6 pt-2 text-body-sm text-text-muted">사진 올리는 중…</p>
      )}
      {errorMsg && (
        <p className="mx-6 mt-2 rounded-button bg-danger-subtle px-3 py-2 text-body-sm text-danger-strong">
          {errorMsg}
        </p>
      )}
    </section>
  );
}
