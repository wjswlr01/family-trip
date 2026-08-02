'use client';

import { Footprints } from 'lucide-react';
import { formatTripClock } from '@/lib/routes/time';
import { formatDuration, transitLineLabel, vehicleKind, type TransitStep } from '@/lib/routes/types';
import { VEHICLE_ICON } from './icons';

type Props = {
  steps: TransitStep[];
  /** 여행일 시간표가 아직 없어 같은 요일로 추정한 값 — 시각을 믿지 말라고 알린다. */
  estimated?: boolean;
};

/** 승·하차 정류장과 시각까지 보여주는 탑승 안내. Routes API 응답에 이미 있던 값. */
export function TransitGuide({ steps, estimated }: Props) {
  if (steps.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 rounded-card border border-hairline p-3">
      {steps.map((step, i) =>
        step.kind === 'walk' ? (
          <p key={i} className="flex items-center gap-1.5 text-body-sm text-text-muted">
            <Footprints className="h-4 w-4 flex-none" strokeWidth={1.5} />
            도보 {formatDuration(step.durationSec)}
          </p>
        ) : (
          <Ride key={i} step={step} />
        ),
      )}
      {estimated && (
        <p className="text-caption text-text-muted">
          여행일 시간표가 아직 공개되지 않아 같은 요일·시각으로 추정한 시각이에요.
        </p>
      )}
    </div>
  );
}

function Ride({ step }: { step: Extract<TransitStep, { kind: 'ride' }> }) {
  const Icon = VEHICLE_ICON[vehicleKind(step.line.vehicle)];
  return (
    <div className="flex flex-col gap-0.5 text-body-sm">
      <p className="text-text">
        {step.from.name}
        {step.from.time && <span className="text-text-muted tabular"> {formatTripClock(step.from.time)} 출발</span>}
      </p>
      <p className="flex flex-wrap items-center gap-x-1.5 pl-1 text-text">
        <Icon className="h-4 w-4 flex-none text-text-muted" strokeWidth={1.5} />
        {transitLineLabel(step.line)}
        {step.headsign && <span className="text-text-muted">({step.headsign} 방면)</span>}
        {!!step.stopCount && <span className="text-text-muted tabular">· {step.stopCount}정거장</span>}
      </p>
      <p className="text-text">
        {step.to.name}
        {step.to.time && <span className="text-text-muted tabular"> {formatTripClock(step.to.time)} 도착</span>}
      </p>
    </div>
  );
}
