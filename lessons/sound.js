/* Sound-making parts shared by the lessons. No page or audio code, so that test/lesson-check.js can run it. */
var Sound = (function () {
  'use strict';
  var PI = Math.PI, G = 9.81, AIR = 101325, SPRING = 1.4;     // gravity, air pressure, and how stiffly squeezed air pushes back
  var FLUIDS = {                                               // density kg per cubic metre, viscosity in pascal seconds
    water: { rho: 998, mu: 0.001 }, oil: { rho: 915, mu: 0.065 }, syrup: { rho: 1320, mu: 0.16 }, honey: { rho: 1420, mu: 10 }
  };

  function random(a) {                                         // repeatable random numbers from 0 to 1
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * PI * r()); }

  // One bubble, radius in millimetres: the note it rings at, and how fast the ringing fades (per second).
  function bubble(mm, fluid) {
    var R = mm / 1000, w = Math.sqrt(3 * SPRING * AIR / fluid.rho) / R;
    var heat = 0.6 * Math.sqrt(2.1e-5 * w / 2) / R, friction = 2 * fluid.mu / (fluid.rho * R * R), fade = heat + friction;
    return { hertz: w / (2 * PI), fade: fade, friction: friction, ms: 1000 / fade, swings: w / (2 * PI) / fade };
  }

  // Adds one bubble's ring at time t. rise: metres per second towards the surface, from three radii down.
  function addBubble(out, fs, t, mm, fluid, strength, rise) {
    var b = bubble(mm, fluid), R = mm / 1000, i0 = Math.round(t * fs), n = Math.min(out.length - i0, Math.ceil(7 / b.fade * fs)), a = Math.exp(-b.fade / fs);
    // Ringing takes some of its energy, so the note is a little lower than without friction. With too much friction there is no ring.
    var swing = Math.sqrt(Math.max(0, Math.pow(2 * PI * b.hertz, 2) - b.fade * b.fade)), x = strength, y = 0;
    // The ring is a point going round a shrinking circle; y is its height. The speed is updated every 32 samples as the bubble rises.
    for (var i = 0; i < n; i += 32) {
      var depth = rise ? Math.max(R, 3 * R - rise * i / fs) : 3 * R, w = swing / Math.sqrt(1 - R / (2 * depth)) / fs;
      var c = a * Math.cos(w), s = a * Math.sin(w), end = Math.min(n, i + 32);
      for (var j = i; j < end; j++) { out[i0 + j] += y; var nx = x * c - y * s; y = x * s + y * c; x = nx; }
    }
  }

  // Makes different sounds equally loud on average, so that only their character differs.
  function level(out, target) {
    var sum = 0, peak = 0, i;
    for (i = 0; i < out.length; i++) { sum += out[i] * out[i]; peak = Math.max(peak, Math.abs(out[i])); }
    if (!peak) return out;
    var g = Math.min((target || 0.12) / Math.sqrt(sum / out.length), 0.9 / peak);
    for (i = 0; i < out.length; i++) out[i] *= g;
    return out;
  }
  function ends(out, fs) {                                     // soft start and finish, so that nothing clicks
    var n = Math.min(out.length / 2, Math.round(0.02 * fs));
    for (var i = 0; i < n; i++) { out[i] *= i / n; out[out.length - 1 - i] *= i / n; }
    return out;
  }
  function join(parts, fs) {                                   // plays the parts in turn, with a pause before each
    var at = [], n = 0;
    parts.forEach(function (p, i) { n += Math.round((i ? 0.6 : 0.25) * fs); at.push(n); n += p.length; });
    var out = new Float32Array(n + Math.round(0.2 * fs));
    parts.forEach(function (p, i) { out.set(p, at[i]); });
    return { samples: out, parts: parts };
  }

  // questions: the answer, how close is close enough, and a hint for each likely slip
  function judge(q, x) {
    if (!isFinite(x)) return 'Type a number first.';
    if (Math.abs(x - q.answer) <= q.near) return q.yes;
    for (var i = 0; i < q.slips.length; i++) if (Math.abs(x - q.slips[i][0]) <= 0.025 * Math.abs(q.slips[i][0])) return q.slips[i][1];
    return q.no;
  }
  return { FLUIDS: FLUIDS, G: G, random: random, gauss: gauss, bubble: bubble, addBubble: addBubble, level: level, ends: ends, join: join, judge: judge };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Sound;
