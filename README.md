# Atoll: Outer reef

**A coral atoll you can swim around, and off the edge of, right in your browser.**

![Under the surface of the atoll: coral heads and table corals, a blacktip shark swimming by, the reef mirrored in the underside of the waves](site/img/reef-1920.webp)

**[Dive in](https://gianfrancobarone.github.io/atoll-outer-reef/)** · [The project page](https://gianfrancobarone.github.io/atoll-outer-reef/site/)

Atoll: Outer reef is a real-time underwater world that runs in a single HTML file, drawn with WebGPU and no game
engine or 3D library. You swim freely round a tropical atoll: a sandy lagoon with coral heads, a reef flat, a fore reef
of spurs and sand grooves, a wreck, and a wall that drops to the sand at 30 m. From there a sand slope falls away for
ever into the dark, where only your torch shows anything. You can put your head out of the water too: sky, trade-wind
clouds and sea, with the reef showing through the surface.

The reef has its residents (blacktip reef sharks, manta rays, a patrolling grey reef shark, schools of fish, seagrass and
corals grown by an L-system), and a pod of spinner dolphins patrols round the atoll, leaping and spinning out of the
water with splashes worked out from the physics. Out in the blue, where the sea is 100 m deep or more, humpback whales
(sometimes a cow with her calf), blue marlin and sardine bait balls come by. In the upper water drift crystal jellies that light up green
when you come close, and down the slope, below 150 m, lanternfish and dragonfish make their own light.

It is a fork of [Abyssal Garden](https://github.com/Noniv/abyssal-garden) by Noniv (MIT): the manta and school of little fish, the renderer, the light and the
water started there; the world, its other creatures and much of the look are new.

### Highlights

- **Light that behaves like light under water:** it dies out with depth (half gone by 55 m, all but gone by 150 m),
  caustics change with depth (a fine sharp net in the shallows, broad soft bands deeper, gone by about 30 m), and light
  shafts stream down from a moving surface
- **The surface from both sides:** from above, see-through with the sky's reflection, the reef hazed by the water
  under it; from below, Snell's window (the whole sky squeezed into a bright circle overhead, wobbling with the waves)
  inside a mirror, and on Ultra detail a true one: the reef, the fish and the dolphins reflected in the underside of
  the surface, rippling with the waves

<p>
  <a href="site/img/mirror-1920.webp"><img src="site/img/mirror-960.webp" width="49%" alt="Looking up from the reef at the underside of the surface: a bright patch of sky, and around it the reef reflected in the waves"></a>
  <a href="site/img/lagoon-1920.webp"><img src="site/img/lagoon-960.webp" width="49%" alt="Looking down through clear shallow water at a blacktip reef shark over seagrass and corals, clouds reflected on the surface"></a>
</p>

- **Dolphins and their splashes:** spinner dolphins that hunt, breathe and leap (leaps, porpoising, spin leaps), with
  splashes built from where the body really meets the water: threads of water peeling off into drops, a crown of
  spray, foam spreading into lace, rings on the water, a bubble plume below

<p>
  <a href="site/img/leap-1920.webp"><img src="site/img/leap-960.webp" width="49%" alt="A spinner dolphin leaping clear of a calm blue sea, clouds piled on the horizon"></a>
  <a href="site/img/pod-1920.webp"><img src="site/img/pod-960.webp" width="49%" alt="A pod of spinner dolphins swimming just under the surface over the edge of the reef"></a>
</p>

- **Animals with their own behaviour:** each big swimmer has its own route, pace and timing, checked against the rock
  so nothing swims through the reef
- **Free swim or Scuba:** glide freely (and rise into the air), or dive as a scuba diver with a mask, a dive computer,
  breathing through the regulator and swimming with fins
- **Runs on modest hardware:** three detail levels (and an Ultra one for strong graphics cards), and the resolution and
  draw distance adjust themselves to keep the frame rate up

## Try it

1. Download [`index.html`](index.html).
2. Open it in **Chrome** or **Edge** on a desktop computer.
3. Wait a few seconds while the world is built, then press **Dive in** and start swimming.

Nothing to install, and it works offline. It needs a browser with **WebGPU**. If you see *"This scene needs WebGPU"*, update your browser or switch to Chrome / Edge.

## What's down there

- **Light rays** streaming down from a wavy surface, with caustics on the sea floor that change with depth: a fine, sharp, fast net in the shallows, broad slow soft bands deeper, fading out by about 30 m
- **A sunken wooden ship**, two rock arches (one on the lip of the wall, to swim through into the blue), a chimney and a
  cavern in the wall, and rock pinnacles standing in the blue
- **Manta rays and blacktip reef sharks**: 4-6 of them, a different mix every visit: 1 or 2 mantas and 3-5 blacktips (the grey reef shark not counted); the
  sharks (3.4-4.2 m, twice life size, which reads better on screen) swim fixed paths checked against the rock, each at one depth: the first circles over
  the reef and, one lap in three, swings into a wide figure-eight; the second circles the lagoon's edge, a third the same circle the other way 3 m under
  the surface (a 4th or 5th: more circles and eights over the reef)
- **A grey reef shark**, the boss of the reef (5-6 m): every few minutes, while you are round the atoll, one comes
  by on patrol: round the atoll at the reef's edge, about 3 m above the bottom, rising early and gently over the coral heads (never steeper than about 7 degrees) and keeping at least a metre clear of them. Half the time it
  leaves the atoll near you, turns in a wide U of about 50 m radius, rising to about 10 m below the surface,
  and comes back down along the reef the other way (every size 15% either way). Now and then it glances about, its
  slit of a pupil sliding across the white of its eye. Darker and stockier than the blacktips (each one a little
  different: 10% either way in length and in girth), a small pale eye with an upright slit, a golden band behind it,
  no black on its first dorsal, and a broad black margin all along the back edge of its tail
- **Schools of fish** with mirror-like scales that flash as they roll and catch the light, and drifting particles
- **Humpback whales** (sometimes a cow with her calf, more often a lone adult of 12-16 m; a rotund body with a pleated
  white throat, head tubercles, long knobbed flippers hinged just outside the body, broad serrated flukes) and **blue marlin** (no two
  the same size or build), passing in the blue far from the reef: swim out until the sea is 100 m deep (about 300 m
  beyond the wall) and wait a couple of minutes. They come out of the blue one at a time, and if you follow them they
  head out to sea and down, keeping 5 m above the slope
- **A sardine bait ball** out there too, now and then: thousands of fish milling as one, turning from a ball into a
  spinning ring and a twisting column. Half the time a marlin hunts round it: it circles slowly, charges through, the
  school tears open and closes again behind it; after 5-6 charges it goes its way. The school stays until you leave it
  500 m behind

  <p>
    <a href="site/img/marlin-1920.webp"><img src="site/img/marlin-960.webp" width="49%" alt="A blue marlin circling a towering column of sardines in open water"></a>
    <a href="site/img/whale-1920.webp"><img src="site/img/whale-1920.webp" width="49%" alt="Seen from far below: a humpback and her calf passing under a patch of light from the surface"></a>
  </p>
- **Creatures of the dark** down the slope, from 150 m: shoals of lanternfish with rows of blue lights, and the odd
  black dragonfish with its lights along the flanks and a glowing lure hanging from its chin
- **Light that dies out with depth** down the endless slope (under water the light is 0.41 of what it is above), and a **torch** that brings back the colours the water takes; a **Light** slider in the menu makes the whole scene brighter or darker (x0.35-2.8) to suit your screen, and is remembered
- **Spinner dolphins** (High detail): a pod that patrols round the atoll further out than the grey reef shark,
  surfacing to breathe with a puff of foam and leaping on the way back from a hunt (leaps, porpoising, spin leaps,
  tail-over-head). Half the time it finds a sardine ball with no marlin and hunts it: circling, then charging, alone or
  two or three together from different sides, the calves keeping out of it. Every leap splashes as it really would:
  water carried up on the body peeling off into threads and drops (in a spiral for a spin leap), a crown of spray,
  foam spreading from where the body went in and fading to lace, rings on the water, a bubble plume below
- **Crystal jellies** (High detail only) in the upper water, 2.5-30 m down: glassy pulsing bells with fine trailing
  tentacles, alone, in twos and threes or now and then in a swarm; come within 1-2 m and green light runs round their rim
- **Sound**, kept spare: a splash as you go through the surface, a little low bubbling under water, whale song when a
  humpback is within 400 m (from her side, the louder the nearer), the dolphins' clicks and whistles within 150 m, the
  splashes of their leaps (muffled when you are under the water), and in Scuba mode your own breathing

## Controls

| | Keyboard & mouse |
|---|---|
| Look around | Move the mouse |
| Swim | `W` `A` `S` `D` or the arrow keys |
| Up / down | `E` / `Q` |
| Torch on / off | `T` or the right mouse button |
| Developer mode | `Ctrl` + `D` (see below) |
| Cinema mode, for filming (slow, smooth turns and a slow, steady glide) | `Ctrl` + `G` |
| Swim faster | Hold `Shift` (in Scuba mode: kick harder) |
| Free swim or Scuba | **Mode** in the menu |
| Jump to a viewpoint | `1` to `6` (six chosen spots round the reef) |
| Menu | `Esc` releases the mouse and opens the menu with the list of controls; **Resume** takes you back |
| Sound on / off | `M` (sound starts when you dive in) |
| Performance stats (a second line: the GPU time of each part of the frame, the CPU time, the detail level) | `H` |
| Detail level | **Low**, **Medium**, **High** or **Ultra** in the menu (reloads the page) |

The seabed, cliffs and arches are solid: you glide along the rock instead of swimming into it, and you still fit through every tunnel and arch. Plants, corals, sponges, loose rocks and the ship you can swim through.

**On a touchscreen:** hold one finger down to swim forward and slide it to steer. Put a second finger down to go faster. The `≡` button in the corner opens the menu, and the lamp button next to it switches the torch on and off. Phones always show the scene in landscape and start on Low or Medium detail. (Touch support is experimental.)

## Developer mode

`Ctrl` + `D` opens a panel at the bottom left (and closes it again). It shows how deep you are, how deep the floor is
straight below you (the reef's rock or the sand), how far you are from the centre of the atoll and whether the water
there is deep enough for the whales and the marlin, and where each of them is: how far, how deep, over how much water,
and whether it came by on its own or was called up. While it is open:

| | |
|---|---|
| `Z` | call the whales: the humpback (and her calf) cross your view about 30 m ahead, 7 m down in the light, over water at least 25 m deep, then turn out to sea and dive |
| `Shift` + `Z` | the breathing whale: a cow and her calf crossing the same way, but just under the surface all the way, breathing every 19 s or so (the first about 8 s after the call); `Shift` + `Z` again while they pass: a breath now |
| `X` | call the marlin: the same, 14 m ahead |
| `G` | call the grey reef shark: the same, 16 m ahead |
| `V` | call a sardine school, 45 m ahead (half the time with its marlin) |
| `L` | call a lanternfish shoal, 14 m ahead, at your depth |
| `U` | call a dragonfish, 4 m ahead, at your depth |
| `J` | call crystal jellies 3 m in front of you: one, then a few, then a swarm (High detail only) |
| `B` | dolphins passing by |
| `N` | dolphins hunting a sardine ball |
| `O` | a lone dolphin circling you, leaping each kind in turn (`O` again: gone) |
| `F` | a blacktip circling you at the surface, its fin out of the water (`F` again: rising and diving; again: gone) |
| `C` | send them all away, the called lanternfish and dragonfish too (the next of their own come after the usual pause) |
| `Y` | slow motion: 1/2, 1/4, 1/8, normal |
| `+` / `-` | more or less light (the exposure, x1.25 a step) |
| `0` | the light back to normal |
| `I` | the studio (below) |
| `P` | detailed timing: the stats line (`H`) also shows the scene's GPU time by group (floor, big rocks, rock chunks, corals and sponges, animals, plants, particles and surface; the scene is drawn in 7 passes for it, which costs a little itself) |

Called up, they come wherever you are, even over the reef; on their own they only come over deep water.

### Studio

On a phone (no keyboard), add `?stats=1` to the address to show the stats line from the start, and `&split=1` for the
detailed timing (`?q=1&stats=1&split=1` also sets the detail level).

To look at one creature closely: `I` in developer mode, or open `studio.html` (the same game, starting in the studio).
The creature is held in open water, 700 m off the reef and 12 m down with nothing but blue behind it, drawn by the
game's own shaders and lit by the same sea, and the camera turns round it. The other big swimmers, the mantas, the
sharks and the sardines are put away.

| | |
|---|---|
| drag (left button), arrows | turn round it |
| wheel | closer or farther |
| `Q` / `E` | take it deeper or shallower (`Shift`: faster), to see it in less light |
| `W` / `S` | swim it forward or back past the camera (`Shift`: faster); `R` back to the middle |
| `Space` | swim in place or hold still |
| `1` `2` `3` `4` `5` `6` | humpback, marlin, blacktip shark, dragonfish, grey reef shark, spinner dolphin (High detail) |
| `Z` `X` `C` `V` | the dolphin: a leap, porpoising, a spin leap, tail-over-head (`N`: it leaps by itself; `Space` holds it, even mid-leap) |
| `U` | the blacktip swimming at the surface with its fin out (again: rising and diving; again: off); with the humpback picked, its breathing swim (again: off) |
| `Z` / `N` | the humpback's breathing swim: `Z` a breath now; `N` breathing only when told, or by itself every 19 s or so |
| `J` / `K` / `L` | the splash sounds: a dive in, a big landing, breaking out (`Shift`: as heard under the water) |
| `Y` | slow motion: 1/2, 1/4, 1/8, normal |
| `+` / `-` / `0`, `T` | the light, the torch |
| `I` | back to swimming |

`studio.html` also has three tools in a panel beside the scene (`source/src/studio/`, built into `studio.html` only):

- **Fish editor:** a reef fish species held in the studio's spot; its shape edited in side, front (cross-section, by
  stations along the body) and top views under the scene (select several points, move, scale, rotate, soft selection),
  its colours, look sliders and shader code live. Export copies the changes, or downloads the whole species as a
  creature file (`<id>.atoll-creature.json`) to give the simulation (and an LLM) to add it. The big creatures too: the
  blacktip (and grey reef shark), the dragonfish, the blue marlin, the humpback (cow and calf), the manta ray and, on
  High detail, the spinner dolphin. Each one's shape is a table of numbers the editor works on (`SHK` in `world.js`,
  `DRK` in `dragonfish.js`, `MRK` in `world.js`, `HBK` in `humpback.js`, `DLK` in `dolphin.js`, `MNK` in `world.js`: the
  manta's wing by its span, tail and cephalic fins; their eyes `SHK_EYE` and `MRK_EYE` and the blacktip's and manta's
  mouths `SHK_MOUTH` and `MNK_MOUTH` in `shaders.js`), and its colours are its part of the shaders. What shows from
  more than one side has handles in each view that shows it (the marlin's bill and jaws in the top view as well, the
  fins' spread, the dragonfish's barbel head-on). Every creature's mouth is editable and both its shader and its mesh
  read it: the reef fish's lips (their `rfLips` line and thickness, kept the same as `geo.mouth`, whose `lip` adds lips
  to the mesh too), the blacktip's U under the head and the jaw's hinge, the dolphin's mouth line and the crease between
  its jaws (`DLK.mouth`), the manta's slit across its head (cut into the mesh by `d`), the dragonfish's and humpback's
  mouth lines, the marlin's jaws. A reference picture can sit behind each of the three views (loaded, pasted or dropped on
  it; moved, scaled, turned and flipped; kept for next time), to draw the fish over a photo.
- **Fish viewer:** pick a creature and get its own actions: the dolphin's leaps, the blacktip's surface swim, a reef
  species alone or as a school on the reef (scared by a passing shark or manta, its school settings tried live), the
  splash sounds, slow motion, and the things that come by out in the world (whales, marlin, sharks, dolphins, sardines).
- **Behaviours:** how the reef fish schools swim, the same at every detail level (the old reef fish on Low and High
  and the species that take their place on Ultra share their schools). Pick a fish and which of its schools; a big
  school's path from above over the sea floor (drag, add or remove waypoints) and its depth along the path between
  the surface and the bottom; a cloud over the coral grazes round a point you move. Size, spread, speed, depth and
  bobbing (height, bobs per lap) per school. The blacktips and the mantas too (all five candidates of each are in the
  studio; the game still picks some at random): their own waypoint loops, depth along them, pace, the mantas' rise
  and fall (`BTB`, `MTB` in `shaders.js`). The grey reef shark can have a loop of its own round the reef (`GRB`); the
  swimmers that come by wherever you are have their rules: the whales and the marlin (their `BIGS` rows: speed, pass,
  depth, how near, pauses, the calf's place), the sardines and the dolphins (`RULES`: size, depth, rise and fall,
  patrol ring, pace, pauses, leaps), and the deep and drifting ones (`RULES` too): the dragonfish and the lanternfish
  (how often, how deep, how high over the floor, their loops and pace, a shoal's size) and the crystal jellies (how
  often, their depths, sizes, swarms). Any path (a big school's, a blacktip's, a manta's, the grey reef shark's) may
  have a second one, drawn in green (`path2`), and a chance it switches where they meet (`swap`); the blacktips'
  paths are fixed (`BTB`): the 1st, 4th and 5th a circle with its figure-eight as the second path (chance 0.3), the
  2nd and 3rd round the lagoon (the 3rd rising), and the game reads them as they are. The dolphin pod's size and its calves are ranges
  (`RULES.dolphins.pod`, `calves`), picked each time the game starts.
  Reef fish schools and clouds can be cloned (a copy beside it, with all it does, that keeps its fish and its Ultra
  species wherever it goes: `SCHX` in `world.js`), copies deleted, and any school hidden (0 fish); Shift+drag a
  waypoint moves a whole path. The edits (`SCHB` in `world.js`) are kept only when downloaded
  (`atoll-behaviours.json`, for the game and the LLM that adds it); the last download is the studio's default.
- **Sound editor:** every sound's settings (`SNDP` in `audio.js`) as sliders, with buttons to play each one; copy the
  changed values back into `audio.js`.

The bars between the parts can be dragged (double-click: back to their size). In the game the new reef fish species are
on Ultra detail only; in the studio they are always on.

## To do

### Urgent

1. **Optimization analysis**: measure where the frame time goes (per pass and per draw, with the timestamp queries
   where the GPU has them), then plan cuts to the compute, for example:
   - level of detail for the big meshes (the new humpback is 34k vertices; a few coarser versions picked by distance)
     and for the rocks, corals and plants;
   - skipping what is out of view: culling per draw and per instance against the view frustum on the CPU, before the
     draw calls, not only in the vertex shaders;
   - drawing less far away: fewer and simpler instances with distance, the far reef as impostors, the fog used to hide
     the cut;
   - cheaper shading at a distance and under water where the light is low (fewer noise and shadow lookups);
   - fewer shadow-map updates (static geometry cached, the moving swimmers only), and fewer passes where they add
     little.
2. **A very low detail level** for low-end devices, below Low: a lower resolution, a much shorter draw distance, no
   shadows, the simplest shading, far fewer plants and fish, the coarsest meshes; picked on a first visit for weak
   phones, and as the last fallback when a level crashes.

### Later

- **Camera paths, for filming**: keyframes set where you are (each: where the camera is and where it looks), kept in
  the browser, copied and pasted as a line of text (and, for one worth keeping, saved in the game), played from
  developer mode. Between keyframes, one rule: at a keyframe the camera first turns towards the next one, then goes to
  it in a straight line, then turns to that keyframe's saved view; then it turns towards the next, and so on (smooth
  turns, eased starts and stops, a pace you choose)
- **Mods without rebuilding**: the game reads the studio's work itself at load, so anyone can share an edited reef or
  fish: a `mods/` folder next to `index.html` with `behaviours.json` (the studio's download as it is) and one file
  per edited fish (`mods/fish/<id>.json`: shape, look, size and vary as data, the colour shader as text, compiled at
  load); no folder or no file: the defaults; a file from another version: skipped, with a note. A folder can only be
  read on the website or a local server, so also a "Load mods" in the menu to pick or drop the files when opened
  from disk (kept in the browser until cleared). The fish editor's export becomes such a file, and in Chrome the
  studio can save straight into the folder.
- **Fish sizes as in real schools**: today every size is drawn evenly over its range (reef fish within ±20% of the
  species' middle size, each group ±12%; the game's schools ±20%; blacktips 3.4-4.2 m), so a fish at either end is as
  common as an average one. Instead: within a group, a normal spread round the group's size, narrow (about 7%) and cut
  off at two spreads, since fish school with others their size; each group's size from the species' whole range
  (young and adults in groups of their own); the same for the schools and the sharks
- **A landmark out at sea**: a rock pinnacle rising sheer out of the open sea a few kilometres off the atoll, found
  by swimming out into the haze
- **Night mode, with the torch**: a moonlit tropical night, chosen in the menu apart from Detail. In three steps:
  1. The sky: stars (real colours and brightnesses, twinkling), the Milky Way (dust lanes, a brighter core), the moon
     (craters, its phase, the faint light on its dark side), an occasional shooting star, and moonlit clouds. Ideas
     from [procedural-stars-threejs](https://github.com/CK42BB/procedural-stars-threejs) (MIT), ported to WGSL.
  2. Moonlight in the sun's place, and a night grade over the whole scene: under the water dim, blue-grey and still
     readable on the shallow reef, with faint moonlight caustics near the surface. A bright moon washes out the Milky
     Way, so the moon low on one side and the Milky Way on the other.
  3. The torch switched on and polished; then, perhaps, glowing plankton where you move and behind the dolphins, and
     night behaviour (the deep fish rising, reef sharks hunting, fewer reef fish out)
- **A wreck at 80 m, an easter egg**: a 40-50 m steel cargo ship on the outer slope, upright with a slight list, broken
  behind the bridge, its holds open to swim through; a dark shape in the blue that the torch brings to colour (rust,
  sponges, sea fans), with a school of fish over it and a big grouper or a resting shark inside. Placed in line with the
  arch. The clue: a faint thread of bubbles leaking from the hull, rising all the way to a small fizz on the surface,
  and a burst when you come within about 30 m. In three steps: the ship, placed and lit; its own solid shape to collide
  with (walls you cannot pass, holds you can); the bubbles and the life on it. Easy to remove, as the pinnacle was

## Detail levels

The **Low**, **Medium**, **High** and **Ultra** buttons in the menu pick the detail level; the current one is lit. Each level is the same world, built with less in it:

| Level | What it is | Picked on a first visit for |
|---|---|---|
| **Ultra** | High, plus the underside of the surface as a true mirror (the reef, the fish and the dolphins reflected in it, rippling), and your own breath's bubbles in Scuba mode | Never: chosen in the menu, for strong graphics cards |
| **High** | The full scene | Computers |
| **Medium** | Half of the leaves, sparkles and pebbles; small rocks, sponges and corals cast no shadows | Phones with 8 GB of memory |
| **Low** | A quarter of the leaves, no anti-aliasing, coarser rocks and corals, simpler lighting, 480p to start with | Other phones, and computers with 4 GB of memory or less |

If loading crashes the tab, or the graphics driver gives up, the page starts again one level lower. Your browser remembers the level, and the resolution and draw distance the scene settled on, for the next visit.

## How it works

- The seabed is sculpted on your graphics card every time the page opens, then decorated with about two million blades of seagrass and plants, tens of thousands of rocks, and thousands of sponges, corals and fish.
- Everything is drawn with **WebGPU** directly. No game engine or 3D library is used.
- The ship, the animals and the corals are built from simple mathematical shapes.
- The sound is synthesized live with the Web Audio API.
- It's built to run smoothly. On the computer it's developed on, an AMD Ryzen AI Max+ 395 (Strix Halo, with its built-in Radeon 8060S graphics and 128 GB of memory), Ultra detail runs at about 80 fps, drawing at 70% of a 1940×1090 window. A Samsung Galaxy S23+ runs it smoothly on Medium. On slower hardware it aims for 60 fps by lowering first the resolution and then how far away plants and rocks are drawn, in small steps. The scene is already running, blurred, behind the start menu, so most of that tuning is done before you dive in.

## Make it your own

The readable source code is in the [`source`](source) folder. To change something and rebuild `index.html` you need [Node.js](https://nodejs.org) 18 or newer:

```bash
cd source
npm install
npm run build
```

This writes a new `index.html` next to this README. `npm run build:readable` writes an unminified version instead, which is easier to debug in the browser's developer tools.

[`sound_tuner.html`](sound_tuner.html) plays every sound of the game with a slider for each of its settings, to tune
them by ear and copy the values back into `audio.js`.

`npm run build:dev` writes a separate `dev.html` with two extra tools that are not part of `index.html`: `F` flies the camera along a one-minute path through the whole world, and `B` runs that flight as a benchmark and reports frame and GPU times.

| File | What's inside |
|---|---|
| [`source/src/world.js`](source/src/world.js) | The world layout: rock walls, arches, tunnels, seagrass and plants, sponges, fish schools, mantas, the ship, and the meshes of the whale, the marlin, the blacktip shark and the dragonfish. **A good place to start.** |
| [`source/src/humpback.js`](source/src/humpback.js) | The humpback whale: its mesh (`buildHumpback`) and its skin, bump and flipper flap shader code (`HBK_WGSL`). |
| [`source/src/dragonfish.js`](source/src/dragonfish.js) | The dragonfish: its mesh (`buildDragonfish`: fangs, see-through fins, barbel and lure) and its skin and lights (`DRG_WGSL`). |
| [`source/src/dolphin.js`](source/src/dolphin.js) | The spinner dolphin: its mesh, its skin and how it swims and leaps |
| [`source/src/splash.js`](source/src/splash.js) | The splashes: the water carried up on a leaping body, the crown, the foam and its lace, the rings on the water, the bubble plume |
| [`source/src/jelly.js`](source/src/jelly.js) | The crystal jelly (High detail only): its mesh (`buildCrystalJelly`) and its see-through shader (`JLY_WGSL`); where they are is worked out in `main.js` (`jellies()`). |
| [`source/src/shaders.js`](source/src/shaders.js) | The look: water and fog colors, lighting, how the light dies out with depth, the torch, plants, rocks, the whales and the marlin, the water surface and light rays (WGSL shader code). How the whales and the marlin come by (`BIGS`) is here too |
| [`source/src/reef/`](source/src/reef) | The reef fish species that take over the look of the old reef fish on every detail level: their model builder (`geo.js`: outline, slices, fins, eye), behaviours (`behav.js`), swimming and schools (`anim.js`), their shared shader (`wgsl.js`) and one file per species in `reef/species/` (shape, swimming, behaviour and colours; the file-name order is each species' number). |
| [`source/src/main.js`](source/src/main.js) | The renderer, the camera, the controls, the six viewpoints and the camera path the world is laid out around |
| [`source/src/audio.js`](source/src/audio.js) | The soundscape |
| [`source/src/quality.js`](source/src/quality.js) | The detail levels: which one a device starts on, and what is remembered between visits |
| [`source/src/math.js`](source/src/math.js) | Noise, random numbers and mesh-building helpers |
| [`source/src/dev.js`](source/src/dev.js) | Development tools (fly-through and benchmark), only in `dev.html` |
| [`source/template.html`](source/template.html) | The page around the scene: loading bar, start menu, links and their styles |

Some easy first tweaks:

- **Water color:** `WCOL` (the reef's blue-green water) and `PCOL` (the open ocean's blue) near the top of the shared scene code in `shaders.js`
- **Sunlight color:** `SUNC` right next to them
- **Brightness and light rays:** `EXPO` and `RAYS` in `main.js`
- **Swimming speed:** search for `26 : 7` in `main.js` (fast speed : normal speed); in Scuba mode `SCUBA_V` and
  `SCUBA_V2` (normal and with `Shift`)
- **How fast the light dies out with depth:** `DK` in `shaders.js`
- **Light under water, against the light above it:** `UWL` in `quality.js` (0.41)
- **Torch brightness:** `TORCH` in `main.js`

## Changelog

### v1.7 (in progress, branch `v1.7`)

Since v1.6:

- **Cinema mode, for filming** (`Ctrl` + `G`): the view turns through much slower stages (every turn eases in and out,
  the hand's tremor filtered out) at half the mouse's speed, and you glide at a slow, steady 1.4 m/s (hold `Shift`: 7
  m/s, to move between spots) that eases in and out over a couple of seconds, in Scuba mode too (no kicks). The developer dials still scale both.
- **`W` `A` `S` `D` to swim**, as well as the arrow keys (the controls listed in the menu say so). In developer mode the
  dragonfish is now called with `U` (it was `A`).
- **The humpback breathes:** on two passes in three (always when called), a series of 2 or 3 breaths 17-27 s apart,
  about where it comes nearest you, as real humpbacks do: it rises in a gentle arc till its blowholes are out of the
  water, blows, rolls its back and fin out and goes down again, staying just under the surface between breaths, then
  back down to its depth. A calf breathes with its mother, a moment after her. The blow (High and Ultra) is a bushy cloud
  of mist about 3.5 m high, with a spray of drops, carried off on the wind and gone in a few seconds; its sound, a loud
  breath out and a quicker breath in, is heard 300 m off (muffled under the water); its back leaves a wake on the
  surface; and half the time, a moment before it comes up, a burst of big bubbles rises from its blowholes (Ultra).
  As it breathes, white water pours off its head and runs in a ragged band along its sides, wherever its back is out,
  closing into a churned streak behind it; as it rolls down again its flukes lift out of the water, water pouring off
  their trailing edge in streams that break into drops, a splash across them tip to tip going out and going back in
  (going in, with a burst of air just under the surface) (the streams and the splashes on High and Ultra). To watch it, in
  developer mode: `Shift` + `Z` calls a cow and calf breathing all the way across, and again, a breath now; and in the
  studio, `U` with the humpback: it swims straight on just under the surface, breathing, `Z` a breath now, `N` only
  when told, `Y` slow motion.

### v1.6

Since v1.5:

- **Shadows at the reef's edges:** the sand at the reef's foot no longer shows a lit strip along it, and plants,
  anemones and small corals under a ledge no longer stand out bright in its shade (their look at the sun's shadow
  could end inside the reef and read as sunlit). Plants on a shaded cliff or under a ledge are as dim as the rock
  round them: their light from the water now follows how shut in their own spot is, and their faint glow fades there.
  The reef's shadow is drawn with no bias now (it went in by its back faces, and on walls almost along the sun's
  light the bias let a thin layer in front of them read as sunlit), and plants and corals also look at their shadow at
  their own surface (their looks a step away could end inside the rock).
- **Reef plants and soft growth:**
  - **Materials:** each kind its own. Seagrass is wet and glossy, catching the light above, with grey-tan sediment
    and a few pink crusts on its older blades. Sea whips and soft-coral carpets have a soft velvet sheen at their edges.
  - **Sargassum:** golden-brown bushes on the reef tops, each blade a stem with leaflets and small round floats. They
    replace the broad green blades, which looked like kelp, not a coral reef.
  - **Overhangs:** bunches of short, puffy, see-through soft corals (*Dendronephthya*) hang from them in pink, orange,
    lilac or ivory, with now and then a small sea fan. They replace the 0.5-2.2 m curtains of blades hanging straight
    down.
  - **Seagrass on the reef's sand:** outside the lagoon too, in the little sand there is, only where there is light
    enough for it. Above 10 m small patchy meadows of the lagoon's grass; from 10 to 30 m sparse patches of *Halophila*
    (tiny paired oval leaves on short stalks), thinning out with depth; none deeper. In the lagoon, from ~13 m down, more and more of the
    meadows are *Halophila* too (about half below 18 m). All of it goes with `?grass=off`.
- **Lyretail grouper fixes (Ultra):**
  - Fish of a grazing school spread wide no longer vanish as the view turns. The school's culling sphere now counts its
    Behaviours settings: spread, band over the coral and bobbing.
  - A fish back in view after a while no longer jumps metres up or down to its target height. It starts as far
    towards it as it could have swum in that time.
  - Groupers and titans rise and sink up to 0.25 m/s even when nearly still (was 0.02), so they keep their height over
    the coral.

- **Giant moray (1.6), and dens for any creature that waits in a hole:**
  - **A general den system** (`den.js`): a den is a dark hole in the rock with its creature living in it. Each kind
    has its numbers, mesh and shader (`DEN_KINDS`): the giant moray first, with octopus, mantis shrimp, lobster or
    goby to come. Dens are placed in the studio and listed in `DENS` (world.js).
  - **The den:** one rock with a hole in it, made as the reef makes them rather than built: either a **coral head**
    (the lumpy dome of a massive coral with a crooked hole in its side, the giant moray's usual home on the outer
    reef) or **fallen rocks** (a flat stone below, a block holding up a second stone leaning across, rubble behind,
    with the crooked gap left among them). Either form is shapes melted into one another, with the hollow dug out
    and bending away so its end is never seen. Each den has its own shape. The creature and its rock are one,
    placed, turned and sized together, and the rock may sink into the reef. The hollow is dark of itself (how shut
    in each point is, worked out once), deeper in darker; only the torch lights it well, showing the moray's face
    when it has drawn back. Its rock is shaded with the reef's own materials, its grain continuing the reef's: fallen
    rocks as the reef's limestone (beds, coralline crusts, turf), a coral head as its massive corals (their maze of
    ridges), or bare rock as the slope's (chosen per kind).
  - **Sunk into the reef:** the den's hollow cuts the reef's rock, sand and corals, so none of them shows inside it
    and its darkness stays right.
  - **Lit as the reef round it:** the den's rock and the moray take the sun's shadow and how open their spot is (the
    reef's light volume), so in a shaded crevice they are as dim as the rock about them. The moray's sheen (the water
    seen in its skin at a glancing angle) is softer and shaded too: its face no longer turns blue-grey head-on. In the
    studio's editor, with swim off, the moray holds still.
  - **The giant moray** (*Gymnothorax javanicus*), 2.2 m: traced from reference photos and a model. Deep, muscular
    head; laterally flattened body; fins along the back and the belly. Brownish-yellow skin with dark leopard
    blotches that join into a network towards the tail and turn to fine speckles on the head, a dark blotch round the
    gill opening, a pale blue-grey eye, a dark mouth with teeth. Worn and dirty like the reef fish (the same Filth),
    and each one a little different, by its den (tint, brightness, colour, blotches, filth).
  - **How it moves:** its head held up and steady, now and then turning slowly to look about (and towards a diver
    close by), with a small slow wave along its body. How far out it is changes with its mood every 15 to 60 s:
    sometimes only its head, sometimes half its body, mostly about its usual (Restless, per kind and per den). It
    breathes with its mouth opening and closing (now and then wider), draws back fast into its den when a diver comes
    too near (a diver only: swimming free never frightens it), and comes out again slowly after a wait. A scuba diver
    is watched: from 12 m it turns its head to follow them, and goes on looking out at them from inside its hole.
  - **Solid:** the den's rock stops you, as the reef does (its own shape).
  - **Its light:** its sheen (the water seen in its skin at a glancing angle) is added over its colour, as the reef
    fish's, so it does not darken as it turns; the den's darkness starts at the rock's real opening.
  - **Every detail level.**
  - **Developer mode** (Ctrl+D) shows your view (where you are and a point ahead); Ctrl+C copies it.
  - **Studio:** a creature-editor entry (shape, eye, mouth, gill, fins, colours, the eye's under Eye; its rock's
    usual form, size and style; W and S draw it in and out). Its Look tab: gloss, sheen, metal, brightness and colour
    for its body, fins and eye; its Filth; how much its individuals differ (Variation shows another every 3 s); its
    wave and how restless it is. In Behaviours, Add fish → "Of a den" sets its rock on the rock you are
    looking at, the mouth towards you. You then set where it is, which way it faces and its tilt (Put it on the rock
    sets it down level), its rock's form (its kind's, a coral head or fallen rocks) and shape (Another shape), its
    size, its length, how much is out at rest, how shy it is, how long it waits, and its hours. Dens share the
    behaviours' key counter.
- **Studio, Behaviours (1.6):**
  - **Add fish:** put any reef species where you are looking, grazing round that spot, then move and edit it like any
    other. It stands in on Low and High with the old fish of a school of its species; with none, it is on Ultra only.
    Open-water fish (by depth and time) come next.
  - **Names:** every behaviour can have a name of its own. Clone names its copy after the fish ("Titan triggerfish
    4"), not "copy of".
  - **Keys:** each added school or fish has a numeric key from a counter, as in a database: always one more than the
    highest ever given (from 1000, clear of the game's own schools, which keep their numbers), never given again even
    after a delete. The file carries the counter (`SCHX_NEXT`), and each added one carries its own behaviour, so adding
    or removing one never renumbers the others. The list shows each key (#120, #1004 ...).
  - **Hours:** every behaviour has a 24-hour bar for when its creatures are in the sea, with quick buttons for only
    day, only dawn and dusk, only night, or always. "Show at" previews an hour in the studio.

### v1.3

Since v1.2 (commit `705c04f`):

- **The studio** (`studio.html`, with the game in the middle and four tabs round it):
  - **Fish editor:** every reef fish species and every big creature (blacktip and grey reef shark, dragonfish, blue
    marlin, humpback, spinner dolphin, manta ray) and, new, the **sardine** of the sardine ball, shaped in side, top and
    front views with handles wherever a part shows, their colours, look and shader live. Every mouth is editable, read
    by both the shader and the mesh; the reef fish also have their gill covers (one shared edge), the eye's dome and
    pupil, and **painted strokes** (soft or sharp, any opacity) as their own look group. A reference photo can sit
    behind each view to draw over. Export gives the changes as a file to bring into the source.
  - **Fish viewer:** any species alone or as a school, tried live.
  - **Sound editor:** the game's sounds tuned by ear.
  - **Behaviours:** the paths and settings of every swimmer (reef fish schools, blacktips, mantas, the grey reef shark,
    and the rules of the whales, marlin, sardines, dolphins and deep fish): waypoints from above, depths from the side,
    a second path with a chance to switch to it, clones of reef fish schools, a speed of its own at any waypoint and,
    for blacktips, a chance to sprint there. Bends too tight for the swimmer show orange or red, with the line it will
    really swim. Downloaded as a file for the source; a saved download no longer brings back values the game has since
    changed.
- **Reef fish species on Ultra:** the old reef fish replaced by ten species, each with its own shape, colours and
  swimming: tang, yellow tang, anthias, fusilier, chromis, goatfish, scad, naso, barracuda and, new, the **bigeye
  trevally**, milling in the two big schools off the reef edge. Most reshaped and recoloured in the fish editor, as are
  the manta (black and white, a shorter tail) and the humpback.
- **Swimming like real animals:**
  - every edited path is eased to the tightest turn the animal can make at its speed (about a body length at least),
    and the change between two loops is blended: no more turning on the spot;
  - the blacktips' figure-eights redrawn so their loops meet running together; they slow into bends too tight for
    their pace;
  - the big fish's tails work harder as they speed up (wider strokes) and glide as they slow;
  - a fast predator scatters the reef fish from further off.
- **The reef:**
  - on High and Ultra, corals, sponges and big rocks fade between their detail levels instead of switching, small
    rocks grow in far off (91-130 m) and rubble is drawn further;
  - the inner reef lighter to draw: corals and sponges, and the carpets of small soft corals, at 30% of before
    (`?corals=` and `?carpets=` in the address, 0 to 1, to try more or fewer);
  - the lagoon's coral heads no longer all alike: knolls, mushrooms with broken coral at their feet, one table-topped
    near the surface; the lagoon's water clearer and bluer.
- **Sharper and steadier:** on High and Ultra, when frames are slow, the resolution drops first and the draw distance
  only a little, so nothing grows in close; plants grow in gradually; schools no longer vanish when their middle
  leaves the view; fish no longer vanish or open up when the camera is close.
- **The feel of moving:** mouse turns glide to a stop and swimming glides on after you let go (developer mode: K and R
  for the turn and swim inertia and speed, + and - to set them).
- **Blacktips** follow fixed paths, read as data: three reef circles that take their figure-eight now and then (a
  chance of 0.3 a lap), the lagoon ring, and the lagoon ring the other way, rising to the surface.
- **The night sky** (developer mode, key 8: full moon or starry) and the **pinnacle** (a test, scene 7).
- **The dive stays on screen** when the mouse is let go (another app, a screenshot): a click takes it back, Esc opens
  the menu.
- **The time of day** lasts the visit only: a night tried once no longer stays.
- Known issue: just under the surface, its underside can shimmer while the view turns (issue #1).

### v1.2

Since v1.1 (commit `a2d1a15`):

- **Ultra detail** (a fourth button): the underside of the surface is a true mirror. Under the water, outside Snell's
  window, the surface reflects everything below it (the reef, the fish, mantas, whales, sharks and dolphins; only what
  is under the water), the waves rippling the picture, slightly softened, with the haze of the whole path. Drawn at half
  size from the camera's reflection, only while the surface can be in view.
- **Scuba** (was Snorkel): you swim with fins, each kick a push and the water's drag against you, so you speed up over
  a second or two and glide to a stop (1.8 m/s, 3.2 m/s with Shift). On Ultra, the bubbles of each breath out, timed to
  the breathing: hundreds of small clear ones with bright rims and a glint, rising past your mask, wobbling, growing as
  they rise.
- **Open water is brighter**: the picture opens up smoothly, to 1.5 times, from the reef's outer edge out over the
  open sea, where nothing bright is in view.
- **The surface from below, close up**: finer ripples within about 18 m, so just under the surface the window's edge
  breaks into small flickering pieces, not screen-sized blobs.
- **The sky**: the clouds kept whole within their strip (no more cut in half), soft at its ends; the far sea fading
  to the sky's own reflection near the horizon, not to a flat colour.

### v1.1

Since v1.0 (commit `abc42f9`, the blacktip breaking the surface):

- **Spinner dolphins** (High detail): a pod that patrols round the atoll further out than the grey reef sharks,
  surfaces to breathe with a puff of foam, and leaps on the way back from a hunt (leaps, porpoising, spin leaps,
  tail-over-head). Half the time it comes to a sardine ball with no marlin and hunts it: circling, then charges, alone
  or two or three together from different sides; the calves stay out of it. Their clicks and whistles carry 150 m,
  fading with distance, more of them near the hunt.
- **Splashes** for the dolphins, all worked out from where the body really meets the surface and when:
  - water carried out of the sea on the body, peeling off it as clear threads that pinch into drops (a spin leap
    flings them out in a spiral), each drop leaving small rings where it falls back;
  - the crown: a white mass of water thrown up and out that breaks into drops on their own falling paths;
  - foam born along the line of contact (a spot for a head-first dive, the body's own outline for a flat landing),
    spreading fast, fading from white to a lace that drifts and slowly turns, gone in about 13 s;
  - rings on the water that start at the foam's edge, run ahead of it, round off with distance and rock the foam;
  - a bubble plume under the water, released as the body goes in, in little clusters, popping at the surface.
- **Sounds**: splash sounds for big and small leaps, muffled under water; the whale and dolphins muffled when your
  head is above the water. A sound tuner page, `sound_tuner.html`, with sliders for every sound.
- **Snorkel mode** (switch in the menu): a mask, breathing through the regulator under the water, a small dive computer
  (your depth, the bottom below you), no fast swimming. In free mode you can now rise 30 m into the air.
- **Blacktip sharks** cast shadows on the sand and corals, and swim at different speeds with now and then a sprint.
- **The sky**: one great heap of cumulus on the horizon, raymarched as real volumes once at load, a few small ones
  far behind it.
- **Studio**: `6` the dolphin, swimming straight on: `Z` `X` `C` `V` order a leap of each kind, `N` lets it leap by
  itself, `Space` holds it on the spot (even mid-leap); `U` the surface blacktip; `E` takes a creature up through the
  surface; `J` `K` `L` the splash sounds; `Y` slow motion at 1/2, 1/4, 1/8 (also in developer mode).
- **Developer mode**: `O` one lone dolphin doing every kind of leap, `F` a blacktip circling with its fin out of the
  water.
- Fixes: the double sky reflection on the sea seen from the air.

## License

[MIT](LICENSE): free to use, change and share, including in your own projects. Based on
[Abyssal Garden](https://github.com/Noniv/abyssal-garden) by Noniv, under the same license.


The night sky's stars are the Hipparcos bright stars as packaged by
[d3-celestial](https://github.com/ofrohn/d3-celestial), Copyright (c) 2015 Olaf Frohn, under the BSD 3-Clause license.
The moon's face is from NASA's lunar map made by the Lunar Reconnaissance Orbiter (NASA's Scientific
Visualization Studio, CGI Moon Kit; public domain).
