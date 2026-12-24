// Opens the synthesiser in headless Edge or Chrome and drives it with real key presses.
//   bun test/browser-check.js controls     labels, Alt+G, Alt+S and focus, silence, tuning to a recording
//   bun test/browser-check.js auto         changes are silent until Alt+G, then play at once, using real key presses
//   bun test/browser-check.js scenes       plays every scene; add a share such as 1/2 to split the work
const { open, sleep } = require('./browser.js'), path = require('path');
const [part = 'controls', share = '1/1'] = process.argv.slice(2), [mine, of] = share.split('/').map(Number);
let failed = 0, page;
const check = (ok, what) => { if (!ok) failed++; console.log((ok ? 'Pass: ' : 'FAIL: ') + what); };
const run = js => page.run(js), altG = () => page.key('g', 'KeyG', 71, 1), altS = () => page.key('s', 'KeyS', 83, 1), status = () => run("document.getElementById('status').textContent");
const playing = () => run("document.getElementById('stop').getAttribute('aria-disabled') === 'false'");
async function until(re, ms = 20000) { const t = Date.now(); let s; while (Date.now() - t < ms) { s = await status(); if (re.test(s)) return s; await sleep(50); } return 'timed out: ' + s; }
const DONE = /^Generated|failed/, HEARD = /Playing\.|Silent|failed/, clear = () => run("document.getElementById('status').textContent = ''"), set = (id, v) => run(`(e => { e.focus(); e.value = '${v}'; e.dispatchEvent(new Event('change', { bubbles: true })); })(document.getElementById('${id}'))`);

async function controls() {
  check(await run("[...document.querySelectorAll('#params input, #params select')].every(e => e.labels.length && document.getElementById(e.getAttribute('aria-describedby')))"), 'every control has a label and a hint');
  await run("window.moves = 0; addEventListener('focusin', () => moves++); addEventListener('focusout', () => moves++); document.getElementById('loop').value = '5'");
  for (const id of ['mu', 'fluid', 'seed', 'gen', 'replay', 'stop']) {
    await run(`document.getElementById('${id}').focus(); moves = 0; document.getElementById('status').textContent = ''`);
    await altG(); const s = await until(DONE); await sleep(100);
    check(/^Generated/.test(s) && await playing() && await run('document.activeElement.id') === id && await run('moves') === 0, `Alt+G from "${id}" plays and leaves focus there`);
  }
  for (const id of ['mu', 'fluid', 'gen']) {
    await run(`document.getElementById('${id}').focus()`); await altG(); await until(DONE); await run('moves = 0'); await altS();
    check(await status() === 'Stopped.' && !await playing() && await run('document.activeElement.id') === id && await run('moves') === 0, `Alt+S from "${id}" stops and leaves focus there`);
  }
  await altS(); check(await status() === 'Nothing is playing.', 'Alt+S with nothing playing says so');
  await altG(); await until(DONE);
  await run("document.getElementById('stop').focus(); document.getElementById('stop').click()"); check(!await playing() && await run('document.activeElement.id') === 'stop', 'Stop stops, and keeps focus');
  await set('fluid', 'honey'); check(await run("document.getElementById('mu').value") === '10', 'choosing honey fills in its viscosity');
  await set('mu', '3'); check(await run("document.getElementById('fluid').value") === 'custom', 'changing a property makes the fluid Custom');
  await set('surface', 'metal'); check(await run("document.getElementById('ring').value") === 'metal', 'choosing sheet metal fills in its ring');
  await set('distance', '9999'); await altG(); await until(DONE); check(await run("document.getElementById('distance').value") === '300', 'an out-of-range value is brought into range');
  await set('slope', '0'); await run("document.getElementById('status').textContent = ''"); await altG(); const s = await until(DONE); check(/Silent/.test(s) && await playing(), 'still fluid stays in play mode: ' + s);
  await clear(); await set('slope', '20'); check(/Playing\./.test(await until(HEARD)), 'making it flow again plays without Alt+G');
  await set('slope', '0'); await until(/Silent/); await altS(); check(await status() === 'Stopped.' && !await playing(), 'Alt+S leaves play mode during silence');
  await run("[...document.querySelectorAll('#presets button')][0].click(); document.getElementById('loop').value = '5'");
  const doc = await page.send('DOM.getDocument'), node = await page.send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#file' });
  await page.send('DOM.setFileInputFiles', { nodeId: node.nodeId, files: [path.join(__dirname, 'recordings', 'water-brook-over-rocks-819768.mp3')] });
  check(/^Recording measured/.test(await until(/^Recording measured|Could not|silent/)), 'a recording loads: ' + await status());
  await run("document.getElementById('playref').click()"); check(await playing(), 'the recording plays');
  await set('drop', '0.3'); await sleep(1500); check(await status() === 'Playing the recording.', 'a change while the recording plays does not interrupt it');
  await run("document.getElementById('fit').focus(); document.getElementById('fit').click()"); await sleep(1500);
  await altS(); check(/cancelled/.test(await status()), 'tuning can be cancelled');
  await run("document.getElementById('fit').click()"); const t = Date.now(), done = await until(/^Tuning finished|failed/, 90000);
  check(/^Tuning finished/.test(done) && await playing(), `${done} (${Math.round((Date.now() - t) / 1000)} s)`);
}
async function auto() {
  const val = id => run(`document.getElementById('${id}').value`), focus = id => run(`document.getElementById('${id}').focus()`), up = () => page.key('ArrowUp', 'ArrowUp', 38);
  const tab = () => page.key('Tab', 'Tab', 9), type = async s => { await run('document.activeElement.select()'); for (const c of s) await page.key(c, '', c.charCodeAt(0), 0, c); };
  const starts = () => run('window.starts'), settle = async () => { await until(HEARD); await sleep(100); };
  await run("window.starts = 0; (s => { AudioBufferSourceNode.prototype.start = function () { starts++; return s.apply(this, arguments); }; })(AudioBufferSourceNode.prototype.start); document.getElementById('loop').value = '5'; window.moves = 0; addEventListener('focusin', () => moves++); addEventListener('focusout', () => moves++)");
  // Stopped: nothing may start, whatever is changed.
  const quiet = async what => { await sleep(900); check(await starts() === 0 && !await playing(), what + ' while stopped does not start playback'); };
  await focus('sites'); await up(); await quiet('an arrow press'); check(await val('sites') === '15', 'but it does change the value');
  await focus('drop'); await type('0.2'); await tab(); await quiet('typing a number and pressing Tab');
  await focus('fluid'); await page.key('ArrowDown', 'ArrowDown', 40); await quiet('choosing a fluid');
  await run("document.getElementById('newseed').click()"); await quiet('New random seed');
  await run("[...document.querySelectorAll('#presets button')][0].click()"); await quiet('a scene'); check(/Press Alt\+G to play/.test(await status()), 'the scene says how to play it');
  await run("document.getElementById('loop').value = '5'"); await altG(); await until(DONE); check(await playing() && await starts() === 1, 'Alt+G then starts play mode');
  // Bubble sizes that make no difference: say so, and do not play the same sound again
  let same = await starts(); await focus('gasR'); await clear(); await up(); await sleep(900);
  check(/^No effect: no gas/.test(await status()) && await starts() === same && await val('gasR') === '10.1', 'gas bubble size with no gas says so and does not replay: ' + await status());
  await run("document.getElementById('gas').value = '1'"); await clear(); await up(); await settle(); check(await starts() === same + 1 && /^Playing/.test(await status()), 'with gas released, gas bubble size plays');
  await run("document.getElementById('gas').value = '0'"); await focus('bubbleSize'); await clear(); await up(); await settle(); check(await starts() === same + 2 && await val('bubbleSize') === '1.01', 'trapped bubble size plays');
  await run("document.getElementById('air').value = '0'"); await focus('air'); await run("document.activeElement.dispatchEvent(new Event('change', { bubbles: true }))"); await clear(); await settle(); same = await starts();
  await focus('bubbleSize'); await clear(); await up(); await sleep(900); check(/^No effect: no air/.test(await status()) && await starts() === same, 'trapped bubble size with no trapped air says so and does not replay');
  await altS(); await clear(); await focus('gasR'); await up(); await sleep(900); check(/^No effect/.test(await status()) && await starts() === same, 'the message is also given while stopped');
  await run("[...document.querySelectorAll('#presets button')][0].click()"); check(await val('bubbleSize') === '1', 'a scene sets trapped bubble size back to 1');
  await altG(); await until(DONE); await run("starts = 1; document.getElementById('sites').value = '14'");
  await focus('sites'); await run('moves = 0'); await clear(); await up(); await settle();
  check(await playing() && await val('sites') === '15' && await run('moves') === 0, 'one arrow press plays the new value and leaves focus there: ' + await status());
  let n = await starts(); await clear(); for (let i = 0; i < 5; i++) await up(); await settle();
  check(await val('sites') === '20' && await starts() === n + 1, 'five quick arrow presses play once, with the last value');
  await run("document.getElementById('loop').value = '45'"); await clear(); await up(); await sleep(450); const t = Date.now(); await val('sites'); const wait = Date.now() - t;
  check(await playing() && await status() === '' && wait < 200, `while the next sound is worked out, the old one plays and the page answers in ${wait} ms`);
  await altS(); await sleep(3000); check(!await playing() && await status() === 'Stopped.', 'Alt+S also cancels a sound still being worked out');
  n = await starts(); await up(); await sleep(900); check(await starts() === n && !await playing(), 'after Alt+S an arrow press is silent again');
  await run("document.getElementById('loop').value = '5'");
  // Arrow steps. Each entry: control, value to start from, key, whether Control is held, value expected
  const down = m => page.key('ArrowDown', 'ArrowDown', 40, m), upm = m => page.key('ArrowUp', 'ArrowUp', 38, m), CTRL = 2;
  for (const [id, from, k, m, want] of [['mu', 0.001, upm, 0, 0.00101], ['drop', 0.07, upm, 0, 0.071], ['width', 0.03, upm, 0, 0.0303], ['width', 0.0303, down, 0, 0.03], ['rho', 1000, upm, 0, 1010], ['yieldPa', 0, upm, 0, 0.1],
    ['tempC', -20, upm, 0, -19.8], ['hard', 0.9, down, 0, 0.89], ['gainDb', 0, down, 0, -0.1], ['sites', 14, upm, 0, 15], ['drop', 0.07, upm, CTRL, 1.07], ['rho', 1000, down, CTRL, 999], ['pool', 0.5, upm, CTRL, 1], ['mu', 0.0001, down, 0, 0.0001]]) {
    await run(`document.getElementById('${id}').value = '${from}'`); await focus(id); await k(m); const got = Number(await val(id));
    check(got === want && await run('document.activeElement.id') === id, `${m ? 'Control with ' : ''}${k === down ? 'Down' : 'Up'} Arrow takes ${id} from ${from} to ${got}`);
  }
  const lost = await run("[...document.querySelectorAll('#params input')].filter(e => { const s = e.value; let bad = false; for (const v of [e.min, e.max, '0']) { if (+v < +e.min) continue; for (const key of ['ArrowUp', 'ArrowDown']) { e.value = v; e.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); const n = +e.value, stuck = n === +v && (key === 'ArrowUp' ? +v < +e.max : +v > +e.min); if (stuck || n < +e.min || n > +e.max) bad = true; } } e.value = s; return bad; }).map(e => e.id).join(' ')");
  check(lost === '', 'no number gets stuck or leaves its range ' + lost);
  await run("[...document.querySelectorAll('#presets button')][0].click(); document.getElementById('loop').value = '5'"); await altG(); await until(DONE); n = await starts();
  await focus('drop'); await type('0.2'); await sleep(900); check(await starts() === n, 'typing a number does nothing until it is finished');
  await clear(); await tab(); await type('0.'); await settle(); check(await playing() && await run("document.activeElement.id") === 'hard' && await run("document.activeElement.value !== '0.9'"), 'Tab applies it, and typing in the next field is not disturbed');
  await focus('drop'); await type('0.3'); await clear(); await altG(); await until(DONE); await altS(); n = await starts(); await tab(); await sleep(900);
  check(!await playing() && await starts() === n, 'after Alt+G and Alt+S, leaving the field does not start it again');
  await altG(); await until(DONE); await run("document.getElementById('fluid').value = 'water'");
  await focus('fluid'); await clear(); await page.key('ArrowDown', 'ArrowDown', 40); await until(HEARD); check(await playing() && await val('fluid') === 'seawater' && await val('rho') === '1025', 'an arrow press in the fluid list fills in the properties and plays');
  await clear(); await run("document.getElementById('newseed').click()"); await until(HEARD); check(await playing(), 'New random seed plays');
}
async function scenes() {
  const names = await run("[...document.querySelectorAll('#presets button')].map(b => b.textContent)");
  await altG(); await until(DONE);
  for (let i = 0; i < names.length; i++) if (i % of === mine - 1) {
    await run(`document.querySelectorAll('#presets button')[${i}].click()`); const s = await until(HEARD);
    check(/Playing\./.test(s) && await playing(), names[i] + '. ' + s);
  }
}
try { page = await open('fluid-synthesiser.html'); await ({ scenes, auto }[part] || controls)(); check(!page.errors.length, 'no script errors ' + page.errors.join('; ')); } catch (e) { failed++; console.log('FAIL: ' + e.message); }
if (page) await page.close();
console.log(failed ? failed + ' checks failed.' : 'All checks passed.'); process.exit(failed ? 1 : 0);
