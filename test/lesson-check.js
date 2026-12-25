// Checks the tutorial lessons: the sums in the text, the sounds, the answers, and the pages themselves.
//   bun test/lesson-check.js 1       checks lesson 1; use 1, 2, 3 or 4. Several can run at once.
const fs = require('fs'), path = require('path'), { open, sleep } = require('./browser.js'), FC = require('./fluid-lib.js').loadCore();
const which = Number(process.argv[2] || 1), RATE = 44100, PI = Math.PI, dir = path.join(__dirname, '..', 'lessons');
const FILE = ['why-a-brook-babbles', 'why-honey-is-silent', 'why-mud-goes-plop', 'how-plinks-become-a-roar'][which - 1] + '.html';
const html = fs.readFileSync(path.join(dir, FILE), 'utf8'), Sound = require('../lessons/sound.js'), mod = { exports: {} };
new Function('module', 'require', html.match(/<script id="lesson">([\s\S]*?)<\/script>/)[1])(mod, () => Sound);
const Lesson = mod.exports, text = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
let failed = 0, page;
const check = (ok, what) => { if (!ok) failed++; console.log((ok ? 'Pass: ' : 'FAIL: ') + what); };
const n = v => Math.round(v).toLocaleString('en-GB'), near = (a, b, share) => Math.abs(a / b - 1) < share;
const fluid = k => Object.assign({}, FC.DEFAULTS, FC.FLUIDS[k]), scene = w => FC.PRESETS.find(s => s.name.startsWith(w)).p;
const power = (x, hz) => { let a = 0, b = 0; for (let i = 0; i < x.length; i++) { const p = 2 * PI * hz * i / RATE; a += x[i] * Math.cos(p); b += x[i] * Math.sin(p); } return a * a + b * b; };
const strongest = (x, lo, hi) => { let best = 0, at = 0; for (let f = lo; f <= hi; f *= 1.005) { const s = power(x, f); if (s > best) { best = s; at = f; } } return at; };
const parts = (name, o) => Lesson.render(name, RATE, o).parts, rms = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
const smooth = x => { const m2 = x.reduce((s, v) => s + v * v, 0) / x.length; return x.reduce((s, v) => s + v ** 4, 0) / x.length / m2 / m2; };   // 3 for steady noise, more when spiky

// 1. Work every figure out again, without using the lesson's own code, and look for it in the text.
//    Then measure the sounds. Extremes are settings for the visitor's own sound.
let figures, answers, extremes;
const says = list => list.forEach(s => check(text.includes(s), 'the text says "' + s + '"'));
if (which === 1) {
  const k = Math.sqrt(3 * 1.4 * 101325 / 998);
  says([`about ${n(Math.round(3 * 1.4 * 101325 / 100) * 100)}`, `425,600 by 998 is ${n(425600 / 998)}`, `square root of 426 is ${Math.sqrt(426.42).toFixed(2)}`, `to get ${(k / 2 / PI).toFixed(2)}`,
    `Radius 1 millimetre: 3,290 hertz`, `Radius 2 millimetres: ${n(3290 / 2)} hertz`, `Radius 4 millimetres: ${n(3290 / 4)} hertz`, `rings at ${n(3290 / 8)} hertz when it is deep`, `about ${Math.SQRT2.toFixed(2)} times`]);
  check(near(k / 2 / PI * 1000, 3290, 0.002) && near(FC.bubble(0.002, FC.DEFAULTS).f, 1645, 0.005), 'the rule agrees with the synthesiser');
  check(near(FC.render(Object.assign({}, scene('Brook'), { loop: 5 }), RATE).info.bubbles, 50000, 0.1), 'the synthesiser\'s brook does make about 50,000 bubbles a second');
  parts('three').forEach((x, i) => { const want = 3290 / 2 ** i / Math.sqrt(1 - 1 / 6), f = strongest(x, want * 0.6, want * 1.6); check(near(f, want, 0.02), `bubble ${i + 1} of three rings at ${n(f)} Hz, ${n(want)} expected at its depth`); });
  const r = parts('rise'), late = x => strongest(x.slice(0.07 * RATE, 0.2 * RATE), 300, 800); check(near(late(r[1]) / late(r[0]), Math.SQRT2 * Math.sqrt(5 / 6), 0.03), `the rising bubble goes from ${n(late(r[0]))} to ${n(late(r[1]))} Hz`);
  const s = parts('rates').map(smooth); check(s[0] > 2 * s[1] && s[1] > 1.3 * s[2], 'more bubbles sound smoother: ' + s.map(v => v.toFixed(1)).join(', '));
  answers = [['five', 658, /^Yes/], ['five', 16450, /multiplied/], ['five', 1316, /radius/], ['five', 100, /^Not quite/], ['top', 580, /^Yes/], ['top', 579.5, /^Yes/], ['top', 291, /divided/], ['top', 822, /octave/], ['top', 412.4, /added/], ['top', NaN, /^Type/]];
  extremes = [[0.5, 1], [0.5, 3000], [15, 1], [15, 3000]].map(([size, rate]) => ({ size, rate }));
}
if (which === 2) {
  const top = 1420 * 9.81 * 0.1, v = top * 1e-4 / 30, flow = (k, o) => FC.flow(Object.assign(fluid(k), { depth: 0.01, slope: 10, rock: 0.01 }, o));
  says([`0.1 is ${n(top)}`, `That makes ${(top * 1e-4).toFixed(4)}`, `is ${v.toFixed(5)} metres per second`, `get ${(v * 1000).toFixed(1)} millimetres`, `get ${n(998 * 9.81 * 0.1 * 1e-4 / 0.003)} metres per second`,
    `about ${(1420 * v * 0.01 / 10).toFixed(4)}`, `really runs at about ${flow('water').speed.toFixed(1)} metres`, `every ${(1000 / (3290 * Math.sqrt(998 / 1420))).toFixed(2)} milliseconds`, `fades in ${(1000 / FC.bubble(0.001, fluid('honey')).beta).toFixed(2)} milliseconds`, `only ${(1420 / 998).toFixed(1)} times as heavy`,
    ...[['Water', 'water'], ['Oil', 'oil'], ['Maple syrup', 'syrup']].map(([a, k]) => { const b = FC.bubble(0.003, fluid(k)); return `${a}: ${n(b.f / b.beta)} swings`; })]);
  for (const k of ['water', 'oil', 'syrup', 'honey']) { const a = Sound.bubble(3, Sound.FLUIDS[k]), b = FC.bubble(0.003, fluid(k)); check(near(a.fade, b.beta, 0.02) && FC.FLUIDS[k].mu === Sound.FLUIDS[k].mu && FC.FLUIDS[k].rho === Sound.FLUIDS[k].rho, `${k}: the lesson and the synthesiser agree on the fading, ${n(a.fade)} per second, ${a.swings.toFixed(1)} swings`); }
  check(near(flow('honey').speed, v, 0.01), 'the synthesiser gives honey the same speed');
  const spl = w => FC.render(Object.assign({}, scene(w), { loop: 5 }), RATE).info.spl, gap = spl('Brook') - spl('Honey'); check(gap > 54 && gap < 66, `honey is ${gap.toFixed(0)} dB quieter than the brook in the synthesiser`);
  const q = parts('quieter').map(rms); check(near(q[0] / q[1], 10, 0.01) && near(q[0] / q[2], 100, 0.01), 'the three levels are 20 dB apart');
  answers = [['times', 10000, /^Yes/], ['times', 0.0001, /Turn it round/], ['speed', 4.6, /^Yes/], ['speed', 0.0046, /metres per second/], ['speed', 13.9, /3 times/], ['speed', 464, /twice/], ['reynolds', 6000, /^Yes/], ['reynolds', 5.99, /Now divide/], ['swings', 0.2, /^Yes/], ['swings', 0.19, /^Yes/], ['swings', 5.1, /other way/], ['power', 1e6, /^Yes/], ['power', 600, /six tens/], ['power', 1000, /pressure/], ['power', NaN, /^Type/]];
  extremes = [[0.001, 1], [0.001, 20], [100, 1], [100, 20]].map(([sticky, size]) => ({ sticky, size }));
}
if (which === 3) {
  const c = 331.3 * Math.sqrt(1 + 90 / 273.15), k = c / 2 / PI * Math.sqrt(PI / 1.7 / 2.6) * 1000;
  check(near(k, 51000, 0.01), `the rule's 51,000 is ${n(k)} for the shape used in the synthesiser`);
  says([`51,000 divided by 25 is ${n(51000 / 25)}`, `times 0.5 is ${n(51000 / 25 * 0.5)} hertz`, `Cubed, that is 2.5 times 2.5 times 2.5, which is ${(2.5 ** 3).toFixed(1)}`, `Times 4 is ${(4 * 2.5 ** 3).toFixed(1)}. Times pi is ${n(4 * PI * 2.5 ** 3)}. Divided by 3 is ${(4 / 3 * PI * 2.5 ** 3).toFixed(1)}`]);
  for (const k of ['mud', 'porridge', 'lava']) { const a = Lesson.burst(0.025, fluid(k), Sound.random(3), RATE), b = FC.burst(0.025, fluid(k), Sound.random(3), RATE); check(a.length === b.length && a.every((v, i) => v === b[i]), k + ': the lesson\'s burst is the same as the synthesiser\'s'); }
  const ms = FC.burst(0.025, fluid('mud'), Sound.random(3), RATE).length / RATE * 1000; check(ms < 10, `one mud bubble lasts ${ms.toFixed(1)} ms`);
  const h = parts('holes').map(x => strongest(x.slice(0.2 * RATE), 80, 600)); check(near(h[1] / h[0], 2, 0.03) && near(h[2], h[1], 0.03), `fixed holes sound at ${n(h[0])} and ${n(h[1])} Hz, and the growing one ends at ${n(h[2])}`);
  const centre = x => { let a = 0, b = 0; for (let f = 40; f < 12000; f *= 1.03) { const s = power(x, f) * f; a += s; b += s * Math.log(f); } return Math.exp(b / a); };
  const z = parts('sizes').map(centre), t = parts('thick').map(centre); check(z[0] > 1.5 * z[1] && z[1] > 1.5 * z[2], 'bigger bubbles are deeper: ' + z.map(n).join(', ') + ' Hz'); check(t[0] > 1.15 * t[1], 'mud pops deeper than water: ' + t.slice(0, 2).map(n).join(', ') + ' Hz');
  const loud = [0.001, 0.5, 10].map(mu => { let s = 0; for (let k = 1; k <= 20; k++) s += Math.max(...Lesson.burst(0.025, Object.assign(fluid('mud'), { mu }), Sound.random(k), RATE).map(Math.abs)) / 20; return s; }); check(loud[0] > 1.2 * loud[1] && loud[1] > 1.2 * loud[2], 'thicker liquids pop more quietly: ' + loud.map(v => v.toFixed(3)).join(', ') + ' Pa at 1 m');
  const flat = x => { const p = []; for (let f = 200; f < 8000; f *= 1.03) p.push(power(x, f) + 1e-9); p.sort((a, b) => a - b); return p[p.length - 1] / p[p.length >> 1]; }, f = parts('thick').map(flat); check(f[2] < f[1], 'the thickest has the weakest note: strongest against middling ' + f.map(v => v.toFixed(0)).join(', '));
  const [pop, rush] = parts('lava').map(x => { const e = []; for (let i = 0; i + 441 <= x.length; i += 441) e.push(rms(x.slice(i, i + 441))); const m = Math.max(...e); return { at: e.indexOf(m) * 10, long: e.filter(v => v > m / 4).length * 10 }; }); check(pop.at < 20 && rush.at > 50 && rush.long > 2 * pop.long, `the mud pops at ${pop.at} ms and lasts ${pop.long}; the lava is loudest at ${rush.at} ms and lasts ${rush.long}`);
  answers = [['big', 255, /^Yes/], ['big', 510, /Now multiply/], ['big', 127.5, /square root first/], ['wider', 2, /^Yes/], ['wider', 4, /square root/], ['pops', 15, /^Yes/], ['pops', 15.29, /^Yes/], ['pops', 0.0654, /other way/], ['pops', NaN, /^Type/]];
  extremes = []; for (const size of [3, 150]) for (const gas of [0.02, 50]) for (const sticky of [0.001, 100]) extremes.push({ size, gas, sticky }); extremes.push({ size: 7, gas: 0.6, sticky: 3 }, { size: 150, gas: 50, sticky: 100 });
}
if (which === 4) {
  const W = FC.render(Object.assign({}, scene('Large'), { loop: 5 }), RATE).info; check(near(W.bubbles, 7e7, 0.05), `the synthesiser's large waterfall makes ${n(W.bubbles / 1e6)} million bubbles a second`);
  check(scene('Large').drop === 12 && near(scene('Large').width, 0.5, 0.1), 'the waterfall in the text has the synthesiser\'s height and width');
  says([`about ${n(Math.sqrt(2 * 9.81 * 12) / 0.5)} times a second`, `With 10 bubbles a second there are ${10 * 0.005} rings`]);
  const c = parts('counts').map(smooth); check(c[0] > 3 * c[1] && c[1] > c[2] && c[2] > c[3] && Math.abs(c[3] - 3) < 0.3, 'more bubbles are closer to steady noise, which scores 3: ' + c.map(v => v.toFixed(1)).join(', '));
  const [w, real, shaped] = parts('wash'), a = FC.analyze(real, RATE), b = FC.analyze(shaped, RATE), e = FC.bandError(a, b); check(e < 1.2 && FC.bandError(FC.analyze(w, RATE), a) > 5 && Math.abs(smooth(shaped) - 3) < 0.4, `shaped noise is within ${e.toFixed(1)} dB of the real bubbles, white noise is ${FC.bandError(FC.analyze(w, RATE), a).toFixed(1)} dB away`);
  const raw = name => Lesson.render(name, RATE).samples; for (const s of [1, 2, 3, 4]) { const x = FC.analyze(parts('build' + s)[0], RATE); console.log(`      stage ${s}: centre ${n(x.centroid)} Hz, flutter ${x.fluct.toFixed(1)} dB, ${(raw('build' + s).length / RATE).toFixed(1)} s`); }
  const m = parts('mistake').map(smooth); check(m[1] > 1.5 * m[0], 'a few loud bubbles are spikier: ' + m.map(v => v.toFixed(1)).join(', '));
  answers = [['overlap', 50, /^Yes/], ['overlap', 50000, /0\.005/], ['million', 1000, /^Yes/], ['million', 1e6, /in step/], ['stand', 10, /^Yes/], ['stand', 100, /square root/], ['stand', 9.95, /^Yes/], ['landing', 15.34, /^Yes/], ['landing', 15, /^Not quite|^Yes/], ['landing', 235, /square root/], ['landing', 10.8, /left out the 2/], ['landing', NaN, /^Type/]];
  extremes = [[1, 1], [20000, 1], [1, 15], [20000, 15]].map(([rate, size]) => ({ rate, size }));
}
const names = [...html.matchAll(/data-sound="(\w+)"/g)].map(m => m[1]);
for (const [name, o] of [...names.map(k => [k]), ...extremes.map(o => ['own', o])]) {
  const t = Date.now(), r = Lesson.render(name, RATE, o), ms = Date.now() - t, pk = r.samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const mute = o && /no sound/.test(Lesson.report(o));
  check((mute ? pk === 0 : pk > 0.05) && pk <= 0.901 && r.samples.every(isFinite) && ms < 1500, `${name}${o ? ' ' + JSON.stringify(o) : ''}: ${(r.samples.length / RATE).toFixed(1)} s, peak ${pk.toFixed(2)}, made in ${ms} ms${o ? '. ' + Lesson.report(o) : ''}`);
}

// 2. Answers: right ones, and each likely slip gets its own hint.
for (const [q, x, want] of answers) { const a = Sound.judge(Lesson.QUESTIONS[q], x); check(want.test(a), `answer ${x} for "${q}": ${a}`); }

// 3. The page itself, in a browser, with real key presses.
async function main() {
  page = await open('lessons/' + FILE);
  const run = js => page.run(js), enter = () => page.key('Enter', 'Enter', 13, 0, '\r'), txt = id => run(`document.getElementById('${id}').textContent`), focus = id => run('document.activeElement.id').then(v => v === id);
  check(await run("[...document.querySelectorAll('input')].every(e => e.labels.length === 1)"), 'every input has a label');
  check(await run("(() => { const a = [...document.querySelectorAll('[id]')].map(e => e.id); return new Set(a).size === a.length && [...document.querySelectorAll('button[data-sound]')].every(b => document.getElementById(b.dataset.sound + '-status')); })()"), 'every sound has a place to report its result, and no name is used twice');
  check(await run("(() => { let last = 0; return [...document.querySelectorAll('h1,h2,h3')].every(h => { const v = +h.tagName[1], ok = v <= last + 1; last = v; return ok; }); })()"), 'headings are in order');
  check(await run("[...document.querySelectorAll('svg')].every(s => s.getAttribute('aria-hidden') === 'true' && s.closest('figure').querySelector('figcaption').textContent.trim())"), 'every picture is hidden from screen readers and has a figcaption');
  for (const id of Object.keys(Lesson.QUESTIONS)) {
    await run(`document.getElementById('${id}').focus(); document.getElementById('${id}').value = '${Lesson.QUESTIONS[id].answer}'`); await enter(); await sleep(150);
    check(/^Yes/.test(await txt(id + '-status')) && await focus(id), `Enter checks "${id}" and keeps focus`);
  }
  const click = s => run(`document.querySelector('[data-sound=${s}]').click()`);
  await click(names[0]); await sleep(100); await click(names[0]); check(await txt(names[0] + '-status') === 'Stopped.', 'pressing a play button again stops the sound');
  for (const s of names) { await click(s); await sleep(60); }
  await click(names[0]); await sleep(Lesson.render(names[0], RATE).samples.length / RATE * 1000 + 700);
  check(await txt(names[0] + '-status') === 'Finished.' && (names.length < 2 || await txt(names[names.length - 1] + '-status') === ''), 'each new sound replaces the last');
  const boxes = await run("[...document.querySelectorAll('#own input')].map(e => [e.id, e.max, e.defaultValue])"), [id, max, usual] = boxes[boxes.length - 1];
  await run(`document.getElementById('${id}').focus(); document.getElementById('${id}').value = '999999'`); await enter(); await sleep(300);
  check(await run(`document.getElementById('${id}').value`) === max && await focus(id) && await txt('own-status') === '', 'Enter plays my sound, corrects the range, keeps focus and stays quiet');
  await enter(); await sleep(150); check(await txt('own-status') === 'Stopped.', 'the same request again stops it');
  await run(`document.getElementById('${id}').value = '${usual}'`); await enter(); const o = Object.fromEntries(boxes.map(b => [b[0], +b[2]])); await sleep(Lesson.render('own', RATE, o).samples.length / RATE * 1000 + 900);
  check(await txt('own-status') === 'Finished. ' + Lesson.report(o) && await focus(id), 'then reports: ' + await txt('own-status'));
  const links = await run("[...document.querySelectorAll('a')].map(a => a.getAttribute('href'))"); check(links.every(l => fs.existsSync(path.join(dir, l))), 'links point at real files: ' + links.join(', '));
  check(!page.errors.length, 'no script errors ' + page.errors.join('; '));
  if (process.argv[3]) { const h = await run('document.documentElement.scrollHeight'), s = await page.send('Page.captureScreenshot', { captureBeyondViewport: true, format: 'png', clip: { x: 0, y: 0, width: 760, height: Math.min(h, 4000), scale: 0.6 } }); fs.writeFileSync(process.argv[3], Buffer.from(s.data, 'base64')); }
}
try { await main(); } catch (err) { failed++; console.log('FAIL: ' + err.message); }
if (page) await page.close();
console.log(failed ? failed + ' checks failed.' : 'All checks passed.'); process.exit(failed ? 1 : 0);
