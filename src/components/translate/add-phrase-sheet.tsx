'use client';

import { useState } from 'react';
import { BottomSheet } from '@/components/ui';

type Props = {
  open: boolean;
  onClose: () => void;
  saving: boolean;
  /** 영어를 비워 두면 자동 번역해서 저장한다. */
  onSubmit: (sourceText: string, translatedText: string) => void;
};

export function AddPhraseSheet({ open, onClose, saving, onSubmit }: Props) {
  const [source, setSource] = useState('');
  const [translated, setTranslated] = useState('');
  const [openKey, setOpenKey] = useState('');

  const nextKey = open ? 'open' : '';
  if (nextKey !== openKey) {
    setOpenKey(nextKey);
    setSource('');
    setTranslated('');
  }

  const canSave = source.trim().length > 0 && !saving;

  return (
    <BottomSheet open={open} onClose={onClose} title="문장 추가">
      <div className="translate-scope">
        <div className="mt-4 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-body-sm font-semibold text-text-muted">한국어</span>
            <input
              value={source}
              onChange={(e) => setSource(e.target.value)}
              maxLength={120}
              placeholder="예: 얼음 빼 주세요"
              className="t-tap rounded-button border border-hairline bg-card px-4 text-[18px] text-text outline-none focus:border-accent"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-body-sm font-semibold text-text-muted">
              English (비워 두면 자동 번역)
            </span>
            <input
              value={translated}
              onChange={(e) => setTranslated(e.target.value)}
              maxLength={200}
              placeholder="No ice, please."
              className="t-tap rounded-button border border-hairline bg-card px-4 text-[18px] text-text outline-none focus:border-accent"
            />
          </label>
        </div>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="t-tap flex-1 rounded-button border border-hairline bg-card text-[17px] font-semibold text-text"
          >
            취소
          </button>
          <button
            type="button"
            disabled={!canSave}
            onClick={() => onSubmit(source.trim(), translated.trim())}
            className="t-tap flex-1 rounded-button bg-accent text-[17px] font-semibold text-white disabled:bg-accent-disabled"
          >
            {saving ? '저장 중…' : '저장'}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
