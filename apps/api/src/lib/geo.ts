const EARTH_RADIUS_M = 6_371_000;

const toRad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance between two points in meters (haversine formula). */
export function distanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/** Check-ins farther than this from the job address are flagged as off site. */
export const ON_SITE_RADIUS_M = 250;

/** Readable distance for reports: whole meters under 1 km, otherwise km with one decimal (whole km past 100 km). */
export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return "unknown distance";
  const m = Math.round(meters);
  if (m < 1000) return `${m} m`;
  const km = m / 1000;
  return km < 100 ? `${km.toFixed(1).replace(/\.0$/, "")} km` : `${Math.round(km)} km`;
}
