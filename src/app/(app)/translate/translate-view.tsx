'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import {
  ArrowLeftRight,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Maximize2,
  Plus,
  Star,
  X,
} from 'lucide-react';
import { ConfirmSheet, useConfirmSheet } from '@/components/ui';
import { AddPhraseSheet } from '@/components/translate/add-phrase-sheet';
import { BigView } from '@/components/translate/big-view';
import { LinePopup } from '@/components/translate/line-popup';
import {
  useAddPhrase,
  useDeletePhrase,
  useHidePhrase,
  usePhrases,
  type Phrase,
} from '@/lib/hooks/use-phrases';
import { PhotoLines } from '@/components/translate/photo-lines';
import { SummaryCard } from '@/components/translate/summary-card';
import { useCurrentTrip } from '@/lib/hooks/use-current-trip';
import { prepareImage, readJson } from '@/lib/translate/client';
import {
  googleTranslateUrl,
  type Direction,
  type ImageTranslateResult,
  type PhotoSummary,
  type TranslateResult,
  type TranslatedLine,
} from '@/lib/translate/types';

const DIRECTION_LABEL: Record<Direction, string> = {
  'ko-en': '한국어 → English',
  'en-ko': 'English → 한국어',
};

/** 사진 방향 토글에 쓰는 짧은 이름 — 버튼 옆에 들어가야 하므로 화살표만 남긴다. */
const SHORT_LABEL: Record<Direction, string> = {
  'ko-en': '한 → EN',
  'en-ko': 'EN → 한',
};

export function TranslateView({ userId }: { userId: string }) {
  const router = useRouter();
  const tripQ = useCurrentTrip();
  const trip = tripQ.data ?? null;
  const phrasesQ = usePhrases(trip?.id);
  const addPhrase = useAddPhrase();
  const hidePhrase = useHidePhrase();
  const deletePhrase = useDeletePhrase();
  const { ask, confirmProps } = useConfirmSheet();

  const fileRef = useRef<HTMLInputElement>(null);
  // 글 번역은 우리가 하고 싶은 말(한→영), 사진 번역은 남이 써 둔 글(영→한)이 기본이다.
  const [textDirection, setTextDirection] = useState<Direction>('ko-en');
  const [photoDirection, setPhotoDirection] = useState<Direction>('en-ko');
  const [text, setText] = useState('');
  const [result, setResult] = useState<TranslateResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [lines, setLines] = useState<TranslatedLine[]>([]);
  const [overlay, setOverlay] = useState(false);
  const [activeLine, setActiveLine] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [big, setBig] = useState<{ text: string; pronunciation: string | null } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [savingPhrase, setSavingPhrase] = useState(false);
  // 방금 번역한 영어 문장의 한글 발음. 번역이 성공하면 뒤이어 채운다.
  const [pronunciation, setPronunciation] = useState<string | null>(null);
  const [pronLoading, setPronLoading] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [summary, setSummary] = useState<PhotoSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  // 새 사진을 찍으면 앞 사진의 요약은 버린다 — 늦게 도착해 엉뚱한 사진에 붙으면 안 된다.
  const summaryAbort = useRef<AbortController | null>(null);

  // 실패했을 때 구글 번역 앱으로 넘길 원문. 사진 번역이면 인식한 글자를 쓴다.
  const [fallbackText, setFallbackText] = useState('');

  const phrases = (phrasesQ.data ?? []).filter((p) => !p.hidden);

  async function onTranslate() {
    const q = text.trim();
    if (!q || busy) return;
    setBusy(true);
    setErrorMsg(null);
    setFallbackText(q);
    setPronunciation(null);
    setPronLoading(false);
    clearPhoto();
    resetLines();
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: q, direction: textDirection }),
      });
      const parsed = await readJson<TranslateResult>(res, '번역하지 못했습니다');
      setResult(parsed);
      // 영어를 얻은 경우에만 발음 요청 — 한국어 번역엔 발음이 필요 없다.
      if (textDirection === 'ko-en' && parsed.translated) {
        void fetchPronunciation(parsed.translated);
      }
    } catch (e) {
      setResult(null);
      setErrorMsg(e instanceof Error ? e.message : '번역하지 못했습니다');
    } finally {
      setBusy(false);
    }
  }

  /** 영어 문장 한 개의 한글 발음을 뒤따라 채운다. 실패하면 조용히 숨긴다. */
  async function fetchPronunciation(english: string): Promise<string | null> {
    setPronLoading(true);
    try {
      const res = await fetch('/api/translate/pronounce', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ texts: [english] }),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { pronunciations?: (string | null)[] };
      const pron = json.pronunciations?.[0] ?? null;
      setPronunciation(pron);
      return pron;
    } catch {
      return null;
    } finally {
      setPronLoading(false);
    }
  }

  async function onPhoto(file: File) {
    setBusy(true);
    setErrorMsg(null);
    setFallbackText('');
    setPronunciation(null);
    setPronLoading(false);
    clearPhoto();
    resetLines();
    try {
      // 화면에 띄우는 것도 보내는 것과 같은 파일이어야 오버레이 좌표가 맞는다.
      const prepared = await prepareImage(file);
      setPhotoUrl(URL.createObjectURL(prepared.file));

      const form = new FormData();
      form.append('image', prepared.file);
      form.append('direction', photoDirection);
      form.append('width', String(prepared.width));
      form.append('height', String(prepared.height));
      const res = await fetch('/api/translate/image', { method: 'POST', body: form });
      const json = await readJson<ImageTranslateResult>(res, '사진을 번역하지 못했습니다');
      setResult({ source: json.source, translated: json.translated });
      setLines(json.lines ?? []);
      setFallbackText(json.source ?? '');
      // 기다리지 않는다 — 줄별 번역은 이미 화면에 있고 요약은 뒤따라 채운다.
      void runSummary(json);
    } catch (e) {
      setResult(null);
      setErrorMsg(e instanceof Error ? e.message : '사진을 번역하지 못했습니다');
    } finally {
      setBusy(false);
    }
  }

  /**
   * 사진 한 장에 딱 한 번. 번역이 끝난 직후 자동으로 부르고 결과를 상태에 담아 둔다.
   * 실패하면 요약만 감춘다 — 줄별 번역은 이미 쓸 수 있으므로 에러 카드를 띄우지 않는다.
   */
  async function runSummary(json: ImageTranslateResult) {
    const found = json.lines ?? [];
    if (found.length === 0) return;

    const controller = new AbortController();
    summaryAbort.current = controller;
    setSummaryLoading(true);
    try {
      const res = await fetch('/api/translate/summarize', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          source: json.source,
          lines: found.map((l) => ({ source: l.source, translated: l.translated })),
        }),
      });
      setSummary(await readJson<PhotoSummary>(res, '요약하지 못했습니다'));
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return;
      console.error('[translate] 요약 실패', e);
    } finally {
      if (summaryAbort.current === controller) {
        summaryAbort.current = null;
        setSummaryLoading(false);
      }
    }
  }

  function resetLines() {
    setLines([]);
    setActiveLine(null);
    setOverlay(false);
    setListOpen(false);
    summaryAbort.current?.abort();
    summaryAbort.current = null;
    setSummary(null);
    setSummaryLoading(false);
  }

  function clearPhoto() {
    setPhotoUrl((old) => {
      if (old) URL.revokeObjectURL(old);
      return null;
    });
  }

  async function onCopy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.translated);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setErrorMsg('복사하지 못했습니다');
    }
  }

  async function onSavePhrase(source: string, translated: string) {
    if (!trip) return;
    setSavingPhrase(true);
    setErrorMsg(null);
    try {
      let en = translated;
      if (!en) {
        const res = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ text: source, direction: 'ko-en' }),
        });
        en = (await readJson<TranslateResult>(res, '번역하지 못했습니다')).translated;
      }
      // 저장 시점에 발음까지 함께 채워 둔다 — 오프라인에서도 발음이 보이도록.
      const pron = await pronounceOnce(en);
      await addPhrase.mutateAsync({
        trip_id: trip.id,
        source_text: source,
        translated_text: en,
        pronunciation: pron,
        created_by: userId,
      });
      setSheetOpen(false);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '문장을 저장하지 못했습니다');
    } finally {
      setSavingPhrase(false);
    }
  }

  /** 저장·크게보기 등 어디서든 한 문장의 발음을 안전하게 받는다. 실패는 null. */
  async function pronounceOnce(english: string): Promise<string | null> {
    try {
      const res = await fetch('/api/translate/pronounce', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ texts: [english] }),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { pronunciations?: (string | null)[] };
      return json.pronunciations?.[0] ?? null;
    } catch {
      return null;
    }
  }

  async function onRemovePhrase(p: Phrase) {
    if (!trip) return;
    const ok = await ask({
      title: '목록에서 뺄까요?',
      description: p.source_text,
      confirmLabel: '목록에서 빼기',
    });
    if (!ok) return;
    try {
      // 기본 문장은 지워도 마이그레이션이 다시 심는다 — 숨김으로 처리.
      if (p.is_default) await hidePhrase.mutateAsync({ id: p.id, trip_id: trip.id });
      else await deletePhrase.mutateAsync({ id: p.id, trip_id: trip.id });
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '문장을 빼지 못했습니다');
    }
  }

  return (
    <div className="translate-scope flex flex-col pb-[calc(var(--spacing-tabbar)+24px)]">
      <header className="sticky top-0 z-20 flex items-center gap-1 border-b border-hairline bg-card px-2 py-2">
        <button
          type="button"
          onClick={() => router.back()}
          aria-label="뒤로"
          className="grid h-12 w-12 flex-none place-items-center rounded-button text-text"
        >
          <ChevronLeft className="h-7 w-7" strokeWidth={1.5} />
        </button>
        <h1 className="min-w-0 flex-1 truncate pr-3 t-lg font-semibold text-text">번역</h1>
      </header>

      {/* 방향 토글 — 드롭다운 대신 버튼 하나. 지금 방향을 글로 그대로 적는다. */}
      <div className="px-5 pt-4">
        <button
          type="button"
          onClick={() => setTextDirection((d) => (d === 'ko-en' ? 'en-ko' : 'ko-en'))}
          aria-label={`글 번역 방향 바꾸기 (지금: ${DIRECTION_LABEL[textDirection]})`}
          className="t-tap flex w-full items-center justify-center gap-3 rounded-button border border-hairline bg-card t-lg font-semibold text-text"
        >
          {DIRECTION_LABEL[textDirection]}
          <ArrowLeftRight className="h-5 w-5 text-accent" strokeWidth={2} />
        </button>
      </div>

      <div className="px-5 pt-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder={textDirection === 'ko-en' ? '한국어로 적으세요' : 'Type in English'}
          className="w-full resize-none rounded-card border border-hairline bg-card p-4 leading-relaxed text-text outline-none focus:border-accent"
        />
      </div>

      <div className="flex gap-2 px-5 pt-2">
        <button
          type="button"
          onClick={onTranslate}
          disabled={busy || text.trim().length === 0}
          className="t-tap flex-1 rounded-button bg-accent font-semibold text-white disabled:bg-accent-disabled"
        >
          {busy ? '번역 중…' : '번역하기'}
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="t-tap flex flex-1 items-center justify-center gap-2 rounded-button border border-hairline bg-card font-semibold text-text disabled:text-text-disabled"
        >
          <Camera className="h-6 w-6" strokeWidth={1.5} />
          사진으로 번역
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) onPhoto(f);
          }}
        />
      </div>

      {/* 사진 방향은 글 방향과 따로 둔다 — 글은 내가 할 말, 사진은 남이 써 둔 글이라 반대다. */}
      <div className="flex justify-end px-5 pt-1.5">
        <button
          type="button"
          onClick={() => setPhotoDirection((d) => (d === 'ko-en' ? 'en-ko' : 'ko-en'))}
          aria-label={`사진 번역 방향 바꾸기 (지금: ${DIRECTION_LABEL[photoDirection]})`}
          className="flex h-11 items-center gap-1.5 rounded-button px-2 t-sm font-semibold text-text-muted"
        >
          <Camera className="h-4 w-4" strokeWidth={1.5} />
          {SHORT_LABEL[photoDirection]}
          <ArrowLeftRight className="h-4 w-4 text-accent" strokeWidth={2} />
        </button>
      </div>

      {errorMsg && (
        <div className="mx-5 mt-3 flex flex-col gap-2 rounded-card bg-danger-subtle p-4">
          <p className="t-md font-semibold text-danger-strong">{errorMsg}</p>
          <a
            href={googleTranslateUrl(
              fallbackText || text,
              photoUrl ? photoDirection : textDirection,
            )}
            target="_blank"
            rel="noreferrer"
            className="t-tap flex items-center justify-center gap-2 rounded-button bg-card t-md font-semibold text-text"
          >
            <ExternalLink className="h-5 w-5" strokeWidth={1.5} />
            구글 번역 앱으로 열기
          </a>
        </div>
      )}

      {/*
        사진 번역은 사진(축소) + 줄별 카드 목록이 기본이다. 번역문을 사진 위에 덮는 방식은
        메뉴판처럼 줄이 촘촘하면 서로 겹쳐서 오히려 못 읽는다 — 토글로 내려 두었다.
      */}
      {(result || photoUrl) && (
        <section className="mx-5 mt-3 overflow-hidden rounded-card border border-hairline bg-card">
          {photoUrl && (
            // 사진의 빈 곳을 누르면 골라 둔 줄을 놓는다.
            <div className="bg-mute p-2" onClick={() => setActiveLine(null)}>
              {lines.length > 0 ? (
                <PhotoLines
                  src={photoUrl}
                  lines={lines}
                  overlay={overlay}
                  activeIndex={activeLine}
                  onSelect={setActiveLine}
                />
              ) : (
                // 글자를 못 찾았을 때도 무엇을 찍었는지는 보여 준다.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoUrl} alt="번역한 사진" className="mx-auto block max-h-[62vh]" />
              )}
              {lines.length > 0 && (
                <p className="pt-1.5 text-center t-xs text-text-muted">
                  읽고 싶은 줄을 누르세요
                </p>
              )}
            </div>
          )}

          {/* 요약 — 잔글씨가 목록 아래에 묻히지 않게 사진 바로 아래에 둔다. */}
          <SummaryCard summary={summary} loading={summaryLoading} />

          {result && (
            <div className="flex flex-col gap-2 p-4">
              {lines.length === 0 && (
                <>
                  <p className="whitespace-pre-wrap t-sm text-text-muted">{result.source}</p>
                  <p className="t-result whitespace-pre-wrap text-text">{result.translated}</p>
                  {textDirection === 'ko-en' && (
                    <p className="whitespace-pre-wrap t-sm font-semibold text-text-muted">
                      {pronunciation ?? (pronLoading ? '발음 만드는 중…' : null)}
                    </p>
                  )}
                </>
              )}
              <div className="mt-1 flex gap-2">
                <button
                  type="button"
                  onClick={onCopy}
                  className="t-tap flex flex-1 items-center justify-center gap-2 rounded-button border border-hairline bg-card t-md font-semibold text-text"
                >
                  {copied ? (
                    <Check className="h-5 w-5 text-success" strokeWidth={2} />
                  ) : (
                    <Copy className="h-5 w-5" strokeWidth={1.5} />
                  )}
                  {copied ? '복사했어요' : '복사'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setBig({
                      text: result.translated,
                      pronunciation: textDirection === 'ko-en' ? pronunciation : null,
                    })
                  }
                  className="t-tap flex flex-1 items-center justify-center gap-2 rounded-button bg-accent t-md font-semibold text-white"
                >
                  <Maximize2 className="h-5 w-5" strokeWidth={2} />
                  크게 보기
                </button>
              </div>
            </div>
          )}

          {/* 줄별 대응 목록 — 사진에서 빠지는 줄이 없도록 인식한 줄을 전부 싣는다. */}
          {lines.length > 0 && (
            <div className="border-t border-hairline">
              <button
                type="button"
                onClick={() => setOverlay((v) => !v)}
                aria-pressed={overlay}
                className="t-tap flex w-full items-center justify-center gap-2 t-md font-semibold text-text"
              >
                {overlay ? (
                  <EyeOff className="h-5 w-5" strokeWidth={1.5} />
                ) : (
                  <Eye className="h-5 w-5" strokeWidth={1.5} />
                )}
                {overlay ? '겹쳐 보기 끄기' : '사진에 겹쳐 보기'}
              </button>

              {/* 기본은 접어 둔다 — 사진에서 줄을 눌러 읽는 것이 먼저이고, 목록은 훑을 때만 편다. */}
              <button
                type="button"
                onClick={() => setListOpen((v) => !v)}
                aria-expanded={listOpen}
                aria-controls="translate-lines"
                className="t-tap flex w-full items-center justify-center gap-2 border-t border-hairline t-md font-semibold text-text"
              >
                {listOpen ? '줄별 번역 접기' : '줄별 번역 전체 보기'}
                <span className="t-xs font-normal text-text-muted tabular">{lines.length}</span>
                <ChevronDown
                  className={clsx('h-4 w-4 transition-transform duration-200', listOpen && 'rotate-180')}
                  strokeWidth={1.5}
                />
              </button>

              {/* 접혀 있을 때도 DOM 에 남겨야 높이 애니메이션이 되므로, inert 로 초점·낭독에서 뺀다. */}
              <div id="translate-lines" className="collapsible" data-open={listOpen} inert={!listOpen}>
                <div>
                  <ul className="flex flex-col gap-2 p-3">
                    {lines.map((line, i) => (
                      <li
                        key={i}
                        className={clsx(
                          'flex items-center gap-2 rounded-card border p-3',
                          activeLine === i ? 'border-accent bg-accent-subtle' : 'border-hairline',
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveLine(i)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <span className="block t-xs text-text-muted">{line.source}</span>
                          <span className="block t-lg font-semibold text-text">
                            {line.translated}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            // 이미지 번역은 en-ko 가 기본이라 translated 가 한국어인 경우가 많다.
                            // 그때는 발음이 필요 없다. ko-en 이었으면 영어이므로 발음을 뽑는다.
                            const pron =
                              photoDirection === 'ko-en'
                                ? await pronounceOnce(line.translated)
                                : null;
                            setBig({ text: line.translated, pronunciation: pron });
                          }}
                          aria-label={`${line.translated} 크게 보기`}
                          className="grid h-11 w-11 flex-none place-items-center rounded-button text-text-muted"
                        >
                          <Maximize2 className="h-5 w-5" strokeWidth={1.5} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* 즐겨찾기 — 번역문을 미리 저장해 두어서 데이터가 안 터져도 눌러서 보여줄 수 있다. */}
      <section className="mt-6 px-5">
        <div className="flex items-center gap-2">
          <Star className="h-5 w-5 text-accent" strokeWidth={1.5} />
          <h2 className="flex-1 font-semibold text-text">자주 쓰는 문장</h2>
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="flex h-11 items-center gap-1 rounded-button px-2 t-sm font-semibold text-accent"
          >
            <Plus className="h-5 w-5" strokeWidth={2} />
            추가
          </button>
        </div>
        <p className="pt-0.5 t-xs text-text-muted">눌러서 바로 크게 보여 주세요</p>

        <ul className="mt-3 flex flex-col overflow-hidden rounded-card border border-hairline bg-card">
          {phrases.map((p) => (
            <li key={p.id} className="flex items-center border-b border-hairline last:border-b-0">
              <button
                type="button"
                onClick={async () => {
                  // 저장 시점에 발음이 있으면 그대로, 없으면 지금 한 번 뽑아 채운다.
                  const pron = p.pronunciation ?? (await pronounceOnce(p.translated_text));
                  setBig({ text: p.translated_text, pronunciation: pron });
                }}
                className="t-tap min-w-0 flex-1 px-4 py-3 text-left"
              >
                <div className="truncate font-semibold text-text">{p.source_text}</div>
                <div className="truncate t-xs text-text-muted">{p.translated_text}</div>
                {p.pronunciation && (
                  <div className="truncate t-xs font-semibold text-text-muted">
                    {p.pronunciation}
                  </div>
                )}
              </button>
              <button
                type="button"
                onClick={() => onRemovePhrase(p)}
                aria-label={`${p.source_text} 빼기`}
                className="grid h-12 w-12 flex-none place-items-center text-text-disabled"
              >
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </li>
          ))}
          {phrases.length === 0 && (
            <li className="px-4 py-5 text-center t-sm text-text-muted">
              {phrasesQ.isLoading ? '불러오는 중…' : '문장이 없어요.'}
            </li>
          )}
        </ul>
      </section>

      <AddPhraseSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        saving={savingPhrase}
        onSubmit={onSavePhrase}
      />

      {activeLine !== null && lines[activeLine] && (
        <LinePopup
          line={lines[activeLine]}
          onBig={async (text) => {
            const pron = photoDirection === 'ko-en' ? await pronounceOnce(text) : null;
            setBig({ text, pronunciation: pron });
          }}
          onClose={() => setActiveLine(null)}
        />
      )}

      <ConfirmSheet {...confirmProps} />

      {big !== null && (
        <BigView text={big.text} pronunciation={big.pronunciation} onClose={() => setBig(null)} />
      )}
    </div>
  );
}
