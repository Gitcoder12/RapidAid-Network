/**
 * RapidAid Network — Dispatch Decision Logic
 *
 * This module ranks supplied resource records by straight-line distance.
 * It does not contact responders, reserve assets, route vehicles, or ensure
 * that a real-world emergency response will occur.
 */

const SEVERITY = Object.freeze({ MINOR: 1, MODERATE: 2, CRITICAL: 3 });
const EARTH_RADIUS_KM = 6371;

function isValidCoordinate(value, minimum, maximum) {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= minimum &&
    value <= maximum;
}

function validateCoordinates(lat, lng, label = "coordinates") {
  if (!isValidCoordinate(lat, -90, 90)) {
    throw new TypeError(`${label} latitude must be a finite number between -90 and 90`);
  }
  if (!isValidCoordinate(lng, -180, 180)) {
    throw new TypeError(`${label} longitude must be a finite number between -180 and 180`);
  }
}

function haversineKm(lat1, lng1, lat2, lng2) {
  validateCoordinates(lat1, lng1, "origin");
  validateCoordinates(lat2, lng2, "destination");

  const radians = degrees => degrees * Math.PI / 180;
  const dLat = radians(lat2 - lat1);
  const dLng = radians(lng2 - lng1);
  const originLat = radians(lat1);
  const destinationLat = radians(lat2);

  const rawA =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(originLat) * Math.cos(destinationLat) *
      Math.sin(dLng / 2) ** 2;
  const a = Math.min(1, Math.max(0, rawA));

  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function nearest(list, lat, lng) {
  validateCoordinates(lat, lng, "emergency");
  if (!Array.isArray(list)) {
    throw new TypeError("resource collection must be an array");
  }

  let best = null;
  for (const resource of list) {
    if (!resource || typeof resource !== "object" || Array.isArray(resource)) continue;
    if (resource.available !== true) continue;
    if (!isValidCoordinate(resource.lat, -90, 90)) continue;
    if (!isValidCoordinate(resource.lng, -180, 180)) continue;

    const distKm = haversineKm(lat, lng, resource.lat, resource.lng);
    if (!best || distKm < best.dist_km) {
      best = { ...resource, dist_km: distKm };
    }
  }
  return best;
}

function dispatch(data, emergency) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new TypeError("dispatch data must be an object");
  }
  if (!emergency || typeof emergency !== "object" || Array.isArray(emergency)) {
    throw new TypeError("emergency must be an object");
  }

  const { lat, lng, severity } = emergency;
  validateCoordinates(lat, lng, "emergency");
  if (![SEVERITY.MINOR, SEVERITY.MODERATE, SEVERITY.CRITICAL].includes(severity)) {
    throw new TypeError("severity must be MINOR, MODERATE, or CRITICAL");
  }

  const responders = data.responders ?? [];
  const supportPoints = data.support_points ?? [];
  const ambulances = data.ambulances ?? [];

  const response = {
    severity,
    status: "complete",
    responder: null,
    support_point: null,
    ambulance: null,
    unavailable_resources: [],
  };

  const requirements = {
    [SEVERITY.MINOR]: ["responder", "support_point"],
    [SEVERITY.MODERATE]: ["responder", "support_point", "ambulance"],
    [SEVERITY.CRITICAL]: ["responder", "ambulance"],
  };

  response.responder = nearest(responders, lat, lng);
  if (severity !== SEVERITY.CRITICAL) {
    response.support_point = nearest(supportPoints, lat, lng);
  }
  if (severity !== SEVERITY.MINOR) {
    response.ambulance = nearest(ambulances, lat, lng);
  }

  const resources = {
    responder: response.responder,
    support_point: response.support_point,
    ambulance: response.ambulance,
  };

  response.unavailable_resources = requirements[severity].filter(
    resource => resources[resource] === null
  );
  if (response.unavailable_resources.length > 0) {
    response.status = "partial";
  }

  return response;
}

module.exports = {
  dispatch,
  nearest,
  SEVERITY,
  haversineKm,
  isValidCoordinate,
};
