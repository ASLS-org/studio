## 1. Visualizer (src/plugins/visualizer)

- [x] 1.1 Solid angle: `SPREAD_EXPONENT` 2, `MIN_SPREAD` 0.005, `MAX_SPREAD` 200, emitted with
      four decimals (`beam_shading.js`); comments updated. Verify: the five-fixture scene's beam
      rows give Sharpy > Aura narrow > PAR > Aura wide in power × spread
- [x] 1.2 Light output linear: `POWER_CURVE` 1, `MIN_POWER` 0.02, `MAX_POWER` 20
      (`geometry_fixture.js`). Verify: a 25°, 5,000 lm reference beam row keeps power × spread 1
- [x] 1.3 Lumen guess by category: 15 lm/W for Strobe and Blinder, 30 lm/W otherwise
      (`fixture_shapes.js`, the tree builder passes the profile's category). Verify: the JDC1 row's
      light output is 3.6 (18,000 lm), the Sharpy's 1.59 (7,950 lm)
- [x] 1.4 Surface soft knee per beam in `beamLight` above normal brightness (`SURFACE_START`,
      `SURFACE_KNEE`): the reference beam at 6 m untouched. Verify: screenshots of the demo's Nebula floor (Sharpy
      gobos readable, not white discs) and of the five-fixture scene, before and after
- [x] 1.5 Hue-keeping bloom bright-pass (`bloom.js`); check lens glow strength with the new light
      outputs. Verify: the demo's Nebula looking into the ring: tungsten lenses and bloom warm white,
      no orange-red fringe

## 2. Checks

- [x] 2.1 App check scenario `brightness`: the five-fixture scene, beam row order and a reference
      beam at 1; pixel reads after a render across each shaft (Sharpy peak brightest) and a Sharpy
      gobo on the floor with dark parts darker than lit ones
- [x] 2.2 `npm run app:check -- --only demo --only highlight --only position` pass (visualizer
      users)
- [x] 2.3 `npm run docs:manual:check` passes; the manual's hero compared before and after by
      screenshot

## 3. Docs and AI context

- [x] 3.1 Manual `interface/visualizer` (Lights and beams): narrow beams brighter per area, wide
      ones fainter, strobes' estimate. Verify in `npm run docs:manual:serve`
- [x] 3.2 `src/plugins/visualizer/CLAUDE.md`: brightness model (solid angle exponent 2, linear
      lumens, surface knee, hue-keeping bright-pass) where beam state and bloom are described

## 4. Finish

- [x] 4.1 Epic doc row for `fix-beam-brightness`
- [x] 4.2 `npx eslint` on all touched files is clean (the visualizer files that are
      `eslint-disable`d stay so; GLSL checked in the browser console)
