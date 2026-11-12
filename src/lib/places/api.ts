// Google Places API (New) 클라이언트 함수.
// 브라우저에서 NEXT_PUBLIC_GOOGLE_MAPS_API_KEY 로 직접 호출.
// (HTTP referrer 제한이 걸린 브라우저 키를 사용 — 서버 프록시가 아님)

import { requireGoogleMapsKey } from '@/lib/env';
import type { SessionToken } from './session';
import type { Amenities, PlaceBasics, PlaceDetails, PlaceExtras, PlaceReview, Prediction } from './types';
export type {
  Prediction,
  PlaceDetails,
  PlaceBasics,
  PlaceExtras,
  PlaceReview,
  Amenities,
  AmenityKey,
  OpeningHours,
} from './types';
export { AMENITY_KEYS } from './types';

/**
 * placeExtras 가 채우는 필드 집합의 버전.
 * FieldMask 를 넓힐 때 이 숫자를 올리면 이미 저장된 장소도 상세 진입 시
 * 1회 재동기화된다 (places.details_version 과 비교).
 */
export const DETAILS_VERSION = 1;

const MAX_PHOTOS = 10;
const MAX_REVIEWS = 5;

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

/**
 * Place Details — 검색으로 들어왔다면 세션 하나당 정확히 1회 호출하고 세션을 끝낸다.
 * 지도 POI 를 눌러 들어온 경우처럼 자동완성 세션이 없으면 토큰을 붙이지 않는다 —
 * 빈 세션 토큰을 붙이면 자동완성 0회짜리 세션으로 잡혀 과금 단위만 흐려진다.
 */
export async function placeDetails(
  placeId: string,
  sessionToken?: SessionToken,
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
    'regularOpeningHours',
  ].join(',');

  const url =
    `${DETAILS_URL(placeId)}?languageCode=${LANG}&regionCode=${REGION}` +
    (sessionToken ? `&sessionToken=${encodeURIComponent(sessionToken)}` : '');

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
  const basics = readBasics(body);
  return {
    id: body.id,
    displayName: body.displayName?.text ?? '',
    formattedAddress: body.formattedAddress ?? '',
    lat: body.location?.latitude ?? 0,
    lng: body.location?.longitude ?? 0,
    primaryType: body.primaryType ?? null,
    types: body.types ?? [],
    photoName: basics.photoNames[0] ?? null,
    ...basics,
  };
}

/**
 * 상세 화면용 전체 필드. 리뷰·편의정보가 들어가 요금 티어가 위(Enterprise + Atmosphere)라
 * **장소당 딱 한 번만** 호출한다 — places.details_version 이 이를 막는다.
 * 저장 시점의 placeDetails 는 일부러 이 필드들을 요청하지 않는다 (상세를 안 여는
 * 장소까지 비싼 티어로 조회할 이유가 없다).
 *
 * autocomplete 세션과 무관한 단독 조회라 sessionToken 을 붙이지 않는다 —
 * 붙이면 열려 있지도 않은 세션을 참조해 과금 단위만 흐려진다.
 */
export async function placeExtras(placeId: string, signal?: AbortSignal): Promise<PlaceExtras> {
  const key = requireGoogleMapsKey();
  const url = `${DETAILS_URL(placeId)}?languageCode=${LANG}&regionCode=${REGION}`;

  const fieldMask = [
    'photos',
    'rating',
    'userRatingCount',
    'regularOpeningHours',
    'currentOpeningHours',
    'reviews',
    'editorialSummary',
    'nationalPhoneNumber',
    'websiteUri',
    'priceLevel',
    'outdoorSeating',
    'reservable',
    'servesBreakfast',
    'servesLunch',
    'servesDinner',
    'goodForChildren',
    'allowsDogs',
    'restroom',
    'parkingOptions',
    'accessibilityOptions.wheelchairAccessibleEntrance',
  ].join(',');

  const res = await fetch(url, {
    method: 'GET',
    signal,
    headers: {
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': fieldMask,
    },
  });

  if (!res.ok) {
    throw new Error(`place extras failed: ${res.status}`);
  }

  const body = (await res.json()) as RawPlaceDetails;
  return {
    ...readBasics(body),
    currentOpeningHours: readHours(body.currentOpeningHours?.weekdayDescriptions),
    editorialSummary: body.editorialSummary?.text?.trim() || null,
    phone: body.nationalPhoneNumber?.trim() || null,
    websiteUri: body.websiteUri?.trim() || null,
    priceLevel:
      body.priceLevel && body.priceLevel !== 'PRICE_LEVEL_UNSPECIFIED' ? body.priceLevel : null,
    amenities: readAmenities(body),
    reviews: readReviews(body),
  };
}

/**
 * 사진 이름만 다시 받는다 — 만료된 photo name 을 갈아 끼울 때 (/api/places/photo).
 * FieldMask 가 photos 하나라 Place Details 중 가장 싼 티어(IDs Only)로 잡힌다.
 *
 * 서버에서 부르므로 referer 를 받는다. 브라우저 키라 Referer 가 비면 403 이다 (referer.ts).
 */
export async function placePhotoNames(placeId: string, referer: string): Promise<string[]> {
  const key = requireGoogleMapsKey();
  const res = await fetch(DETAILS_URL(placeId), {
    method: 'GET',
    headers: {
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'photos',
      Referer: referer,
    },
  });

  if (!res.ok) {
    throw new Error(`place photos failed: ${res.status}`);
  }

  const body = (await res.json()) as RawPlaceDetails;
  return readBasics(body).photoNames;
}

function readBasics(body: RawPlaceDetails): PlaceBasics {
  return {
    photoNames: (body.photos ?? [])
      .map((p) => p.name)
      .filter((n): n is string => !!n)
      .slice(0, MAX_PHOTOS),
    openingHours: readHours(body.regularOpeningHours?.weekdayDescriptions),
    rating: typeof body.rating === 'number' ? body.rating : null,
    userRatingCount: typeof body.userRatingCount === 'number' ? body.userRatingCount : null,
  };
}

function readHours(descriptions: string[] | undefined) {
  return descriptions && descriptions.length > 0 ? { weekdayDescriptions: descriptions } : null;
}

function readAmenities(body: RawPlaceDetails): Amenities {
  const parking = body.parkingOptions ?? {};
  const freeParking = !!(
    parking.freeParkingLot ||
    parking.freeStreetParking ||
    parking.freeGarageParking
  );
  const anyParking = freeParking || Object.values(parking).some(Boolean);

  const flags: Record<string, boolean | undefined> = {
    outdoorSeating: body.outdoorSeating,
    reservable: body.reservable,
    servesBreakfast: body.servesBreakfast,
    servesLunch: body.servesLunch,
    servesDinner: body.servesDinner,
    goodForChildren: body.goodForChildren,
    allowsDogs: body.allowsDogs,
    restroom: body.restroom,
    parking: anyParking,
    freeParking,
    wheelchairAccessibleEntrance: body.accessibilityOptions?.wheelchairAccessibleEntrance,
  };

  const amenities: Amenities = {};
  for (const [key, value] of Object.entries(flags)) {
    if (value) amenities[key as keyof Amenities] = true;
  }
  return amenities;
}

function readReviews(body: RawPlaceDetails): PlaceReview[] {
  return (body.reviews ?? [])
    .map((r, i) => ({
      id: r.name ?? `review-${i}`,
      authorName: r.authorAttribution?.displayName?.trim() || '구글 사용자',
      rating: typeof r.rating === 'number' ? r.rating : null,
      text: (r.text?.text ?? r.originalText?.text ?? '').trim(),
      relativeTime: r.relativePublishTimeDescription ?? '',
    }))
    .filter((r) => r.text.length > 0)
    .slice(0, MAX_REVIEWS);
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
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  currentOpeningHours?: { weekdayDescriptions?: string[] };
  editorialSummary?: { text?: string };
  nationalPhoneNumber?: string;
  websiteUri?: string;
  priceLevel?: string;
  outdoorSeating?: boolean;
  reservable?: boolean;
  servesBreakfast?: boolean;
  servesLunch?: boolean;
  servesDinner?: boolean;
  goodForChildren?: boolean;
  allowsDogs?: boolean;
  restroom?: boolean;
  parkingOptions?: {
    freeParkingLot?: boolean;
    paidParkingLot?: boolean;
    freeStreetParking?: boolean;
    paidStreetParking?: boolean;
    valetParking?: boolean;
    freeGarageParking?: boolean;
    paidGarageParking?: boolean;
  };
  accessibilityOptions?: { wheelchairAccessibleEntrance?: boolean };
  reviews?: RawReview[];
};
type RawReview = {
  name?: string;
  rating?: number;
  relativePublishTimeDescription?: string;
  text?: { text?: string };
  originalText?: { text?: string };
  authorAttribution?: { displayName?: string };
};
