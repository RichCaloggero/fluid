# How the fluid synthesiser works

This page explains how the synthesiser makes the sound of a flowing fluid, one stage at a time. You need some school algebra and a little programming, but no background in acoustics.

For a gentler start, [open the tutorial](index.html). Its lessons teach parts of this page step by step, with sounds.

No recordings are used to make the sound. The program works out how fast the fluid flows, how much air it traps and how many drops it throws up. It then calculates the sound of the bubbles, drops and churning, and how the surroundings reflect it.

Most sections end with an experiment to try in [the synthesiser](../fluid-synthesiser.html). Press Alt+G to start playing. From then on, each change you make plays by itself, until you press Alt+S. Formulas are written in plain text and explained in words.

## The whole process in brief

1. Work out the speed of the flow from its depth, its slope and the stickiness of the fluid.
2. From that speed and the height of the fall, work out how much air is trapped, how big the bubbles are, and how much splashes.
3. Add the ring of the trapped bubbles.
4. Add the strike of the drops on the surface, and the ringing of the surface if it is metal or wood.
5. Add the pop of gas bubbles bursting, if gas is rising from below.
6. Place each spill point from left to right, at its distance from you.
7. Add the deep roar of the churning water, and the hiss of escaping steam.
8. Add the reflections from the surroundings.
9. Set the level and play the result as an endless loop.

## How the code is arranged

Everything is in one file, `fluid-synthesiser.html`, which holds two scripts:

- **The physics.** The first script defines an object called `FluidCore`. It is ordinary JavaScript that takes a list of parameters and fills two arrays with numbers, one for each ear. It knows nothing about the page or about audio playback, so the test scripts can run it without a browser.
- **The page.** The second script builds the controls, plays the finished arrays through Web Audio, and shows the measurements.

The page runs the physics in a **web worker**, a separate thread. The old sound keeps playing and the page keeps responding while the new sound is worked out. If you change something else in the meantime, the unfinished work is thrown away.

The main function is `FC.render`. It calls the others named below. The same parameters and the same random seed always give exactly the same sound.

## Stage 1: the flow

**In the code:** `FC.flow`

Gravity pulls the layer of fluid downhill. Two kinds of drag hold it back:

- **Syrupy drag**, from layers of fluid rubbing over one another. It grows with viscosity, which is stickiness.
- **Turbulent drag**, from swirls thrown up by rough ground. It grows with the square of the speed, and with the size of the rocks.

The program finds the speed at which the pull and the drag balance:

    pull = density * 9.81 * depth * sine of the slope angle - yield stress

    pull = (3 * viscosity / depth) * speed + (density / C^2) * speed^2

    C = 2.5 * ln(12 * depth / rock size), but at least 2.5

The second line is a quadratic equation in the speed, so it can be solved exactly.

The **yield stress** is the push a fluid needs before it moves at all. Water has none. Mud, porridge and lava do, so a thin layer on a gentle slope stays where it is.

For "Brook over small rocks" the speed comes out at 1.3 metres per second. The fluid then falls a little at each bump, and lands faster:

    landing speed = square root of (speed^2 + 2 * 9.81 * fall)

With a fall of 7 centimetres, that is 1.8 metres per second.

### Smooth or turbulent

The **Reynolds number** compares how hard the fluid pushes on with how hard it rubs:

    Reynolds number = density * speed * depth / viscosity

The page reports a flow below 500 as smooth and above 2,000 as turbulent. For the sound, a similar number is worked out at the landing speed. It sets how strong the swirls are where the fluid lands.

**Try it:** play "Brook over small rocks" and change the size of the rocks from 0.03 to 0.3. The water slows from 1.3 to 0.45 metres per second, and the estimated level drops from about 60 to 51 decibels. To hear the change in level, set the level mode to physical.

## Stage 2: air and bubble sizes

**In the code:** the second half of `FC.flow`, and `sizeSampler`

Fluid that lands slowly folds in no air. It has to land faster than a critical speed, which depends on surface tension, gravity and viscosity. For water this is about half a metre per second.

Above that speed, the amount of air is a share of the flow. That share is the "Trapped air" control. It is a dial you set, not something the program predicts.

Turbulence tears big bubbles apart, while surface tension holds small ones together. The size at which the two balance is called the **Hinze scale**:

    turbulent power = (swirl speed)^3 / swirl size

    Hinze radius = 0.33 * power^(-0.4) * (4.7 * surface tension / density)^0.6

For the brook it is 1.5 millimetres. In 2002 Grant Deane and Dale Stokes measured the bubbles in breaking waves, and found two simple rules either side of this size. The program draws its sizes from them:

- For smaller bubbles, the number falls as radius to the power −3/2.
- For larger bubbles, it falls much faster, as radius to the power −10/3.

Air is trapped in gulps, not steadily. Each gulp is a burst of bubbles followed by a pause, and this gives a brook its babble.

The "Trapped bubble size" control multiplies every radius. At 1 it changes nothing. Any other setting overrides the physics, so that you can hear what bubble size does.

**Try it:** play the brook and change the width of each stream from 0.01 to 0.3. The centre of the spectrum drops from about 1,800 to 570 hertz. Wider streams have bigger swirls, which leave bigger bubbles whole. They also carry more water, so they roar more.

## Stage 3: ringing bubbles

**In the code:** `FC.bubble`, `addBubble` and `kick`

The lesson [Why does a brook babble?](why-a-brook-babbles.html) teaches this stage step by step, with sounds.

A bubble is a weight on a spring. The air inside is the spring and the fluid around it is the weight. In 1933 Marcel Minnaert worked out its note:

    frequency = square root of (3 * 1.4 * air pressure / density) / (2 * pi * radius)

In water that is about 3,290 hertz for a radius of 1 millimetre, and half that for 2 millimetres. The program adds a small correction for surface tension.

### Why the ringing stops

Three things take the energy away:

- heat leaking between the squeezed air and the fluid
- friction in the fluid, which grows with viscosity and is worst for small bubbles
- sound carried away, which is very small so close to the surface

Friction fades the ring at this rate:

    friction rate = 2 * viscosity / (density * radius^2)

If the ring fades faster than it can swing, the program leaves the bubble out. The lesson [Why is honey silent?](why-honey-is-silent.html) explains this with sums and sounds.

### The rising note

Near the surface a bubble has less fluid above it to move, so it rings higher. As it floats up, its note rises:

    frequency = deep frequency / square root of (1 - radius / (2 * depth))

### How hard it rings

A new bubble is set ringing as surface tension snaps it shut and as turbulence shakes it. The program estimates both pressures. It then multiplies them by a single constant, `KICK`, which was chosen by comparison with recordings.

### Too many bubbles to work out singly

**In the code:** `washNoise`, and the part of `FC.render` that uses `keepB`

The lesson [How do plinks become a roar?](how-plinks-become-a-roar.html) teaches this part step by step, with sounds.

The brook makes about 50,000 bubbles a second, and the large waterfall about 70 million. The program handles them in two groups:

- **The largest are worked out one by one**, up to 9,000 a second. Fewer are done singly when they are big enough for their rings to overlap heavily. In the large waterfall it is about 4,000 a second.
- **The rest are made together, as noise.** The program works out 3,000 sample rings, and measures the average energy at each frequency. It then shapes random noise to have the same energy at the same frequencies.

This works because the sum of thousands of unrelated rings behaves like random noise. In statistics this is the **central limit theorem**. The noise also swells and fades with each gulp of air.

An earlier version worked out a random sample of the bubbles and made each one louder to stand in for the rest. The average power was right, but the loud bubbles could be heard as separate plinks. A test compares the present method with working out every bubble. With the bubbles alone, in the brook and in a waterfall with less trapped air, the spectra agree within half a decibel.

**Try it:** play "Large waterfall" with "Listen to" set to "Ringing bubbles only". Then load the brook, set the same control again, and compare.

## Stage 4: drops and splashes

**In the code:** `addImpact` and `radiateForce`

A sheet of fluid breaks into drops if it lands fast enough for its surface tension and viscosity. The program uses a published splashing threshold, found by Mundo and others in 1995. Sticky fluids do not reach it.

Each drop pushes on the surface for a moment:

    force = density * speed^2 * diameter^2

    duration = roughly diameter / speed

A push that starts suddenly contains high frequencies. "Hardness" sets how suddenly it starts and how strong it is, so rock gives a bright tick and sand a dull pat. The sound follows how quickly the force changes.

"Share landing in pooled fluid" divides the flow between bubbles, which need a pool, and drops, which strike the bare surface.

If the surface is sheet metal or wood, the force also sets it ringing. Metal has 26 notes that fade slowly, and wood has 12 that fade fast. Their pitches are random within a typical range.

At most 4,000 drops a second are worked out. If there are more, a random share is used and each is made louder. This is the method that caused trouble with bubbles. It matters less here, because drops are so short, but it is a weakness in the heaviest flows.

**Try it:** play "Water over sheet metal", and change "Surface rings like" from sheet metal to nothing. You are left with the bare ticks of the drops.

## Stage 5: bursting bubbles

**In the code:** `FC.burst`

The lesson [Why does mud go plop?](why-mud-goes-plop.html) teaches this stage step by step, with sounds.

In mud, porridge and lava, gas rises from below and pushes up a dome. When its skin splits, the gas rushes out through a growing hole.

This is a **Helmholtz resonator**, like a bottle you blow across. The gas inside is the spring, and the plug of gas in the hole is the weight:

    frequency = (speed of sound / (2 * pi)) * square root of (hole area / (volume * neck length))

The hole keeps growing, so the note slides up. A wide hole also lets the sound out quickly, so the note dies almost at once. The program follows the pressure and the flow of gas in time steps of a quarter of an audio sample. The temperature matters because sound travels faster in hot gas, which raises the pitch.

Thin fluids open quickly, limited by the weight of the skin. Thick ones open slowly, limited by viscosity.

Lava is so sticky that it behaves differently. It keeps a skin several times thicker, which takes a tenth of a second or so to open. Meanwhile the dome sinks and keeps pushing gas out through the narrow gap. Fast gas in a narrow gap is turbulent, so you hear a whoosh instead of a pop. The program adds this as noise that is louder when the gas is faster, and deeper as the hole widens. Fluids as thin as mud and porridge are not affected.

**Try it:** play "Hot mud pots", and change the size of the gas bubbles from 10 to 60 millimetres. The same amount of gas makes fewer, deeper and louder plops.

## Stage 6: the roar

**In the code:** `roarShape`

The roar is random noise, but its spectrum and its loudness are calculated. It has three parts:

- **Churning water.** Its energy is centred on the landing speed divided by the size of the swirls. For the large waterfall that is about 35 hertz. Its strength grows with density, flow and speed.
- **Bubble clouds.** A crowd of bubbles can swell and shrink together, as one body. Water full of bubbles is springy like air but heavy like water, so sound crosses it slowly, at a few tens of metres per second in the densest clouds. This gives a large cloud a very deep note.
- **Escaping gas.** A hiss, used only when gas is released from below. It is much stronger for steam than for cool gas. It surges slowly at random, because the gas does not escape evenly.

How these change with speed and size follows simplified physics. Their overall strengths were chosen by comparison with recordings.

**Try it:** play the large waterfall and move "Listen to" through each source. The roar is the loudest, and the bubbles and drops add the hiss on top.

## Stage 7: the place

**In the code:** `placeResponse`

Clap your hands once in a cave and record what comes back. That recording is the cave's **impulse response**, its answer to one very short sound. Combining a sound with an impulse response is called **convolution**, and it gives the sound as heard in the cave.

The program makes an impulse response for each place from random noise that dies away, with separate fading times for low, middle and high notes. A few separate early reflections are added. The two ears get different noise, which gives a sense of space.

Convolution is done with the **fast Fourier transform**, or FFT, which turns a signal into its list of frequencies. In that form, convolution is one multiplication for each frequency.

### Distance

The direct sound halves in pressure each time the distance doubles, which is 6 decibels less. In a cave, room, tunnel or gorge, the reflected sound stays about as loud wherever you stand, so moving away makes the place sound more echoing. On open ground nothing holds the sound in, so beyond 2 metres the reflections fade along with the direct sound. In a forest this starts at 5 metres.

Air also absorbs high notes over long distances.

**Try it:** play the large waterfall and change the place from "Rocky gorge" to "Open ground".

## Stage 8: a loop without a join

The sound has to repeat for ever without a click or a gap. The program treats the loop as a circle. A bubble that is still ringing at the end carries on at the beginning. The FFT treats sound as circular too, so the noise and the reflections wrap round in the same way.

Finally the level is set. In automatic mode the peak is always the same, so everything can be heard. In physical mode, full digital volume stands for 100 decibels, so a brook is much quieter than a waterfall. Peaks near full volume are rounded off smoothly.

## Tuning to a recording

**In the code:** `FC.analyze`, `FC.cost` and `FC.fitter`

You can load a recording and ask the page to match it. The program measures both sounds in the same way:

- the level in 25 bands, each a third of an octave wide
- how often the level in one band rises suddenly
- how much the overall loudness flutters, and how far the loudest moments stand out
- how clear the strongest note is

These differences are added into one score. The program then changes one parameter at a time, keeps the change if the score improves, and uses smaller steps when nothing helps. This is a simple **hill climb**. It can stop at a good answer that is not the best one. It never changes the fluid itself.

## How the result was checked

- **Known answers.** The bubble frequency, the speed of a smooth film and the fall in level with distance are compared with textbook results.
- **Real recordings.** Fourteen of the scenes are compared with recordings, using the 25 bands. The typical difference is between 2.7 and 6.6 decibels, and under 5 for most of them. The large waterfall is the closest. Oil and the downspout are the furthest away.
- **Random settings.** Dozens of random combinations are rendered to make sure nothing fails.
- **The page.** A hidden browser checks the controls, the keyboard and the focus.

The scenes were tuned to the same recordings they are scored against, so a good score does not prove that the physics is right. The scripts are in the `test` folder, and its [README](../test/README.md) explains each measurement and how to run them.

## What is physics and what is judgement

These parts follow established physics:

- the speed of a smooth film, and the forms of the drag laws
- the pitch of a bubble, and how quickly it fades
- the shape of the bubble size distribution, which was measured in sea water
- the resonance of a cavity with an opening
- how level falls with distance
- how many unrelated sounds add together

These parts are reasonable shapes with strengths chosen by judgement, or by comparison with recordings:

- the share of air that is trapped, which you set yourself
- how hard each bubble is set ringing
- the strength of the roar and the hiss
- the thickness of a bubble's skin before it bursts, and the loudness of the gas rushing out of lava
- the notes and fading of metal and wood
- how much sound each place reflects
- overall loudness, which is an estimate only

## Known weaknesses

- The large waterfall is steadier than its recording, which surges more.
- The mountain river flutters more than its recording, and sounds a little more tonal.
- Very heavy flows use a sample of loud drops in place of all of them.
- Every spill point has the same width, depth and speed.
- Mercury, honey, milk and water on sheet metal have not been compared with recordings.
- The lava recording also contains loud pops from rocks falling into the lava. The synthesiser does not model them, so the scene is compared with 5 seconds that are almost free of them.
- Rocks knocking together, waves, and the note of a bottle or glass being filled are left out.

## Further reading

- M. Minnaert, "On musical air-bubbles and the sounds of running water", Philosophical Magazine, volume 16, 1933. The source of the bubble frequency rule.
- G. B. Deane and M. D. Stokes, "Scale dependence of bubble creation mechanisms in breaking waves", Nature, volume 418, 2002. The source of the two rules for bubble sizes.
- J. O. Hinze, "Fundamentals of the hydrodynamic mechanism of splitting in dispersion processes", AIChE Journal, volume 1, 1955. How turbulence limits the size of bubbles and drops.
- C. Mundo, M. Sommerfeld and C. Tropea, "Droplet-wall collisions: experimental studies of the deformation and breakup process", International Journal of Multiphase Flow, volume 21, 1995. The splashing threshold.
- D. E. Spiel, "Acoustical measurements of air bubbles bursting at a water surface: bursting bubbles as Helmholtz resonators", Journal of Geophysical Research, volume 97, 1992. Evidence for the bottle model of a bursting bubble.
- T. G. Leighton, "The Acoustic Bubble", Academic Press, 1994. A full account of how bubbles make sound.
