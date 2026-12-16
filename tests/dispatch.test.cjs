const test = require("node:test");
const assert = require("node:assert/strict");

const {
  dispatch,
  nearest,
  SEVERITY,
  haversineKm,
} = require("../dispatch_logic");

const sampleData = {
  responders: [
    { id: "R1", name: "Nearest", lat: 17.45, lng: 78.38, available: true },
    { id: "R2", name: "Farther", lat: 17.50, lng: 78.45, available: true },
    { id: "R3", name: "Unavailable", lat: 17.451, lng: 78.381, available: false },
    { id: "R4", name: "Malformed", lat: "17.4", lng: 78.38, available: true },
  ],
  support_points: [
    { id: "S1", name: "Clinic", lat: 17.44, lng: 78.39, available: true },
  ],
  ambulances: [
    { id: "A1", name: "Ambulance", lat: 17.43, lng: 78.40, available: true },
  ],
};

test("haversine distance is zero for identical coordinates", () => {
  assert.equal(haversineKm(17.4, 78.4, 17.4, 78.4), 0);
});

test("haversine distance handles the international date line", () => {
  const distance = haversineKm(0, 179.9, 0, -179.9);
  assert.ok(distance > 20 && distance < 23);
});

test("haversine rejects invalid and non-finite coordinates", () => {
  for (const args of [
    [91, 0, 0, 0],
    [0, 181, 0, 0],
    [0, 0, NaN, 0],
    [0, 0, 0, Infinity],
    ["17.4", 0, 0, 0],
  ]) {
    assert.throws(() => haversineKm(...args), TypeError);
  }
});

test("nearest selects the closest valid available resource only", () => {
  const result = nearest(sampleData.responders, 17.449, 78.379);
  assert.equal(result.id, "R1");
  assert.equal(result.available, true);
  assert.ok(Number.isFinite(result.dist_km));
  assert.ok(result.dist_km >= 0);
});

test("nearest returns null when every resource is invalid or unavailable", () => {
  const result = nearest([
    { id: "off", available: false, lat: 17.4, lng: 78.4 },
    { id: "bad", available: true, lat: NaN, lng: 78.4 },
    null,
  ], 17.4, 78.4);
  assert.equal(result, null);
});

test("nearest rejects non-array resource collections", () => {
  assert.throws(() => nearest({}, 17.4, 78.4), TypeError);
});

test("minor dispatch requires responder and support point but not ambulance", () => {
  const result = dispatch(sampleData, {
    lat: 17.449,
    lng: 78.379,
    severity: SEVERITY.MINOR,
  });
  assert.equal(result.status, "complete");
  assert.equal(result.responder.id, "R1");
  assert.equal(result.support_point.id, "S1");
  assert.equal(result.ambulance, null);
  assert.deepEqual(result.unavailable_resources, []);
});

test("moderate dispatch requires responder, support point, and ambulance", () => {
  const result = dispatch(sampleData, {
    lat: 17.449,
    lng: 78.379,
    severity: SEVERITY.MODERATE,
  });
  assert.equal(result.status, "complete");
  assert.deepEqual(result.unavailable_resources, []);
  assert.equal(result.ambulance.id, "A1");
});

test("critical dispatch requires responder and ambulance, not support point", () => {
  const result = dispatch(sampleData, {
    lat: 17.449,
    lng: 78.379,
    severity: SEVERITY.CRITICAL,
  });
  assert.equal(result.status, "complete");
  assert.equal(result.support_point, null);
  assert.deepEqual(result.unavailable_resources, []);
});

test("no available responder produces an explicit partial dispatch", () => {
  const result = dispatch({
    ...sampleData,
    responders: [],
  }, {
    lat: 17.449,
    lng: 78.379,
    severity: SEVERITY.CRITICAL,
  });
  assert.equal(result.status, "partial");
  assert.equal(result.responder, null);
  assert.deepEqual(result.unavailable_resources, ["responder"]);
});

test("missing ambulance in critical dispatch is reported explicitly", () => {
  const result = dispatch({
    ...sampleData,
    ambulances: [],
  }, {
    lat: 17.449,
    lng: 78.379,
    severity: SEVERITY.CRITICAL,
  });
  assert.equal(result.status, "partial");
  assert.deepEqual(result.unavailable_resources, ["ambulance"]);
});

test("dispatch rejects invalid emergency object, coordinates, and severity", () => {
  assert.throws(() => dispatch(sampleData, null), TypeError);
  assert.throws(() => dispatch(sampleData, { lat: 91, lng: 78, severity: SEVERITY.MINOR }), TypeError);
  assert.throws(() => dispatch(sampleData, { lat: 17, lng: 78, severity: "critical" }), TypeError);
  assert.throws(() => dispatch(null, { lat: 17, lng: 78, severity: SEVERITY.MINOR }), TypeError);
});

test("dispatch treats absent resource arrays as empty and reports missing resources", () => {
  const result = dispatch({}, {
    lat: 17.4,
    lng: 78.4,
    severity: SEVERITY.CRITICAL,
  });
  assert.equal(result.status, "partial");
  assert.deepEqual(result.unavailable_resources, ["responder", "ambulance"]);
});

test("dispatch rejects malformed resource collections", () => {
  assert.throws(
    () => dispatch({ responders: {}, support_points: [], ambulances: [] }, {
      lat: 17.4,
      lng: 78.4,
      severity: SEVERITY.MINOR,
    }),
    TypeError,
  );
});
