/* ==== REEF FISH: BEHAVIOUR PRESETS ====
   A species names a preset (behaviour: 'coralCloud') and gets all its settings; anything it sets itself overrides the
   preset (nested objects such as picks are merged). New species with the same way of life just name the preset. */
const REEF_BEHAVIOURS = {
  // Coral-head cloud: small plankton pickers that live in a cloud over "their" coral head (chromis, anthias; also fits
  // e.g. Dascyllus humbugs, other Pseudanthias, cardinalfish, sweepers at dusk). Biology: they hover facing the current
  // close over the branches, densest near the coral, picking plankton with tiny lunges; on danger the whole group dives
  // into the branches and slowly rises back. Never in open water, never grazing the rock.
  coralCloud: {
    reefBand: [.15, 1],       // m over the coral under each fish (the game's small groups); reefBandBig for big schools
    bandBias: 2.2,            // > 1: denser near the coral (a fish's place in the band ^ bias)
    riseScale: .25,           // the old schools' slow rise and fall x this: each fish keeps its layer, bobbing ~10-20 cm
    // climbing and sinking are swum: the body pitched to the path's real angle, at most `up` / `down` rad (25 / 20
    // degrees); vertical speed at most swimming speed x tan(that), or vmin m/s by fin power when nearly still (then
    // the body stays at the limit angle); it changes by at most acc m/s^2. Diving to hide: 0.6 m/s, head down to 50.
    climb: { up: .44, down: .36, vmin: .02, acc: .15 },
    spreadSmall: .45,         // sideways / vertical spread of small groups (x the old fish's), a tight cloud
    loopFit: .6,              // small groups' loops shrunk to fit over their coral head (then bent toward rock)
    cruiseBL: .9,             // slow hovering (body lengths per second)
    picks: { bl: .6, every: 150 },   // plankton picks: a gentle lunge (bl body lengths) + settle back, about every `every` s per fish
    hide: 1,                  // on a shark / marlin: dive into the coral (1 = all the way), sideways flight cut to 25%
  },
};
function reefBehave(def) {
  const B = REEF_BEHAVIOURS[def.behaviour];
  if (!B) return def;
  const o = Object.assign({}, B, def);
  for (const k in B) if (B[k] && typeof B[k] === 'object' && !Array.isArray(B[k]) && def[k]) o[k] = Object.assign({}, B[k], def[k]);
  return o;
}
