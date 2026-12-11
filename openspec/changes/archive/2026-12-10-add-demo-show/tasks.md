## 1. Test show

- [x] 1.1 Copy today's demo to `scripts/app/check.showfile.json`; the app check serves it in place
      of `demo.showfile.json` (only that request intercepted)
- [x] 1.2 Scenarios that check the demo's contents (palettes count) read the test show's

## 2. Demo show (design.md)

- [x] 2.1 Rig: Ring (16 Sharpy) and Floor (8 Sharpy) on universe Beams; Washes (8 LEDWash 600 on
      booms), Blinders (6 CUEPIX WW4) and Strobes (4 GLP JDC1) on universe Stage, placed as in
      design.md
- [x] 2.2 Presets: White, Cold, Tungsten, Red, Deep Blue per fixture; Home, Down, Audience;
      Tunnel, Twist, Cone, Iris, Crown, Crowd, Fan, Stage, Wide
- [x] 2.3 Cues per group as in design.md (recorded through the programmer, presets linked, soft
      waves, blinders and strobes at 60%, fades with curves)
- [x] 2.4 Ten Master rows of short looping chases (1, 2 or 4 bars), each row in one colour by
      energy; BPM 120, haze on
- [x] 2.5 Live group (every fixture, no chases): Layer overrides as in design.md
- [x] 2.6 Saved through Studio (`showData`) as `public/demo/showfiles/demo.showfile.json`; size
      checked gzipped

## 3. Kept working

- [x] 3.1 App check scenario `demo` passes on the new show: opens clean, presets resolve, every cue
      plays, every Master row lights its groups, a Live override over a row changes it and
      hands back, stays saved
- [x] 3.2 Definition of done: the demo shows new features and still plays (root `CLAUDE.md`)
- [x] 3.3 Skill `run-studio` § Demo and test shows describes the new demo

## 4. Verify and document

- [x] 4.1 Manual: `programming/palettes`, `rig/showfiles` describe the new demo
- [ ] 4.2 Screenshots of each row from the audience for review; frame rate in a browser
- [x] 4.3 After review: the full app check
