# Testing the fluid synthesiser

These scripts measure the synthesiser and real recordings in the same way, so they can be compared. The synthesiser itself needs nothing but a browser.

## What you need

- [Bun](https://bun.sh), to run the scripts
- [ffmpeg](https://ffmpeg.org) on the PATH, to decode the recordings
- Edge or Chrome, for the browser check only

The scripts load the physics straight from `fluid-synthesiser.html`, so they always test the real page.

## Running the tests

Run these from the project folder.

- `bun test/compare.js recordings` measures the recordings.
- `bun test/compare.js scenes` renders every scene to a WAV file in `test/output`, measures it, and compares it with its recording.
- `bun test/compare.js summary` does the same but prints one line per scene.
- `bun test/physics-check.js` checks the physics against known answers, checks that every loop joins without a click, then tries random settings for 20 seconds.
- `bun test/browser-check.js controls` opens the page in a hidden browser and checks labels, Alt+G, Alt+S, focus, and tuning to a recording.
- `bun test/browser-check.js auto` checks that changes stay silent until Alt+G and then play at once, using real key presses.
- `bun test/browser-check.js scenes` plays every scene in a hidden browser.
- `bun test/lesson-check.js 1` checks lesson 1 of the tutorial: the sums in its text, its sounds, its answers and its page. Use 1, 2, 3 or 4.

After `scenes` or `summary` you can add a word, such as `brook`, to limit the run, and then a random seed. A share such as `1/4` runs a quarter of the work, so four runs can go at once.

## What the measurements mean

- **Spectrum mismatch:** the typical difference between model and recording across 25 third-octave bands, ignoring overall loudness. Bands below 200 Hz count for less, because wind and traffic fill them outdoors. Under 5 dB is a good match.
- **Overall cost:** the mismatch plus penalties for differences in chirps, flutter, loud moments and tone clarity. Tuning tries to lower it.
- **Chirps:** sudden rises in one band. Plain noise scores about 40 per second, so only differences matter.
- **Level flutter:** how much the loudness wanders. A steady river is under 1 dB; mud pots are 6 dB or more.
- **Tone clarity:** how far the strongest pitch stands above the rest. Plain noise scores about 8 dB.

## Limits of the comparison

- The recordings do not say how deep, fast or far away the fluid was. The scenes were tuned to match, so a good match does not prove the physics.
- Each scene is compared with one recording, and was tuned to that same recording.
- The lava lake is compared with only 5 seconds of its recording, because the loud pops elsewhere are rocks falling in.
- Wind, traffic, birds and MP3 compression are in the recordings.
- No single number says whether a fluid sounds real. Listening is the final test.
