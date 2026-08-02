/** 장소 이미지 URL — 프록시 라우트를 거쳐 API 키를 URL 에 싣지 않는다. */

export function photoUrl(photoName: string, width: number): string {
  return `/api/places/photo?name=${encodeURIComponent(photoName)}&w=${width}`;
}

/** 구글에 사진이 없는 장소의 대표 이미지. */
export function staticMapUrl(lat: number, lng: number): string {
  return `/api/places/staticmap?lat=${lat}&lng=${lng}`;
}
