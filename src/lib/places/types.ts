// Google Places API (New) 응답 타입 (필요 필드만).
//   https://developers.google.com/maps/documentation/places/web-service/place-autocomplete-new

export type Prediction = {
  placeId: string;
  primary: string;   // "본다이 비치"
  secondary: string; // "Bondi Beach NSW, Australia"
};

/**
 * regularOpeningHours 중 화면에 쓰는 부분.
 * weekdayDescriptions 는 languageCode=ko 로 이미 번역돼 온다
 * ("월요일: 오전 9:00 ~ 오후 6:00"). 월요일부터 시작하는 7칸.
 */
export type OpeningHours = {
  weekdayDescriptions: string[];
};

export type PlaceReview = {
  id: string;             // 리뷰 리소스 이름 — 목록 key
  authorName: string;
  rating: number | null;
  text: string;
  relativeTime: string;   // "3개월 전" — 구글이 languageCode=ko 로 만들어 준다
};

/**
 * 편의정보. 참인 항목만 담는다 — "false(제공 안 함)" 와 "정보 없음" 을 화면에서
 * 똑같이 숨기므로 구분해 저장할 이유가 없다.
 */
export const AMENITY_KEYS = [
  'outdoorSeating',
  'reservable',
  'servesBreakfast',
  'servesLunch',
  'servesDinner',
  'goodForChildren',
  'allowsDogs',
  'restroom',
  'parking',
  'freeParking',
  'wheelchairAccessibleEntrance',
] as const;

export type AmenityKey = (typeof AMENITY_KEYS)[number];
export type Amenities = Partial<Record<AmenityKey, true>>;

/** 검색 → 저장 시점의 저렴한 FieldMask 로 얻는 값. */
export type PlaceBasics = {
  photoNames: string[];
  openingHours: OpeningHours | null;
  rating: number | null;
  userRatingCount: number | null;
};

/** 상세 화면 진입 시 장소당 1회만 받아오는 전체 필드. */
export type PlaceExtras = PlaceBasics & {
  currentOpeningHours: OpeningHours | null;
  editorialSummary: string | null;
  phone: string | null;
  websiteUri: string | null;
  priceLevel: string | null;
  amenities: Amenities;
  reviews: PlaceReview[];
};

export type PlaceDetails = PlaceBasics & {
  id: string;              // google_place_id
  displayName: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  primaryType: string | null;
  types: string[];
  photoName: string | null; // "places/{id}/photos/{ref}" — /api/places/photo?name=... 에 사용
};
