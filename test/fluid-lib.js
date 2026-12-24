// Shared helpers: load the synthesis core from the HTML page, read and write audio, print measurements.
// Runs in Bun. Needs ffmpeg on the PATH to decode the recordings.
const fs = require('fs'), path = require('path');
exports.PAGE = path.join(__dirname, '..', 'fluid-synthesiser.html');
exports.RECORDINGS = path.join(__dirname, 'recordings');
exports.OUTPUT = path.join(__dirname, 'output');

// change: optional function that alters the source text first, for experiments
exports.loadCore = function (file = exports.PAGE, change = t => t) {
  const t = change(fs.readFileSync(file, 'utf8'));
  if (file.endsWith('.js')) { const g = {}; new Function('self', 'module', t)(g, undefined); return g.FluidCore; }
  const g = {};
  new Function('self', 'module', t.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1])(g, undefined);
  return g.FluidCore;
};

// Decodes up to `seconds` of audio, from `start` seconds in, to 44.1 kHz stereo.
exports.readAudio = function (file, start = 0, seconds = 20) {
  const r = Bun.spawnSync(['ffmpeg', '-v', 'error', '-ss', String(start), '-t', String(seconds), '-i', file, '-ar', '44100', '-ac', '2', '-f', 'f32le', 'pipe:1']);
  if (r.exitCode !== 0) throw Error('ffmpeg could not decode ' + file + ': ' + r.stderr.toString());
  const b = r.stdout, a = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~7))), n = a.length / 2;
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = a[2 * i]; R[i] = a[2 * i + 1]; }
  return { fs: 44100, L, R };
};

exports.writeWav = function (file, L, R, rate, peakDb = -3) {
  let pk = 1e-12; for (let i = 0; i < L.length; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
  const g = Math.pow(10, peakDb / 20) / pk, n = L.length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(L[i] * g * 32767), 44 + i * 4); b.writeInt16LE(Math.round(R[i] * g * 32767), 46 + i * 4); }
  fs.writeFileSync(file, b);
};

exports.describe = function (a) {
  const oct = []; for (let i = 0; i + 2 < a.bands.length; i += 3) oct.push(Math.round(10 * Math.log10(a.bands.slice(i, i + 3).reduce((s, v) => s + 10 ** (v / 10), 0))));
  return [
    '  Octave bands in dB of the total, centred on 63, 125, 250, 500, 1000, 2000, 4000 and 8000 Hz: ' + oct.join(', '),
    `  Centre of the spectrum: ${Math.round(a.centroid)} Hz`,
    `  Chirps: ${a.chirps.toFixed(1)} per second, pitch ${a.p10} to ${a.p90} Hz, middle ${a.p50} Hz`,
    `  Level flutter ${a.fluct.toFixed(1)} dB, loud moments ${a.peaks.toFixed(1)} dB above average, quiet moments ${(-a.floor).toFixed(1)} dB below`,
    `  Tone clarity ${a.tone.toFixed(1)} dB`
  ].join('\n');
};
