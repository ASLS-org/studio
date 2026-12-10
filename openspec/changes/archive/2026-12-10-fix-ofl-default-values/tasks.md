## 1. Fixture profiles

- [x] 1.1 `ofl.adapter.js`: read each channel's `defaultValue` (DMX value or percentage, its
      `dmxValueResolution`) into the profile channel, 16-bit on coarse and fine; template channels
      carry it to every pixel; Pan and Tilt keep the centre
- [x] 1.2 Node check over the whole library (bundled adapter): every profile builds, CUEPIX WW4
      Strobe 32, a 50% Zoom 128, Pan/Tilt 127/128, a 16-bit default split right
- [x] 1.3 Notes: `src/models/DMX/CLAUDE.md` (start values), skill `fixture-library`
- [x] 1.4 Intensity rests at the start value: `Channel.restValue` from the profile, no longer
      recorded by `Claims.refreshSlot` when a resting slot is taken (`rested` flag removed)

## 2. Verify and document

- [x] 2.1 App check scenario: a CUEPIX WW4 patched on the test show lights from its dimmer and
      warm-white faders; its Strobe rests at 32 after an Intensity scene stops
- [x] 2.2 Manual: `programming/patching` (a changed mode's new channels), `concepts/timing`
      (Intensity rests at its default)
- [x] 2.3 `npm run app:check -- --only demo` passes; touched files lint clean
