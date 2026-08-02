'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { LucideIcon } from 'lucide-react';

export type RouteLabel = {
  key: string;
  position: google.maps.LatLngLiteral;
  /** 노선 요약. 길면 말줄임된다. 차량·도보는 없음. */
  primary: string | null;
  /** 소요시간. 항상 다 보여준다. */
  secondary: string;
  icon: LucideIcon;
  /** 라벨끼리 겹칠 때 먼저 살릴 순서. 큰 값이 이긴다. */
  priority: number;
};

/** 마커 아이콘 반지름(px) + 여유. 라벨이 순번을 가리지 않게 한다. */
const MARKER_RADIUS = 18;
const LABEL_GAP = 3;

type Rect = { x: number; y: number; w: number; h: number };

type Props = {
  map: google.maps.Map;
  /** importLibrary('maps') / ('core') 가 돌려준 클래스. 전역 google.maps 를 쓰지 않는다. */
  overlayViewClass: typeof google.maps.OverlayView;
  latLngClass: typeof google.maps.LatLng;
  labels: RouteLabel[];
  /** 라벨이 덮으면 안 되는 지점 — 장소 마커. */
  blockers: google.maps.LatLngLiteral[];
};

/**
 * 경로선 중간에 "노선 · 소요시간" 칩을 띄우는 오버레이.
 *
 * 칩은 React 가 그리고(토큰·아이콘 재사용), 위치와 표시 여부만 draw 시점에
 * 직접 계산한다. 줌아웃하면 픽셀 간격이 좁아져 자연히 뒤 순위부터 숨는다.
 */
export function RouteLabelLayer({
  map,
  overlayViewClass,
  latLngClass,
  labels,
  blockers,
}: Props) {
  const [container] = useState(() => {
    const el = document.createElement('div');
    el.className = 'absolute left-0 top-0';
    return el;
  });
  const nodesRef = useRef(new Map<string, HTMLElement>());
  const projectionRef = useRef<google.maps.MapCanvasProjection | null>(null);
  const dataRef = useRef({ labels, blockers });

  const layout = useCallback(() => {
    const projection = projectionRef.current;
    if (!projection) return;
    const bounds = map.getBounds();
    const { labels: current, blockers: blocked } = dataRef.current;

    const taken: Rect[] = [];
    for (const position of blocked) {
      const point = projection.fromLatLngToDivPixel(new latLngClass(position));
      if (!point) continue;
      taken.push({
        x: point.x - MARKER_RADIUS,
        y: point.y - MARKER_RADIUS,
        w: MARKER_RADIUS * 2,
        h: MARKER_RADIUS * 2,
      });
    }

    for (const label of [...current].sort((a, b) => b.priority - a.priority)) {
      const node = nodesRef.current.get(label.key);
      if (!node) continue;
      const point = projection.fromLatLngToDivPixel(new latLngClass(label.position));
      if (!point || (bounds && !bounds.contains(label.position))) {
        node.style.visibility = 'hidden';
        continue;
      }
      // 크기를 재려면 보여야 한다. display 대신 visibility 를 쓰는 이유.
      node.style.visibility = 'visible';
      node.style.transform = `translate(${point.x}px, ${point.y}px) translate(-50%, -50%)`;
      const rect: Rect = {
        x: point.x - node.offsetWidth / 2 - LABEL_GAP,
        y: point.y - node.offsetHeight / 2 - LABEL_GAP,
        w: node.offsetWidth + LABEL_GAP * 2,
        h: node.offsetHeight + LABEL_GAP * 2,
      };
      if (taken.some((t) => overlaps(t, rect))) {
        node.style.visibility = 'hidden';
        continue;
      }
      taken.push(rect);
    }
  }, [map, latLngClass]);

  useEffect(() => {
    dataRef.current = { labels, blockers };
    layout();
  }, [labels, blockers, layout]);

  useEffect(() => {
    const layer = new (class extends overlayViewClass {
      onAdd() {
        this.getPanes()?.floatPane.appendChild(container);
      }
      onRemove() {
        container.remove();
      }
      draw() {
        projectionRef.current = this.getProjection();
        layout();
      }
    })();
    layer.setMap(map);

    return () => {
      layer.setMap(null);
      projectionRef.current = null;
    };
  }, [map, overlayViewClass, container, layout]);

  return createPortal(
    labels.map((label) => {
      const Icon = label.icon;
      // w-max 가 없으면 폭 0 인 컨테이너에 맞춰 줄바꿈된다 (칩이 세로로 찢어지던 원인).
      return (
        <div
          key={label.key}
          ref={(el) => {
            if (el) nodesRef.current.set(label.key, el);
            else nodesRef.current.delete(label.key);
          }}
          className="pointer-events-none invisible absolute left-0 top-0 flex h-6 w-max max-w-[220px] items-center gap-1 whitespace-nowrap rounded-badge border border-hairline bg-card px-1.5 text-caption leading-none text-text tabular"
        >
          <Icon className="h-3 w-3 flex-none text-text-muted" strokeWidth={1.5} />
          {label.primary && <span className="min-w-0 truncate">{label.primary}</span>}
          <span className="flex-none">{label.primary ? `· ${label.secondary}` : label.secondary}</span>
        </div>
      );
    }),
    container,
  );
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
