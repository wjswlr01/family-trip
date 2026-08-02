// Google Places API (New) 응답 타입 (필요 필드만).
//   https://developers.google.com/maps/documentation/places/web-service/place-autocomplete-new

export type Prediction = {
  placeId: string;
  primary: string;   // "본다이 비치"
  secondary: string; // "Bondi Beach NSW, Australia"
};

export type PlaceDetails = {
  id: string;              // google_place_id
  displayName: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  rating: number | null;
  userRatingCount: number | null;
  primaryType: string | null;
  types: string[];
  photoName: string | null; // "places/{id}/photos/{ref}" — /api/places/photo?name=... 에 사용
};
