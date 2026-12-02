const EARTH_RADIUS_M = 6_371_000;
const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Same haversine formula as the API, so the phone can show distance offline. */
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export const ON_SITE_RADIUS_M = 250;

/**
 * Human-friendly distance for check-in labels: whole meters under 1 km,
 * one decimal in km up to 100 km, whole km beyond that.
 */
export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "—";
  const m = Math.round(meters);
  if (m < 1000) return m + " m";
  const km = m / 1000;
  return km < 100 ? km.toFixed(1).replace(/\.0$/, "") + " km" : Math.round(km) + " km";
}
