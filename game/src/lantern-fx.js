/*
 * LANTERN POST - ambient lantern particles and wind ribbons.
 *
 * A self-contained canvas 2D effects module. It owns no DOM, loads no
 * assets, and never touches game state: the caller creates a field,
 * steps it with the frame delta, and draws it into any 2D context.
 * Everything is expressed in the caller's coordinate space, so the
 * same field can sit behind a title screen, drift over a valley at
 * dusk, or be clipped into a small panel without changes.
 */
(function (global) {
  'use strict';

  var VERSION = '1.0.0';

  var CONSTANTS = {
    VERSION: VERSION,
    DEFAULT_WIDTH: 1280,
    DEFAULT_HEIGHT: 720,
    DEFAULT_LANTERNS: 46,
    MAX_LANTERNS: 220,
    DEFAULT_RIBBONS: 5,
    MAX_RIBBONS: 16,
    MAX_SPARKS: 420,
    MIN_RADIUS: 3.2,
    MAX_RADIUS: 11.5,
    BASE_RISE: 9.5,
    BASE_DRIFT: 14.0,
    GUST_STRENGTH: 58.0,
    GUST_PERIOD: 11.0,
    RIBBON_SEGMENTS: 42,
    SPARK_LIFE: 1.15,
    TWO_PI: Math.PI * 2
  };

  var PALETTE = [
    { core: '#fff3c4', glow: 'rgba(255, 190, 84,', body: '#ffb84d' },
    { core: '#ffe9d6', glow: 'rgba(255, 146, 72,', body: '#ff8a3d' },
    { core: '#fff8dc', glow: 'rgba(255, 214, 110,', body: '#ffd166' },
    { core: '#ffe3ec', glow: 'rgba(255, 122, 140,', body: '#ff7a8c' },
    { core: '#e8fbff', glow: 'rgba(120, 220, 255,', body: '#7ad7f0' }
  ];

  function clamp(value, low, high) {
    if (value < low) return low;
    if (value > high) return high;
    return value;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function wrap(value, size) {
    var result = value % size;
    return result < 0 ? result + size : result;
  }

  function smoothstep(edge0, edge1, x) {
    var t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  /* Deterministic generator so a seeded field replays identically,
   * which keeps screenshots and playtests comparable run to run. */
  function makeRandom(seed) {
    var state = (seed >>> 0) || 0x9e3779b9;
    return function next() {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      state >>>= 0;
      return state / 4294967296;
    };
  }

  function range(random, low, high) {
    return low + random() * (high - low);
  }

  function pick(random, list) {
    return list[Math.floor(random() * list.length) % list.length];
  }

  function makeLantern(random, width, height, anywhere) {
    var depth = random();
    var radius = lerp(CONSTANTS.MIN_RADIUS, CONSTANTS.MAX_RADIUS, depth);
    return {
      x: random() * width,
      y: anywhere ? random() * height : height + radius * 3,
      radius: radius,
      depth: depth,
      phase: random() * CONSTANTS.TWO_PI,
      sway: range(random, 5, 17),
      swaySpeed: range(random, 0.35, 0.95),
      rise: range(random, 0.55, 1.25),
      drift: range(random, 0.45, 1.3),
      flickerSpeed: range(random, 2.2, 5.4),
      flickerPhase: random() * CONSTANTS.TWO_PI,
      tilt: range(random, -0.14, 0.14),
      colour: pick(random, PALETTE),
      alpha: lerp(0.38, 0.96, depth)
    };
  }

  function makeRibbon(random, width, height, index, count) {
    var lane = count <= 1 ? 0.5 : index / (count - 1);
    return {
      baseY: height * lerp(0.16, 0.82, lane) + range(random, -24, 24),
      amplitude: range(random, 14, 46),
      wavelength: range(random, width * 0.42, width * 0.85),
      speed: range(random, 0.16, 0.42),
      phase: random() * CONSTANTS.TWO_PI,
      width: range(random, 1.1, 3.4),
      alpha: range(random, 0.10, 0.30),
      hueShift: range(random, -14, 18),
      drift: range(random, -6, 10)
    };
  }

  function makeSpark(random, x, y, power) {
    var angle = random() * CONSTANTS.TWO_PI;
    var speed = range(random, 18, 96) * power;
    return {
      x: x,
      y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 26 * power,
      life: 0,
      maxLife: range(random, 0.45, CONSTANTS.SPARK_LIFE),
      radius: range(random, 0.8, 2.6),
      colour: pick(random, PALETTE),
      spin: range(random, -4, 4),
      angle: angle
    };
  }

  function normaliseOptions(options) {
    var opts = options || {};
    return {
      width: Math.max(64, opts.width || CONSTANTS.DEFAULT_WIDTH),
      height: Math.max(64, opts.height || CONSTANTS.DEFAULT_HEIGHT),
      lanterns: clamp(
        Math.round(opts.lanterns == null ? CONSTANTS.DEFAULT_LANTERNS : opts.lanterns),
        0,
        CONSTANTS.MAX_LANTERNS
      ),
      ribbons: clamp(
        Math.round(opts.ribbons == null ? CONSTANTS.DEFAULT_RIBBONS : opts.ribbons),
        0,
        CONSTANTS.MAX_RIBBONS
      ),
      seed: opts.seed == null ? 20261220 : opts.seed,
      wind: opts.wind == null ? 1 : opts.wind,
      density: opts.density == null ? 1 : clamp(opts.density, 0, 2)
    };
  }

  function createField(options) {
    var opts = normaliseOptions(options);
    var random = makeRandom(opts.seed);
    var field = {
      version: VERSION,
      width: opts.width,
      height: opts.height,
      seed: opts.seed,
      wind: opts.wind,
      density: opts.density,
      time: 0,
      gustClock: random() * CONSTANTS.GUST_PERIOD,
      lanterns: [],
      ribbons: [],
      sparks: [],
      random: random,
      bursts: 0
    };
    var lanternCount = Math.round(opts.lanterns * opts.density);
    var i;
    for (i = 0; i < lanternCount; i += 1) {
      field.lanterns.push(makeLantern(random, opts.width, opts.height, true));
    }
    field.lanterns.sort(function (a, b) { return a.depth - b.depth; });
    for (i = 0; i < opts.ribbons; i += 1) {
      field.ribbons.push(makeRibbon(random, opts.width, opts.height, i, opts.ribbons));
    }
    return field;
  }

  function reset(field, seed) {
    if (!field) return createField();
    var fresh = createField({
      width: field.width,
      height: field.height,
      lanterns: field.lanterns.length,
      ribbons: field.ribbons.length,
      seed: seed == null ? field.seed : seed,
      wind: field.wind,
      density: 1
    });
    field.seed = fresh.seed;
    field.time = 0;
    field.gustClock = fresh.gustClock;
    field.lanterns = fresh.lanterns;
    field.ribbons = fresh.ribbons;
    field.sparks = [];
    field.random = fresh.random;
    field.bursts = 0;
    return field;
  }

  /* Wind at a point: a slow travelling gust front plus a gentle
   * vertical breathing, so lanterns bunch and spread instead of all
   * sliding sideways in lockstep. Returns pixels per second. */
  function gustAt(field, x, y, time) {
    var t = time == null ? (field ? field.time : 0) : time;
    var width = field ? field.width : CONSTANTS.DEFAULT_WIDTH;
    var height = field ? field.height : CONSTANTS.DEFAULT_HEIGHT;
    var wind = field ? field.wind : 1;
    var front = Math.sin((x / Math.max(width, 1)) * 4.4 - t * 0.55);
    var swell = Math.sin(t * (CONSTANTS.TWO_PI / CONSTANTS.GUST_PERIOD) + y / Math.max(height, 1) * 2.1);
    var gust = Math.max(0, front) * Math.max(0, swell);
    gust = gust * gust;
    return {
      x: wind * (CONSTANTS.BASE_DRIFT + gust * CONSTANTS.GUST_STRENGTH),
      y: Math.sin(t * 0.8 + x * 0.004) * 3.2 - gust * 6.5,
      strength: gust
    };
  }

  function stepLantern(field, lantern, dt) {
    var gust = gustAt(field, lantern.x, lantern.y, field.time);
    var sway = Math.sin(field.time * lantern.swaySpeed + lantern.phase);
    var depthScale = lerp(0.45, 1.15, lantern.depth);
    lantern.x += (gust.x * lantern.drift * depthScale + sway * lantern.sway * 0.22) * dt;
    lantern.y += (-CONSTANTS.BASE_RISE * lantern.rise * depthScale + gust.y) * dt;
    lantern.tilt = sway * 0.10 + gust.strength * 0.16 * Math.sign(field.wind || 1);
    var margin = lantern.radius * 4;
    if (lantern.y < -margin) {
      var fresh = makeLantern(field.random, field.width, field.height, false);
      fresh.depth = lantern.depth;
      fresh.radius = lantern.radius;
      fresh.alpha = lantern.alpha;
      fresh.x = field.random() * field.width;
      copyLantern(lantern, fresh);
    }
    if (lantern.x > field.width + margin) lantern.x = -margin;
    if (lantern.x < -margin) lantern.x = field.width + margin;
  }

  function copyLantern(target, source) {
    target.x = source.x;
    target.y = source.y;
    target.radius = source.radius;
    target.depth = source.depth;
    target.phase = source.phase;
    target.sway = source.sway;
    target.swaySpeed = source.swaySpeed;
    target.rise = source.rise;
    target.drift = source.drift;
    target.flickerSpeed = source.flickerSpeed;
    target.flickerPhase = source.flickerPhase;
    target.tilt = source.tilt;
    target.colour = source.colour;
    target.alpha = source.alpha;
  }

  function stepSpark(field, spark, dt) {
    var gust = gustAt(field, spark.x, spark.y, field.time);
    spark.life += dt;
    spark.vx += (gust.x * 0.35 - spark.vx * 1.7) * dt;
    spark.vy += (-34 - spark.vy * 1.35) * dt;
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
    spark.angle += spark.spin * dt;
    return spark.life < spark.maxLife;
  }

  function stepField(field, dt, wind) {
    if (!field) return field;
    var step = clamp(dt == null ? 1 / 60 : dt, 0, 0.05);
    if (wind != null) field.wind = wind;
    field.time += step;
    field.gustClock += step;
    var i;
    for (i = 0; i < field.lanterns.length; i += 1) {
      stepLantern(field, field.lanterns[i], step);
    }
    if (field.sparks.length) {
      var alive = [];
      for (i = 0; i < field.sparks.length; i += 1) {
        if (stepSpark(field, field.sparks[i], step)) alive.push(field.sparks[i]);
      }
      field.sparks = alive;
    }
    return field;
  }

  /* Sample one ribbon into a polyline. The caller may stroke it,
   * fill under it, or hang lanterns from it; keeping the geometry
   * separate from the painting makes all three trivial. */
  function ribbonPath(field, ribbon, time) {
    var t = time == null ? (field ? field.time : 0) : time;
    var width = field ? field.width : CONSTANTS.DEFAULT_WIDTH;
    var points = [];
    var segments = CONSTANTS.RIBBON_SEGMENTS;
    var gust = gustAt(field, width * 0.5, ribbon.baseY, t);
    var lift = 1 + gust.strength * 0.55;
    var i;
    for (i = 0; i <= segments; i += 1) {
      var u = i / segments;
      var x = -40 + u * (width + 80);
      var wave = Math.sin((x / ribbon.wavelength) * CONSTANTS.TWO_PI
        - t * ribbon.speed * CONSTANTS.TWO_PI + ribbon.phase);
      var ripple = Math.sin(u * 17 + t * 1.7 + ribbon.phase * 2) * 3.5;
      var taper = Math.sin(u * Math.PI);
      var y = ribbon.baseY
        + wave * ribbon.amplitude * lift * (0.35 + 0.65 * taper)
        + ripple * taper
        + Math.sin(t * 0.23 + ribbon.phase) * ribbon.drift;
      points.push({ x: x, y: y, u: u, taper: taper });
    }
    return points;
  }

  function sparkleBurst(field, x, y, count, power) {
    if (!field) return 0;
    var amount = clamp(Math.round(count == null ? 26 : count), 1, 160);
    var strength = clamp(power == null ? 1 : power, 0.2, 3);
    var room = CONSTANTS.MAX_SPARKS - field.sparks.length;
    var made = Math.min(amount, Math.max(0, room));
    var i;
    for (i = 0; i < made; i += 1) {
      field.sparks.push(makeSpark(field.random, x, y, strength));
    }
    field.bursts += 1;
    return made;
  }

  function tracePath(ctx, points) {
    if (!points.length) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    var i;
    for (i = 1; i < points.length - 1; i += 1) {
      var midX = (points[i].x + points[i + 1].x) / 2;
      var midY = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
    }
    ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
  }

  function drawRibbon(ctx, field, ribbon) {
    var points = ribbonPath(field, ribbon, field.time);
    var gradient = ctx.createLinearGradient(0, 0, field.width, 0);
    var warm = 'hsla(' + (38 + ribbon.hueShift) + ', 92%, 72%, ';
    gradient.addColorStop(0, warm + '0)');
    gradient.addColorStop(0.22, warm + ribbon.alpha + ')');
    gradient.addColorStop(0.78, warm + ribbon.alpha + ')');
    gradient.addColorStop(1, warm + '0)');
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = gradient;
    ctx.lineWidth = ribbon.width * 3.2;
    ctx.globalAlpha = 0.35;
    tracePath(ctx, points);
    ctx.stroke();
    ctx.lineWidth = ribbon.width;
    ctx.globalAlpha = 1;
    tracePath(ctx, points);
    ctx.stroke();
    ctx.restore();
  }

  function drawGlow(ctx, lantern, flicker) {
    var glowRadius = lantern.radius * (4.6 + flicker * 0.7);
    var gradient = ctx.createRadialGradient(
      lantern.x, lantern.y, 0,
      lantern.x, lantern.y, glowRadius
    );
    gradient.addColorStop(0, lantern.colour.glow + (0.34 * lantern.alpha) + ')');
    gradient.addColorStop(0.45, lantern.colour.glow + (0.13 * lantern.alpha) + ')');
    gradient.addColorStop(1, lantern.colour.glow + '0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(lantern.x, lantern.y, glowRadius, 0, CONSTANTS.TWO_PI);
    ctx.fill();
  }

  function drawLanternBody(ctx, lantern, flicker) {
    var r = lantern.radius;
    ctx.save();
    ctx.translate(lantern.x, lantern.y);
    ctx.rotate(lantern.tilt);
    ctx.globalAlpha = lantern.alpha;
    var body = ctx.createLinearGradient(0, -r, 0, r);
    body.addColorStop(0, lantern.colour.core);
    body.addColorStop(0.55, lantern.colour.body);
    body.addColorStop(1, lantern.colour.body);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.82, r, 0, 0, CONSTANTS.TWO_PI);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 58, 18, 0.45)';
    ctx.lineWidth = Math.max(0.6, r * 0.07);
    var rib;
    for (rib = -2; rib <= 2; rib += 1) {
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.abs(rib) * r * 0.30 + r * 0.10, r * 0.98,
        0, 0, CONSTANTS.TWO_PI);
      ctx.globalAlpha = lantern.alpha * 0.35;
      ctx.stroke();
    }
    ctx.globalAlpha = lantern.alpha;
    ctx.fillStyle = 'rgba(90, 42, 14, 0.85)';
    ctx.fillRect(-r * 0.34, -r * 1.12, r * 0.68, r * 0.20);
    ctx.fillRect(-r * 0.30, r * 0.94, r * 0.60, r * 0.18);
    ctx.strokeStyle = 'rgba(90, 42, 14, 0.65)';
    ctx.lineWidth = Math.max(0.6, r * 0.06);
    ctx.beginPath();
    ctx.moveTo(0, r * 1.12);
    ctx.quadraticCurveTo(r * 0.22, r * 1.55, r * 0.05, r * 1.95);
    ctx.stroke();
    var flame = r * (0.30 + flicker * 0.07);
    ctx.fillStyle = lantern.colour.core;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.08, flame * 0.62, flame, 0, 0, CONSTANTS.TWO_PI);
    ctx.fill();
    ctx.restore();
  }

  function drawSpark(ctx, spark) {
    var u = 1 - spark.life / spark.maxLife;
    var alpha = smoothstep(0, 0.25, u) * u;
    ctx.save();
    ctx.translate(spark.x, spark.y);
    ctx.rotate(spark.angle);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = spark.colour.core;
    var r = spark.radius * (0.6 + u * 0.7);
    ctx.beginPath();
    ctx.moveTo(0, -r * 2.1);
    ctx.quadraticCurveTo(r * 0.35, -r * 0.35, r * 2.1, 0);
    ctx.quadraticCurveTo(r * 0.35, r * 0.35, 0, r * 2.1);
    ctx.quadraticCurveTo(-r * 0.35, r * 0.35, -r * 2.1, 0);
    ctx.quadraticCurveTo(-r * 0.35, -r * 0.35, 0, -r * 2.1);
    ctx.fill();
    ctx.restore();
  }

  function drawField(ctx, field, options) {
    if (!ctx || !field) return;
    var opts = options || {};
    var showRibbons = opts.ribbons !== false;
    var showLanterns = opts.lanterns !== false;
    var showSparks = opts.sparks !== false;
    var i;
    ctx.save();
    if (opts.composite) ctx.globalCompositeOperation = opts.composite;
    if (showRibbons) {
      for (i = 0; i < field.ribbons.length; i += 1) {
        drawRibbon(ctx, field, field.ribbons[i]);
      }
    }
    if (showLanterns) {
      for (i = 0; i < field.lanterns.length; i += 1) {
        var lantern = field.lanterns[i];
        var flicker = 0.5 + 0.5 * Math.sin(
          field.time * lantern.flickerSpeed + lantern.flickerPhase
        );
        drawGlow(ctx, lantern, flicker);
      }
      for (i = 0; i < field.lanterns.length; i += 1) {
        var item = field.lanterns[i];
        var itemFlicker = 0.5 + 0.5 * Math.sin(
          field.time * item.flickerSpeed + item.flickerPhase
        );
        drawLanternBody(ctx, item, itemFlicker);
      }
    }
    if (showSparks) {
      for (i = 0; i < field.sparks.length; i += 1) {
        drawSpark(ctx, field.sparks[i]);
      }
    }
    ctx.restore();
  }

  function resizeField(field, width, height) {
    if (!field) return field;
    var scaleX = width / field.width;
    var scaleY = height / field.height;
    var i;
    for (i = 0; i < field.lanterns.length; i += 1) {
      field.lanterns[i].x *= scaleX;
      field.lanterns[i].y *= scaleY;
    }
    for (i = 0; i < field.ribbons.length; i += 1) {
      field.ribbons[i].baseY *= scaleY;
      field.ribbons[i].wavelength *= scaleX;
    }
    field.width = width;
    field.height = height;
    return field;
  }

  global.LanternFX = {
    VERSION: VERSION,
    CONSTANTS: CONSTANTS,
    PALETTE: PALETTE,
    createField: createField,
    stepField: stepField,
    drawField: drawField,
    gustAt: gustAt,
    ribbonPath: ribbonPath,
    sparkleBurst: sparkleBurst,
    reset: reset,
    resizeField: resizeField
  };
}(typeof window !== 'undefined' ? window : this));
