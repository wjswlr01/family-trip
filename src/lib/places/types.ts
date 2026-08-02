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

/** 상세 화면에서 쓰는 값 — 이미 저장된 장소는 1회 조회로 채운다. */
export type PlaceExtras = {
  photoNames: string[];
  openingHours: OpeningHours | null;
  rating: number | null;
  userRatingCount: number | null;
};

export type PlaceDetails = PlaceExtras & {
  id: string;              // google_place_id
  displayName: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  primaryType: string | null;
  types: string[];
  photoName: string | null; // "places/{id}/photos/{ref}" — /api/places/photo?name=... 에 사용
};
