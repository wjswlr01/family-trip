// Google Places API (New) 클라이언트 함수.
// 브라우저에서 NEXT_PUBLIC_GOOGLE_MAPS_API_KEY 로 직접 호출.
// (HTTP referrer 제한이 걸린 브라우저 키를 사용 — 서버 프록시가 아님)

import { requireGoogleMapsKey } from '@/lib/env';
import type { SessionToken } from './session';
import type { Prediction, PlaceDetails } from './types';
export type { Prediction, PlaceDetails } from './types';

// 시드니 중심 + 50km 반경 — SPEC 이 지정한 locationBias
const SYDNEY_BIAS = {
  circle: {
    center: { latitude: -33.8688, longitude: 151.2093 },
    radius: 50_000,
  },
} as const;

const LANG = 'ko';
const REGION = 'AU';

const AUTOCOMPLETE_URL = 'https://places.googleapis.com/v1/places:autocomplete';
const DETAILS_URL = (placeId: string) =>
  `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`;

/** Autocomplete — 세션 내 여러 번 호출된다. */
export async function autocomplete(
  input: string,
  sessionToken: SessionToken,
  signal?: AbortSignal,
): Promise<Prediction[]> {
  if (!input.trim()) return [];
  const key = requireGoogleMapsKey();

  const res = await fetch(AUTOCOMPLETE_URL, {
    method: 'POST',
    signal,
    headers: {
      'content-type': 'application/json',
      'X-Goog-Api-Key': key,
    },
    body: JSON.stringify({
      input,
      sessionToken,
      languageCode: LANG,
      regionCode: REGION,
      locationBias: SYDNEY_BIAS,
      includeQueryPredictions: false,
    }),
  });

  if (!res.ok) {
    throw new Error(`places autocomplete failed: ${res.status}`);
  }

  const body = (await res.json()) as { suggestions?: RawSuggestion[] };
  return (body.suggestions ?? [])
    .map((s) => s.placePrediction)
    .filter((p): p is RawPrediction => !!p)
    .map((p) => ({
      placeId: p.placeId,
      primary: p.structuredFormat?.mainText?.text ?? p.text?.text ?? '',
      secondary: p.structuredFormat?.secondaryText?.text ?? '',
    }));
}

/** Place Details — 세션 하나당 정확히 1회 호출. 이후 세션 종료. */
export async function placeDetails(
  placeId: string,
  sessionToken: SessionToken,
  signal?: AbortSignal,
): Promise<PlaceDetails> {
  const key = requireGoogleMapsKey();

  const fieldMask = [
    'id',
    'displayName',
    'formattedAddress',
    'location',
    'rating',
    'userRatingCount',
    'photos',
    'primaryType',
    'types',
  ].join(',');

  const url = `${DETAILS_URL(placeId)}?languageCode=${LANG}&regionCode=${REGION}&sessionToken=${encodeURIComponent(sessionToken)}`;

  const res = await fetch(url, {
    method: 'GET',
    signal,
    headers: {
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': fieldMask,
    },
  });

  if (!res.ok) {
    throw new Error(`place details failed: ${res.status}`);
  }

  const body = (await res.json()) as RawPlaceDetails;
  return {
    id: body.id,
    displayName: body.displayName?.text ?? '',
    formattedAddress: body.formattedAddress ?? '',
    lat: body.location?.latitude ?? 0,
    lng: body.location?.longitude ?? 0,
    rating: typeof body.rating === 'number' ? body.rating : null,
    userRatingCount: typeof body.userRatingCount === 'number' ? body.userRatingCount : null,
    primaryType: body.primaryType ?? null,
    types: body.types ?? [],
    photoName: body.photos?.[0]?.name ?? null,
  };
}

/** primaryType/types 로부터 우리 카테고리(맛집/카페/명소/기타) 유추. */
export function guessCategory(details: PlaceDetails): 'food' | 'cafe' | 'sight' | 'etc' {
  const bag = new Set([details.primaryType ?? '', ...(details.types ?? [])]);
  if (bag.has('cafe') || bag.has('coffee_shop') || bag.has('bakery')) return 'cafe';
  if (bag.has('restaurant') || bag.has('meal_takeaway') || bag.has('meal_delivery') || bag.has('food')) return 'food';
  if (
    bag.has('tourist_attraction') ||
    bag.has('museum') ||
    bag.has('park') ||
    bag.has('art_gallery') ||
    bag.has('zoo') ||
    bag.has('aquarium') ||
    bag.has('landmark')
  )
    return 'sight';
  return 'etc';
}

// -------- raw response shapes (kept private) --------
type RawSuggestion = { placePrediction?: RawPrediction };
type RawPrediction = {
  placeId: string;
  text?: { text?: string };
  structuredFormat?: {
    mainText?: { text?: string };
    secondaryText?: { text?: string };
  };
};
type RawPlaceDetails = {
  id: string;
  displayName?: { text?: string; languageCode?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  rating?: number;
  userRatingCount?: number;
  primaryType?: string;
  types?: string[];
  photos?: { name?: string }[];
};
