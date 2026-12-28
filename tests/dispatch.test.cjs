const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { dispatch, SEVERITY, haversineKm } = require('../dispatch_logic.js');

const sampleData = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'responders.json'), 'utf8')
);

test('haversineKm returns 0 for identical coordinates and realistic distance across Hyderabad', () => {
  assert.equal(haversineKm(17.4486, 78.3762, 17.4486, 78.3762), 0);
  const km = haversineKm(17.4486, 78.3762, 17.4374, 78.4487);
  assert.ok(km > 7 && km < 9, `expected ~7.8 km, got ${km}`);
});

test('MINOR severity dispatches nearest available responder and support point without ambulance', () => {
  const res = dispatch(sampleData, { lat: 17.446, lng: 78.379, severity: SEVERITY.MINOR });
  assert.equal(res.severity, SEVERITY.MINOR);
  assert.equal(res.responder.id, 'R001');
  assert.equal(res.support_point.id, 'SP001');
  assert.equal(res.ambulance, null);
});

test('MODERATE severity dispatches responder, support point, and nearest available ambulance', () => {
  const res = dispatch(sampleData, { lat: 17.432, lng: 78.409, severity: SEVERITY.MODERATE });
  assert.equal(res.severity, SEVERITY.MODERATE);
  // R003 is at (17.4314, 78.4081) but unavailable — must be skipped.
  assert.notEqual(res.responder.id, 'R003');
  assert.equal(res.responder.available, true);
  assert.ok(res.support_point);
  assert.equal(res.ambulance.id, 'A001');
});

test('CRITICAL severity dispatches responder and ambulance directly without support point', () => {
  const res = dispatch(sampleData, { lat: 17.439, lng: 78.495, severity: SEVERITY.CRITICAL });
  assert.equal(res.severity, SEVERITY.CRITICAL);
  assert.equal(res.responder.id, 'R002');
  assert.equal(res.support_point, null);
  assert.equal(res.ambulance.id, 'A002');
});

test('dispatch handles all-unavailable pools gracefully by returning nulls', () => {
  const emptyPool = {
    responders: [{ id: 'R9', lat: 0, lng: 0, available: false }],
    support_points: [],
    ambulances: [{ id: 'A9', lat: 0, lng: 0, available: false }],
  };
  const res = dispatch(emptyPool, { lat: 0, lng: 0, severity: SEVERITY.MODERATE });
  assert.equal(res.responder, null);
  assert.equal(res.support_point, null);
  assert.equal(res.ambulance, null);
});

test('unknown severity leaves all assignments null', () => {
  const res = dispatch(sampleData, { lat: 17.44, lng: 78.38, severity: 99 });
  assert.equal(res.responder, null);
  assert.equal(res.support_point, null);
  assert.equal(res.ambulance, null);
});
