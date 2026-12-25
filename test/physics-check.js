// Checks the physics and the sound output against known answers, then tries random and extreme settings.
//   bun test/physics-check.js [seconds of random trials, default 20] [seed]
const lib = require('./fluid-lib.js'), FC = lib.loadCore();
let failed = 0; const check = (ok, what) => { if (!ok) failed++; console.log((ok ? 'Pass: ' : 'FAIL: ') + what); };
const scene = n => FC.PRESETS.find(s => s.name.startsWith(n)).p, draw = p => FC.render(Object.assign({ loop: 5 }, p), 44100);
const quick = p => draw(Object.assign({}, p, { loop: 5 }));

const f = FC.bubble(0.001, FC.DEFAULTS).f;
check(Math.abs(f - 3260) < 100, `a 1 mm bubble in water rings at ${Math.round(f)} Hz (Minnaert gives about 3260)`);
const honeyBubble = FC.bubble(0.001, Object.assign({}, FC.DEFAULTS, FC.FLUIDS.honey));
check(honeyBubble.beta >= honeyBubble.w, 'a 1 mm bubble in honey is too damped to ring');
// Thin smooth film: the textbook answer is density x g x slope x depth squared / (3 x viscosity)
const film = FC.flow(Object.assign({}, FC.DEFAULTS, FC.FLUIDS.honey, { depth: 0.01, slope: 10 })), S = Math.sin(Math.atan(0.1));
const exact = 1420 * 9.81 * S * 1e-4 / 30;
check(Math.abs(film.speed / exact - 1) < 0.01, `1 cm of honey on a 10 percent slope flows at ${(film.speed * 1000).toFixed(2)} mm/s (theory ${(exact * 1000).toFixed(2)})`);
check(FC.flow(Object.assign({}, FC.DEFAULTS, FC.FLUIDS.porridge, { depth: 0.01, slope: 5 })).speed === 0, 'a thin layer of porridge on a gentle slope stays put');
const brook = scene('Brook'), flow = o => FC.flow(Object.assign({}, brook, o)), base = flow({}), wide = flow({ width: 2 * brook.width }), rough = flow({ rock: 4 * brook.rock });
check(Math.abs(wide.discharge / base.discharge - 2) < 1e-9 && wide.speed === base.speed, 'doubling the stream width doubles the flow and leaves the speed alone');
check(rough.speed < base.speed, `rocks four times bigger slow the brook from ${base.speed.toFixed(2)} to ${rough.speed.toFixed(2)} m/s`);
check(Math.abs(rough.discharge / rough.speed - base.discharge / base.speed) < 1e-9, 'changing the rock size leaves the stream width alone');
const big = flow({ bubbleSize: 2 }), sound = o => { const r = quick(Object.assign({}, brook, { hear: 'bubbles' }, o)); return Object.assign(FC.analyze(FC.mix(r.left, r.right), 44100), r.info); };
check(big.hinze === 2 * base.hinze && big.rmin === 2 * base.rmin && big.rmax === 2 * base.rmax && big.airFlow === base.airFlow, 'trapped bubble size 2 doubles every bubble and leaves the trapped air alone');
const small = sound({ bubbleSize: 0.5 }), usual = sound({}), large = sound({ bubbleSize: 2 });
check(Math.abs(usual.bubbles / large.bubbles - 8) < 0.01, 'bubbles twice as big are eight times fewer');
check(small.centroid > 1.4 * usual.centroid && usual.centroid > 1.4 * large.centroid, `brook bubbles at half, normal and double size centre on ${[small, usual, large].map(a => Math.round(a.centroid)).join(', ')} Hz`);
// The wash of noise that stands for small bubbles, against working out every bubble singly (average of four seeds).
// Singly worked bubbles all start their swing the same way, which adds a faint rumble at least 40 dB below the roar.
// Noise has no such rumble, so here the singly worked bubbles start either way at random.
const every = lib.loadCore(lib.PAGE, t => [['MAX_BUBBLES = 9000', 'MAX_BUBBLES = 1e12'], ['kick(a, F, p, r), p);', '(r() < 0.5 ? -1 : 1) * kick(a, F, p, r), p);']].reduce((u, [a, b]) => { if (u.split(a).length !== 2) throw Error('not found once: ' + a); return u.replace(a, b); }, t));
for (const [n, o] of [['Brook', {}], ['Large', { air: 0.02 }]]) {
  const mean = F => { const m = { bands: FC.BANDS.map(() => 0), power: 0, fluct: 0 }; for (let seed = 1; seed <= 4; seed++) { const r = F.render(Object.assign({}, scene(n), o, { hear: 'bubbles', wet: 0, loop: 5, seed }), 44100), a = FC.analyze(FC.mix(r.left, r.right), 44100); a.bands.forEach((v, i) => m.bands[i] += v / 4); m.power += r.info.rmsPa ** 2 / 4; m.fluct += a.fluct / 4; } return m; };
  const x = mean(FC), y = mean(every), e = FC.bandError(x, y), l = 10 * Math.log10(x.power / y.power);
  check(e < 1 && Math.abs(l) < 1.5 && Math.abs(x.fluct - y.fluct) < 0.4, `${n}: bubbles made partly as noise match working out every one: spectrum within ${e.toFixed(1)} dB, level ${l.toFixed(1)} dB, flutter ${(x.fluct - y.fluct).toFixed(1)} dB`);
}
const burst = (k, R, seed) => FC.burst(R, Object.assign({}, FC.DEFAULTS, FC.FLUIDS[k]), rand(seed), 44100), peakAt = b => b.reduce((m, v, i) => Math.abs(v) > Math.abs(b[m]) ? i : m, 0) / 44.1;
const rand = a => () => { a = (a * 16807) % 2147483647; return a / 2147483647; }, tenth = k => { let s = 0; for (let i = 1; i <= 10; i++) s += peakAt(burst(k, 0.15, i * 7919)) / 10; return s; };
check(tenth('mud') < 15 && tenth('lava') > 5 * tenth('mud'), `a 15 cm bubble is loudest ${tenth('mud').toFixed(0)} ms after it splits in mud, and ${tenth('lava').toFixed(0)} ms in lava`);
let wild = 0; for (let i = 1; i <= 400; i++) { const q = rand(i * 104729), lg = (lo, hi) => lo * Math.pow(hi / lo, q()), R = lg(0.0003, 0.5), p = Object.assign({}, FC.DEFAULTS, { mu: lg(0.001, 1e4), rho: lg(300, 14000), sigma: lg(0.01, 0.6), tempC: 1200 * q() }), held = 4 * p.sigma / R + 0.7 * p.rho * 9.81 * R; if (!FC.burst(R, p, q, 44100).every(v => Math.abs(v) < held * R)) wild++; }
check(!wild, '400 random bursting bubbles, down to 0.3 mm, all stay within reason');
check(quick(scene('Honey')).info.spl < 10, 'honey over rocks would be inaudible in real life');
const spl = n => quick(scene(n)).info.spl;
check(spl('Brook') < spl('Mountain') && spl('Mountain') < spl('Large'), 'brook, river and large waterfall get louder in that order');
const at = d => quick(Object.assign({}, scene('Brook'), { distance: d, wet: 0, sites: 1 })).info.spl;
check(Math.abs(at(2) - at(4) - 6) < 0.5, 'doubling the distance to one spill point loses 6 dB');
const echo = (place, distance) => { const e = wet => quick(Object.assign({}, scene('Large'), { place, distance, wet })).info.rmsPa ** 2; return 10 * Math.log10(Math.max(e(1) / e(0) - 1, 1e-3)); };
for (const d of [2, 15, 100]) { const v = echo('open', d); check(v < -12, `large waterfall on open ground from ${d} m: reflections are ${v.toFixed(0)} dB against the direct sound`); }
check(echo('open', 15) < echo('forest', 15) && echo('forest', 15) < echo('gorge', 15) && echo('gorge', 15) < echo('cave', 15), 'at 15 m, open ground, forest, gorge and cave are more reverberant in that order');
const a = quick(scene('Brook')), b = quick(scene('Brook'));
check(a.left.every((v, i) => v === b.left[i]), 'the same seed gives exactly the same sound');
for (const s of FC.PRESETS) {
  const r = quick(s.p), n = r.length, d = i => Math.abs(r.left[(i + 1) % n] - r.left[i % n]); let near = 0; for (let i = n - 400; i < n + 400; i++) near = Math.max(near, i === n - 1 ? 0 : d(i));
  let top = 0; for (let i = 0; i < n - 1; i++) top = Math.max(top, d(i));
  check(d(n - 1) <= Math.max(near * 1.5, top * 0.05), s.name + ': the loop joins without a click');
}

const secs = Number(process.argv[2] || 20); let seed = Number(process.argv[3] || 1);
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, log = (lo, hi) => lo * Math.pow(hi / lo, rnd()), any = o => { const k = Object.keys(o); return k[Math.floor(rnd() * k.length)]; };
let n = 0, silent = 0, slowest = 0, bad = 0; const t0 = Date.now();
while (Date.now() - t0 < secs * 1000) {
  const p = Object.assign({}, FC.DEFAULTS, { mu: log(1e-4, 1e4), rho: log(100, 20000), sigma: log(0.005, 1), yieldPa: rnd() < 0.6 ? 0 : log(0.1, 1000), tempC: -50 + 1550 * rnd(), rock: log(0.002, 3), width: log(0.002, 3), drop: rnd() < 0.1 ? 0 : log(0.001, 30),
    hard: rnd(), pool: rnd() < 0.2 ? Math.round(rnd()) : rnd(), ring: any({ none: 1, metal: 1, wood: 1 }), depth: log(0.0005, 10), slope: rnd() < 0.1 ? 0 : log(0.01, 300), sites: 1 + Math.floor(rnd() * 24), air: rnd() < 0.1 ? 0 : log(0.01, 20), bubbleSize: log(0.2, 5),
    gas: rnd() < 0.5 ? 0 : log(0.001, 500), gasR: log(1, 300), place: any(FC.PLACES), wet: 3 * rnd(), distance: log(0.2, 300), seed: 1 + Math.floor(rnd() * 1e6), loop: 5 });
  const t = Date.now(); let ok = true, why = '';
  try { const r = FC.render(p, 44100); if (!r.left.every(Number.isFinite) || !r.right.every(Number.isFinite)) { ok = false; why = 'invalid numbers'; } else if (!(r.info.rmsPa > 1e-10)) silent++; } catch (e) { ok = false; why = e.message; }
  slowest = Math.max(slowest, Date.now() - t); n++; if (!ok && bad++ < 3) console.log(why, JSON.stringify(p));
}
check(!bad, `${n} random settings rendered without errors; ${silent} silent; slowest ${slowest} ms`);
console.log(failed ? failed + ' checks failed.' : 'All checks passed.'); process.exit(failed ? 1 : 0);
