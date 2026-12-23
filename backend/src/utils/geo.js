/**
 * Geographic utility functions for distance, bearing, and geofence evaluation.
 */

const EARTH_RADIUS_METERS = 6371000;

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Calculate Haversine distance between two coordinates in meters.
 */
function haversineDistanceMeters(lat1, lng1, lat2, lng2) {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

/**
 * Check if a coordinate is inside a circular geofence.
 */
function isInsideGeofence(lat, lng, geofence) {
  const distance = haversineDistanceMeters(
    lat,
    lng,
    geofence.center_lat,
    geofence.center_lng
  );
  return {
    inside: distance <= geofence.radius_meters,
    distanceMeters: Math.round(distance),
  };
}

/**
 * Calculate total distance (in kilometers) along an ordered array of { lat, lng } points.
 */
function calculateRouteDistanceKm(points) {
  if (!Array.isArray(points) || points.length < 2) return 0;
  let totalMeters = 0;
  for (let i = 1; i < points.length; i += 1) {
    totalMeters += haversineDistanceMeters(
      points[i - 1].lat,
      points[i - 1].lng,
      points[i].lat,
      points[i].lng
    );
  }
  return Number((totalMeters / 1000).toFixed(2));
}

module.exports = {
  haversineDistanceMeters,
  isInsideGeofence,
  calculateRouteDistanceKm,
};
