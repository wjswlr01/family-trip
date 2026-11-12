import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { placePhotoNames } from './api';

/**
 * 만료된 photo name 을 새 이름으로 바꾼다.
 *
 * Places (New) 의 photo name 은 영구 식별자가 아니다 — 캐시가 금지돼 있고 며칠 지나면
 * 만료돼 media 요청이 400 INVALID_ARGUMENT ("The photo resource in the request is
 * invalid") 로 떨어진다. 그런데 places.photo_ref / photo_refs 는 저장 시점의 이름을
 * 그대로 들고 있으니, 만료되면 그 장소 사진이 전부 깨진다.
 *
 * 그래서 프록시가 만료 응답을 받으면 여기서 Place Details(photos 만) 를 다시 조회해
 * 같은 google_place_id 의 places 행을 전부 갱신하고, 옛 이름이 있던 자리의 새 이름을
 * 돌려준다.
 *
 * 중복 갱신 방지는 두 겹이다.
 *  - 같은 프로세스: 캐러셀이 사진 10장을 한꺼번에 요청하면 10건이 동시에 만료된다.
 *    진행 중인 갱신을 google_place_id 로 공유해 Place Details 는 1회만 부른다.
 *  - 프로세스 간(서버리스 인스턴스 여러 개): places.photos_refreshed_at 이
 *    REFRESH_COOLDOWN_MS 안이면 다시 조회하지 않고 이미 저장된 새 이름을 쓴다.
 */

const REFRESH_COOLDOWN_MS = 30 * 60 * 1000;

type RefreshResult = { oldRefs: string[]; newRefs: string[] };

const inflight = new Map<string, Promise<RefreshResult | null>>();
const recent = new Map<string, { at: number; result: RefreshResult }>();

type PlacePhotoRow = {
  photo_ref: string | null;
  photo_refs: string[] | null;
  photos_refreshed_at: string | null;
};

/** "places/{ID}/photos/{PHOTO}" → ID */
function googlePlaceIdOf(photoName: string): string | null {
  return /^places\/([A-Za-z0-9_-]+)\/photos\//.exec(photoName)?.[1] ?? null;
}

function refsOf(row: PlacePhotoRow): string[] {
  if (row.photo_refs?.length) return row.photo_refs;
  return row.photo_ref ? [row.photo_ref] : [];
}

/** 옛 이름이 있던 자리의 새 이름. 자리를 모르면 대표 사진. */
function pick(result: RefreshResult, oldName: string): string | null {
  const i = result.oldRefs.indexOf(oldName);
  const next = (i >= 0 ? result.newRefs[i] : undefined) ?? result.newRefs[0] ?? null;
  // 새 목록에도 같은 이름이 있으면 만료가 아니라 다른 문제다 — 다시 받아도 소용없다.
  return next === oldName ? null : next;
}

/**
 * oldName 을 대신할 새 photo name. 대신할 사진이 없거나 갱신에 실패하면 null.
 * supabase 는 places 를 읽고 쓸 수 있는 클라이언트 (프록시에서는 요청자 세션).
 */
export async function refreshPhotoName(
  supabase: SupabaseClient,
  oldName: string,
  referer: string,
): Promise<string | null> {
  const googlePlaceId = googlePlaceIdOf(oldName);
  if (!googlePlaceId) return null;

  const cached = recent.get(googlePlaceId);
  if (cached && Date.now() - cached.at < REFRESH_COOLDOWN_MS) return pick(cached.result, oldName);

  let job = inflight.get(googlePlaceId);
  if (!job) {
    job = refresh(supabase, googlePlaceId, referer).finally(() => inflight.delete(googlePlaceId));
    inflight.set(googlePlaceId, job);
  }
  const result = await job;
  return result ? pick(result, oldName) : null;
}

async function refresh(
  supabase: SupabaseClient,
  googlePlaceId: string,
  referer: string,
): Promise<RefreshResult | null> {
  const { data, error } = await supabase
    .from('places')
    .select('photo_ref, photo_refs, photos_refreshed_at')
    .eq('google_place_id', googlePlaceId);
  const rows = (data ?? []) as PlacePhotoRow[];
  if (error || rows.length === 0) return null;

  // 다른 인스턴스가 방금 갱신했다면 그 결과를 쓴다. 옛 이름의 자리는 이미 알 수 없으니
  // pick 은 대표 사진으로 떨어진다.
  const lastRefreshed = Math.max(
    ...rows.map((r) => (r.photos_refreshed_at ? Date.parse(r.photos_refreshed_at) : 0)),
  );
  if (Date.now() - lastRefreshed < REFRESH_COOLDOWN_MS) {
    return { oldRefs: [], newRefs: refsOf(rows[0]) };
  }

  const oldRefs = refsOf(rows[0]);
  let newRefs: string[];
  try {
    newRefs = await placePhotoNames(googlePlaceId, referer);
  } catch {
    return null;
  }

  const { error: updateError } = await supabase
    .from('places')
    .update({
      photo_ref: newRefs[0] ?? null,
      photo_refs: newRefs,
      photos_refreshed_at: new Date().toISOString(),
    })
    .eq('google_place_id', googlePlaceId);
  // 저장에 실패해도 이번 응답은 새 이름으로 줄 수 있다. 쿨다운은 메모리로라도 건다 —
  // 안 그러면 저장이 계속 실패하는 동안 사진 요청마다 Place Details 를 부른다.
  if (updateError) console.error('[places/photo] photo refs 저장 실패:', updateError.message);

  const result = { oldRefs, newRefs };
  recent.set(googlePlaceId, { at: Date.now(), result });
  return result;
}
