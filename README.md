# RapidAid Network

**A prototype for selecting nearby emergency-response resources from supplied location records.**

RapidAid currently contains a small Node.js dispatch-decision module. It accepts an emergency location, a severity level, and caller-supplied responder/support-point/ambulance records, then selects the nearest available valid resource by straight-line distance.

It does not connect to live responders, reserve vehicles, calculate road routes, contact emergency services, or guarantee assistance.

## Current functionality

- Haversine straight-line distance calculations with geographic coordinate validation.
- Nearest available responder selection.
- Severity-based resource requirements:
  - Minor: responder + support point.
  - Moderate: responder + support point + ambulance.
  - Critical: responder + ambulance.
- Validation of emergency coordinates and severity.
- Filtering of unavailable or malformed resource records.
- Explicit `complete` or `partial` result status.
- `unavailable_resources` identifies required assets that were not found.

## Dispatch result

A complete result has `status: "complete"`. When a required resource cannot be selected, the result is `status: "partial"` and lists its role in `unavailable_resources`. A caller must not treat a partial result as a successful dispatch.

Resource records must supply numeric latitude/longitude within geographic bounds and `available: true`.

## Run tests

Requires Node.js 18 or newer.

```bash
npm test
```

The test suite covers geographic edge cases, malformed inputs, unavailable resources, all three severity levels, and partial-dispatch results. GitHub Actions runs the suite on pushes and pull requests targeting `main` or `unified`.

## Use as a library

```javascript
const { dispatch, SEVERITY } = require("./dispatch_logic");

const result = dispatch(
  {
    responders: [
      { id: "R-1", lat: 17.45, lng: 78.38, available: true }
    ],
    support_points: [],
    ambulances: []
  },
  {
    lat: 17.449,
    lng: 78.379,
    severity: SEVERITY.CRITICAL
  }
);

console.log(result.status);
console.log(result.unavailable_resources);
```

## Safety and deployment boundaries

- Straight-line distance is not a road ETA and does not account for traffic, road closures, access, or travel mode.
- Resource availability is only as accurate as the input data supplied by the caller.
- The module does not authenticate responders or verify training, equipment, service status, or location freshness.
- A `complete` result means the required records were selected from the supplied data. It does not mean a real dispatch was sent or accepted.
- Do not rely on this prototype to coordinate real emergencies. Use established local emergency services.

## Next development stage

1. Define freshness timestamps and source provenance for resource locations.
2. Integrate a verified routing provider before displaying ETAs.
3. Add authenticated responder availability and explicit acknowledgement states.
4. Add audit logging, privacy controls, and failure escalation.
5. Run field validation and safety review before any operational use.

## License

MIT.
