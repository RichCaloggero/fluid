// Measures the recordings and the synthesiser with the same ruler.
//   bun test/compare.js recordings [word]        measure the real recordings
//   bun test/compare.js scenes [word] [seed]     render scenes to test/output, measure them, and compare each with its recording
//   bun test/compare.js summary [seed]           one line per scene
// A word limits the run to names containing it, or use a share such as 1/4 to split the work between several runs.
const lib = require('./fluid-lib.js'), fs = require('fs'), path = require('path');
const [mode, word = '', seed = '1'] = process.argv.slice(2), RATE = 44100;
const FC = lib.loadCore(process.env.FLUID_CORE || lib.PAGE);
// Where in each long recording to start measuring, in seconds, to avoid handling noise and speech
// For the lava lake, only 5 seconds are used: the loud pops elsewhere are rocks falling in, which the synthesiser does not model
const START = { 'mud-volcanoes': 100, 'mud-pots': 20, 'lava-lake': 7 }, LENGTH = { 'lava-lake': 5 };
const files = fs.readdirSync(lib.RECORDINGS).filter(f => /\.(mp3|wav|ogg|flac)$/i.test(f)).sort();
const measureFile = f => { const k = Object.keys(START).find(s => f.startsWith(s)), w = lib.readAudio(path.join(lib.RECORDINGS, f), k ? START[k] : 0, LENGTH[k] || 20); return FC.analyze(FC.mix(w.L, w.R), w.fs); };
const share = word.match(/^(\d+)\/(\d+)$/);
const pick = (list, name) => list.filter((x, i) => share ? i % share[2] === share[1] - 1 : name(x).toLowerCase().includes(word.toLowerCase()));

if (mode === 'recordings') for (const f of pick(files, f => f)) console.log(f + '\n' + lib.describe(measureFile(f)) + '\n');
else if (mode === 'scenes' || mode === 'summary') {
  fs.mkdirSync(lib.OUTPUT, { recursive: true });
  for (const s of pick(FC.PRESETS, s => s.name)) {
    const t0 = Date.now(), r = FC.render(Object.assign({}, s.p, { seed: Number(seed) }), RATE), ms = Date.now() - t0;
    const a = FC.analyze(FC.mix(r.left, r.right), RATE), f = s.like && files.find(f => f.startsWith(s.like)), b = f && measureFile(f), F = r.info.flow;
    lib.writeWav(path.join(lib.OUTPUT, s.name.toLowerCase().replace(/[^a-z]+/g, '-') + '-' + seed + '.wav'), r.left, r.right, RATE);
    console.log(`${s.name}: ${r.info.spl.toFixed(0)} dB SPL, rendered in ${ms} ms` + (b && a ? `, spectrum mismatch ${FC.bandError(a, b).toFixed(1)} dB, overall cost ${FC.cost(a, b).toFixed(1)}` : ''));
    if (mode === 'summary') continue;
    console.log(`  Flow ${F.speed.toFixed(3)} m/s, landing at ${F.plunge.toFixed(2)} m/s; per second ${Math.round(r.info.bubbles)} bubbles, ${Math.round(r.info.drops)} drops, ${r.info.bursts.toFixed(1)} bursts`);
    console.log(a ? lib.describe(a) : '  Silent');
    if (b) console.log('  Recording, ' + f + '\n' + lib.describe(b));
    console.log('');
  }
} else console.log('Usage: bun test/compare.js recordings [word] | scenes [word] [seed] | summary [word] [seed]');
