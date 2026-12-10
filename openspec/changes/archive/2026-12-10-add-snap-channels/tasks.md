## 1. Engine (models/DMX)

- [x] 1.1 `snapOf(channel)` in `families.js` with JSDoc (design.md decision 1). Verify: a Node
      check bundled with esbuild over the bundled profiles: Sharpy Color Wheel, Gobo Wheel, Prism
      Insertion, Prism Rotation and Shutter snap; its Dimmer, Pan, Tilt, Focus and Frost fade; MAC
      Aura Beam CTC fades and its Effect (colour macro) snaps; Generic Spot Zoom fades and Gobo
      Wheel Rotation snaps; Generic PAR RGBW colour channels fade
- [x] 1.2 `Fixture.setupSnaps()` from `setupFamilies()`: `channel.snap` on coarse channels, fine
      channels follow, runtime only. Verify: `showData` of a patched Sharpy has no new key; the
      unsaved `*` stays clear after a reload
- [x] 1.3 `Claims.settle()`: snap channels write the top's value while it fades in and while it
      releases, no allocation. Verify in the app (demo show): a Ring Colour scene with a 2-bar
      Fade In changes the beams at once, dimmers and positions still fade

## 2. Checks

- [x] 2.1 App check scenario `snap` on the test show: halfway through a Fade In a shutter and
      a colour macro already send their target while pan and dimmer are part way; halfway
      through a Fade Out they still send the leaving cue's values, then what is underneath
- [x] 2.2 `npm run app:check -- --only families --only fxfades --only curves --only playing` still
      pass (fade behaviour of continuous channels unchanged)
- [x] 2.3 `npm run app:check -- --only demo` passes

## 3. Docs and AI context

- [x] 3.1 Manual `programming/scenes` § Fade In and Fade Out: which channels jump and when (no
      preview changed). Verify in `npm run docs:manual:serve`
- [x] 3.2 `src/models/DMX/CLAUDE.md` § Merge / Settle: snap channels; `channel.snap` with the
      other runtime channel properties

## 4. Finish

- [x] 4.1 Epic doc row for `add-snap-channels`
- [x] 4.2 `npx eslint` on all touched files is clean
