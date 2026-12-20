// Lantern Post route planning helpers.
// Pure, dependency-free navigation math for flat game-world coordinates.
// Coordinates are { x, y } in metres unless a function says otherwise.
// Angles are degrees clockwise from north (+y), speeds are metres/second,
// fuel is measured in abstract "pouches" burned per second of flight.

(function (global) {
  'use strict';

  var CONSTANTS = Object.freeze({
    EARTH_RADIUS_M: 6371000,
    DEG_TO_RAD: Math.PI / 180,
    RAD_TO_DEG: 180 / Math.PI,
    KNOTS_PER_MS: 1.943844,
    MS_PER_KNOT: 0.514444,
    CRUISE_SPEED_MS: 28,
    CLIMB_SPEED_MS: 18,
    APPROACH_SPEED_MS: 14,
    STALL_SPEED_MS: 9,
    MAX_BANK_DEG: 35,
    COMFORT_BANK_DEG: 18,
    FUEL_BURN_CRUISE: 0.012,
    FUEL_BURN_CLIMB: 0.02,
    FUEL_BURN_IDLE: 0.004,
    FUEL_RESERVE_POUCHES: 1.5,
    GATE_CAPTURE_RADIUS_M: 90,
    GATE_PERFECT_RADIUS_M: 28,
    RUNWAY_LENGTH_M: 420,
    RUNWAY_WIDTH_M: 36,
    TOUCHDOWN_IDEAL_MS: 12,
    MAX_SAFE_SINK_MS: 3.2,
    WIND_LIMIT_MS: 16
  });

  function clamp(value, min, max) {
    if (!isFinite(value)) return min;
    return Math.min(max, Math.max(min, value));
  }

  function lerp(a, b, t) {
    return a + (b - a) * clamp(t, 0, 1);
  }

  function toRad(deg) { return deg * CONSTANTS.DEG_TO_RAD; }
  function toDeg(rad) { return rad * CONSTANTS.RAD_TO_DEG; }

  // Wrap any angle into [0, 360).
  function normalizeBearing(deg) {
    var wrapped = deg % 360;
    return wrapped < 0 ? wrapped + 360 : wrapped;
  }

  // Smallest signed turn from one bearing to another, in (-180, 180].
  // Positive means turn right (clockwise).
  function bearingDelta(fromDeg, toDegValue) {
    var delta = normalizeBearing(toDegValue - fromDeg);
    return delta > 180 ? delta - 360 : delta;
  }

  function isPoint(p) {
    return !!p && isFinite(p.x) && isFinite(p.y);
  }

  function assertPoint(p, name) {
    if (!isPoint(p)) throw new TypeError(name + ' must be a finite {x, y} point');
  }

  // Flat-world distance. The name mirrors haversine intent (great-circle
  // style separation) but the lantern world is a plane, so this is the
  // exact Euclidean separation with a stable hypot implementation.
  function distance(a, b) {
    assertPoint(a, 'a');
    assertPoint(b, 'b');
    return Math.hypot(b.x - a.x, b.y - a.y);
  }

  // True haversine for lat/lon inputs, kept for map exports and tests.
  // Points are { lat, lon } in degrees; result is metres.
  function haversineDistance(a, b) {
    var dLat = toRad(b.lat - a.lat);
    var dLon = toRad(b.lon - a.lon);
    var lat1 = toRad(a.lat);
    var lat2 = toRad(b.lat);
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * CONSTANTS.EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  // Bearing from a to b, degrees clockwise from north.
  function bearing(a, b) {
    assertPoint(a, 'a');
    assertPoint(b, 'b');
    return normalizeBearing(toDeg(Math.atan2(b.x - a.x, b.y - a.y)));
  }

  // Initial great-circle bearing for { lat, lon } points.
  function haversineBearing(a, b) {
    var dLon = toRad(b.lon - a.lon);
    var lat1 = toRad(a.lat);
    var lat2 = toRad(b.lat);
    var y = Math.sin(dLon) * Math.cos(lat2);
    var x = Math.cos(lat1) * Math.sin(lat2) -
      Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
    return normalizeBearing(toDeg(Math.atan2(y, x)));
  }

  // Move from a point along a bearing for a distance in metres.
  function destination(point, bearingDeg, distanceM) {
    assertPoint(point, 'point');
    var rad = toRad(bearingDeg);
    return {
      x: point.x + Math.sin(rad) * distanceM,
      y: point.y + Math.cos(rad) * distanceM
    };
  }

  function midpoint(a, b) {
    assertPoint(a, 'a');
    assertPoint(b, 'b');
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  // Signed cross-track error of point p relative to leg a->b.
  // Positive means p lies to the right of the direction of travel.
  function crossTrackError(p, a, b) {
    assertPoint(p, 'p');
    assertPoint(a, 'a');
    assertPoint(b, 'b');
    var legLength = distance(a, b);
    if (legLength === 0) return distance(p, a);
    var cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    // Screen/world y is north, so flip sign to report right-of-track positive.
    return -cross / legLength;
  }

  // Distance already travelled along leg a->b (projection of p), clamped
  // to the leg so callers can compute remaining distance safely.
  function alongTrackDistance(p, a, b) {
    var legLength = distance(a, b);
    if (legLength === 0) return 0;
    var dot = (p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y);
    return clamp(dot / legLength, 0, legLength);
  }

  function remainingOnLeg(p, a, b) {
    return Math.max(0, distance(a, b) - alongTrackDistance(p, a, b));
  }

  // Decompose wind into headwind (+) / tailwind (-) and crosswind
  // (+ from the right) components for a given course.
  // wind = { fromDeg, speedMs } using the meteorological "from" convention.
  function windComponents(courseDeg, wind) {
    var speed = wind && isFinite(wind.speedMs) ? wind.speedMs : 0;
    var from = wind && isFinite(wind.fromDeg) ? wind.fromDeg : 0;
    var relative = toRad(bearingDelta(courseDeg, from));
    return {
      headwindMs: speed * Math.cos(relative),
      crosswindMs: speed * Math.sin(relative),
      speedMs: speed,
      fromDeg: normalizeBearing(from)
    };
  }

  // Heading to steer, plus resulting ground speed, to track a desired
  // course through wind at a given true airspeed.
  function windCorrection(courseDeg, airspeedMs, wind) {
    var tas = Math.max(0.1, airspeedMs || CONSTANTS.CRUISE_SPEED_MS);
    var components = windComponents(courseDeg, wind);
    var ratio = clamp(components.crosswindMs / tas, -1, 1);
    var crabDeg = toDeg(Math.asin(ratio));
    var groundSpeed = tas * Math.cos(toRad(crabDeg)) - components.headwindMs;
    return {
      courseDeg: normalizeBearing(courseDeg),
      headingDeg: normalizeBearing(courseDeg + crabDeg),
      crabDeg: crabDeg,
      airspeedMs: tas,
      groundSpeedMs: Math.max(0, groundSpeed),
      headwindMs: components.headwindMs,
      crosswindMs: components.crosswindMs,
      feasible: Math.abs(components.crosswindMs) <= tas && groundSpeed > 0
    };
  }

  function etaSeconds(distanceM, groundSpeedMs) {
    if (groundSpeedMs <= 0) return Infinity;
    return Math.max(0, distanceM) / groundSpeedMs;
  }

  // Fuel estimate for one leg, including a climb allowance when the
  // destination sits higher than the origin.
  function fuelForLeg(a, b, options) {
    options = options || {};
    var airspeed = options.airspeedMs || CONSTANTS.CRUISE_SPEED_MS;
    var correction = windCorrection(bearing(a, b), airspeed, options.wind);
    var legDistance = distance(a, b);
    var seconds = etaSeconds(legDistance, correction.groundSpeedMs);
    var climbM = Math.max(0, (b.altitudeM || 0) - (a.altitudeM || 0));
    var climbSeconds = climbM / 2.5;
    var burn = isFinite(seconds)
      ? seconds * CONSTANTS.FUEL_BURN_CRUISE +
        climbSeconds * (CONSTANTS.FUEL_BURN_CLIMB - CONSTANTS.FUEL_BURN_CRUISE)
      : Infinity;
    return {
      distanceM: legDistance,
      bearingDeg: bearing(a, b),
      headingDeg: correction.headingDeg,
      groundSpeedMs: correction.groundSpeedMs,
      seconds: seconds,
      climbM: climbM,
      fuelPouches: burn,
      feasible: correction.feasible && isFinite(burn)
    };
  }

  // Whole-route fuel plan over an ordered waypoint list.
  function fuelEstimate(waypoints, options) {
    options = options || {};
    var legs = [];
    var totalFuel = 0;
    var totalSeconds = 0;
    var totalDistance = 0;
    for (var i = 0; i + 1 < (waypoints || []).length; i++) {
      var leg = fuelForLeg(waypoints[i], waypoints[i + 1], options);
      leg.index = i;
      legs.push(leg);
      totalFuel += leg.fuelPouches;
      totalSeconds += leg.seconds;
      totalDistance += leg.distanceM;
    }
    var reserve = options.reservePouches != null
      ? options.reservePouches : CONSTANTS.FUEL_RESERVE_POUCHES;
    var available = options.availablePouches;
    return {
      legs: legs,
      totalDistanceM: totalDistance,
      totalSeconds: totalSeconds,
      fuelPouches: totalFuel,
      reservePouches: reserve,
      requiredPouches: totalFuel + reserve,
      availablePouches: available != null ? available : null,
      enough: available == null ? null : available >= totalFuel + reserve,
      marginPouches: available == null ? null : available - totalFuel - reserve
    };
  }

  // Order gates into a flyable sequence. Gates are { id, x, y, altitudeM? }.
  // Strategy: nearest-neighbour from the start, then 2-opt improvement
  // passes, which is plenty for the handful of gates on a sortie and
  // keeps the result deterministic for equal distances.
  function sequenceGates(start, gates, options) {
    options = options || {};
    assertPoint(start, 'start');
    var remaining = (gates || []).slice();
    var ordered = [];
    var cursor = start;
    while (remaining.length) {
      var bestIndex = 0;
      var bestDistance = Infinity;
      for (var i = 0; i < remaining.length; i++) {
        var d = distance(cursor, remaining[i]);
        if (d < bestDistance - 1e-9) {
          bestDistance = d;
          bestIndex = i;
        }
      }
      cursor = remaining.splice(bestIndex, 1)[0];
      ordered.push(cursor);
    }
    if (options.improve !== false && ordered.length > 2) {
      ordered = twoOpt(start, ordered, options.end || null);
    }
    return ordered;
  }

  function routeLength(start, points, end) {
    var total = 0;
    var cursor = start;
    (points || []).forEach(function (point) {
      total += distance(cursor, point);
      cursor = point;
    });
    if (end) total += distance(cursor, end);
    return total;
  }

  function twoOpt(start, points, end) {
    var best = points.slice();
    var bestLength = routeLength(start, best, end);
    var improved = true;
    var guard = 0;
    while (improved && guard++ < 40) {
      improved = false;
      for (var i = 0; i < best.length - 1; i++) {
        for (var j = i + 1; j < best.length; j++) {
          var candidate = best.slice(0, i)
            .concat(best.slice(i, j + 1).reverse(), best.slice(j + 1));
          var length = routeLength(start, candidate, end);
          if (length < bestLength - 1e-9) {
            best = candidate;
            bestLength = length;
            improved = true;
          }
        }
      }
    }
    return best;
  }

  // Which gate is next, and how the approach looks from here.
  function nextGate(position, gates, clearedIds) {
    assertPoint(position, 'position');
    var cleared = {};
    (clearedIds || []).forEach(function (id) { cleared[id] = true; });
    for (var i = 0; i < (gates || []).length; i++) {
      var gate = gates[i];
      if (cleared[gate.id]) continue;
      var d = distance(position, gate);
      return {
        gate: gate,
        index: i,
        distanceM: d,
        bearingDeg: bearing(position, gate),
        withinCapture: d <= (gate.captureRadiusM || CONSTANTS.GATE_CAPTURE_RADIUS_M),
        perfect: d <= CONSTANTS.GATE_PERFECT_RADIUS_M,
        remaining: gates.length - i
      };
    }
    return null;
  }

  // Score a single gate pass from closest approach and speed error.
  function gateScore(closestApproachM, speedMs, targetSpeedMs) {
    var target = targetSpeedMs || CONSTANTS.CRUISE_SPEED_MS;
    var centre = clamp(1 - closestApproachM / CONSTANTS.GATE_CAPTURE_RADIUS_M, 0, 1);
    var speedFit = clamp(1 - Math.abs(speedMs - target) / target, 0, 1);
    return Math.round(100 * (0.75 * centre + 0.25 * speedFit));
  }

  // Passenger comfort forecast for a leg: turbulence from wind and
  // gusts, bank needed for the turn onto the leg, and altitude change.
  // Returns 0-100 (higher is calmer) plus a plain-language label.
  function comfortForecast(leg, conditions) {
    leg = leg || {};
    conditions = conditions || {};
    var wind = conditions.wind || {};
    var windSpeed = isFinite(wind.speedMs) ? wind.speedMs : 0;
    var gust = isFinite(conditions.gustMs) ? conditions.gustMs : 0;
    var turnDeg = Math.abs(leg.turnDeg || 0);
    var climbRate = Math.abs(leg.climbRateMs || 0);
    var turbulence = clamp((windSpeed + gust * 1.6) / CONSTANTS.WIND_LIMIT_MS, 0, 1);
    var bankNeeded = clamp(turnDeg / 90, 0, 1) * CONSTANTS.MAX_BANK_DEG;
    var bankPenalty = clamp(bankNeeded / CONSTANTS.MAX_BANK_DEG, 0, 1);
    var climbPenalty = clamp(climbRate / 4, 0, 1);
    var score = 100 * (1 - (0.5 * turbulence + 0.3 * bankPenalty + 0.2 * climbPenalty));
    score = Math.round(clamp(score, 0, 100));
    return {
      score: score,
      label: score >= 85 ? 'silk' : score >= 65 ? 'gentle' :
        score >= 45 ? 'bumpy' : score >= 25 ? 'rough' : 'wild',
      turbulence: turbulence,
      bankDeg: bankNeeded,
      comfortable: bankNeeded <= CONSTANTS.COMFORT_BANK_DEG && score >= 45,
      advice: score >= 65 ? 'Serve the tea.' :
        score >= 45 ? 'Strap the mail down.' : 'Warn the passengers.'
    };
  }

  // Comfort across a whole route, weighted by leg time so a short rough
  // hop cannot dominate a long calm cruise.
  function routeComfort(waypoints, conditions) {
    var weighted = 0;
    var totalSeconds = 0;
    var worst = null;
    for (var i = 0; i + 1 < (waypoints || []).length; i++) {
      var a = waypoints[i];
      var b = waypoints[i + 1];
      var previousBearing = i === 0
        ? bearing(a, b) : bearing(waypoints[i - 1], a);
      var forecast = comfortForecast({
        turnDeg: bearingDelta(previousBearing, bearing(a, b)),
        climbRateMs: ((b.altitudeM || 0) - (a.altitudeM || 0)) /
          Math.max(1, etaSeconds(distance(a, b), CONSTANTS.CRUISE_SPEED_MS))
      }, conditions);
      var seconds = etaSeconds(distance(a, b), CONSTANTS.CRUISE_SPEED_MS);
      weighted += forecast.score * seconds;
      totalSeconds += seconds;
      if (!worst || forecast.score < worst.score) {
        worst = { index: i, score: forecast.score, label: forecast.label };
      }
    }
    return {
      score: totalSeconds ? Math.round(weighted / totalSeconds) : 100,
      worstLeg: worst,
      legs: Math.max(0, (waypoints || []).length - 1)
    };
  }

  // Landing score from touchdown state. Runway frame: centrelineOffsetM
  // is lateral error, touchdownDistanceM is metres past the threshold.
  function landingScore(touchdown) {
    touchdown = touchdown || {};
    var speed = touchdown.speedMs != null ? touchdown.speedMs : CONSTANTS.TOUCHDOWN_IDEAL_MS;
    var sink = Math.abs(touchdown.sinkRateMs || 0);
    var offset = Math.abs(touchdown.centrelineOffsetM || 0);
    var along = touchdown.touchdownDistanceM != null ? touchdown.touchdownDistanceM : 90;
    var headingError = Math.abs(touchdown.headingErrorDeg || 0);
    var speedScore = clamp(1 - Math.abs(speed - CONSTANTS.TOUCHDOWN_IDEAL_MS) / 10, 0, 1);
    var sinkScore = clamp(1 - sink / (CONSTANTS.MAX_SAFE_SINK_MS * 1.6), 0, 1);
    var centreScore = clamp(1 - offset / (CONSTANTS.RUNWAY_WIDTH_M / 2), 0, 1);
    var zoneScore = along < 0 ? 0
      : clamp(1 - Math.abs(along - 110) / (CONSTANTS.RUNWAY_LENGTH_M / 2), 0, 1);
    var headingScore = clamp(1 - headingError / 25, 0, 1);
    var total = Math.round(100 * (
      0.3 * sinkScore + 0.25 * centreScore + 0.2 * speedScore +
      0.15 * zoneScore + 0.1 * headingScore));
    var crashed = sink > CONSTANTS.MAX_SAFE_SINK_MS * 2 ||
      offset > CONSTANTS.RUNWAY_WIDTH_M || along < -20 ||
      along > CONSTANTS.RUNWAY_LENGTH_M;
    return {
      score: crashed ? Math.min(total, 15) : total,
      grade: crashed ? 'crash' : total >= 90 ? 'butter' :
        total >= 75 ? 'smooth' : total >= 55 ? 'firm' :
        total >= 35 ? 'bumpy' : 'arrival',
      crashed: crashed,
      parts: {
        sink: Math.round(100 * sinkScore),
        centreline: Math.round(100 * centreScore),
        speed: Math.round(100 * speedScore),
        touchdownZone: Math.round(100 * zoneScore),
        heading: Math.round(100 * headingScore)
      }
    };
  }

  // Glide / descent planning: altitude to lose over a distance, and the
  // descent rate that achieves it at a given ground speed.
  function descentPlan(distanceM, altitudeToLoseM, groundSpeedMs) {
    var seconds = etaSeconds(distanceM, groundSpeedMs || CONSTANTS.APPROACH_SPEED_MS);
    var glideRatio = altitudeToLoseM > 0 ? distanceM / altitudeToLoseM : Infinity;
    return {
      seconds: seconds,
      sinkRateMs: isFinite(seconds) && seconds > 0 ? altitudeToLoseM / seconds : 0,
      glideRatio: glideRatio,
      gradientPercent: distanceM > 0 ? 100 * altitudeToLoseM / distanceM : 0,
      steep: glideRatio < 6
    };
  }

  function formatDistance(distanceM) {
    if (!isFinite(distanceM)) return '--';
    if (distanceM < 1000) return Math.round(distanceM) + ' m';
    return (distanceM / 1000).toFixed(distanceM < 10000 ? 2 : 1) + ' km';
  }

  function formatDuration(seconds) {
    if (!isFinite(seconds)) return '--:--';
    var whole = Math.max(0, Math.round(seconds));
    var minutes = Math.floor(whole / 60);
    var rest = whole % 60;
    return minutes + ':' + (rest < 10 ? '0' : '') + rest;
  }

  function formatBearing(deg) {
    var rounded = Math.round(normalizeBearing(deg)) % 360;
    var text = String(rounded);
    while (text.length < 3) text = '0' + text;
    return text + '°';
  }

  // One-call summary used by HUD panels: route, fuel, comfort, next gate.
  function planRoute(start, gates, options) {
    options = options || {};
    var ordered = sequenceGates(start, gates, options);
    var waypoints = [start].concat(ordered);
    if (options.end) waypoints.push(options.end);
    return {
      gates: ordered,
      waypoints: waypoints,
      totalDistanceM: routeLength(start, ordered, options.end || null),
      fuel: fuelEstimate(waypoints, options),
      comfort: routeComfort(waypoints, options),
      firstGate: nextGate(start, ordered, [])
    };
  }

  global.RoutePlanner = Object.freeze({
    CONSTANTS: CONSTANTS,
    clamp: clamp,
    lerp: lerp,
    normalizeBearing: normalizeBearing,
    bearingDelta: bearingDelta,
    distance: distance,
    haversineDistance: haversineDistance,
    bearing: bearing,
    haversineBearing: haversineBearing,
    destination: destination,
    midpoint: midpoint,
    crossTrackError: crossTrackError,
    alongTrackDistance: alongTrackDistance,
    remainingOnLeg: remainingOnLeg,
    windComponents: windComponents,
    windCorrection: windCorrection,
    etaSeconds: etaSeconds,
    fuelForLeg: fuelForLeg,
    fuelEstimate: fuelEstimate,
    sequenceGates: sequenceGates,
    routeLength: routeLength,
    nextGate: nextGate,
    gateScore: gateScore,
    comfortForecast: comfortForecast,
    routeComfort: routeComfort,
    landingScore: landingScore,
    descentPlan: descentPlan,
    formatDistance: formatDistance,
    formatDuration: formatDuration,
    formatBearing: formatBearing,
    planRoute: planRoute
  });
})(typeof window !== 'undefined' ? window : globalThis);
