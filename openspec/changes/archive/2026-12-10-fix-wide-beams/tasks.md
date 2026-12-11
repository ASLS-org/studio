## 1. Visualizer

- [x] 1.1 `air_beams.js` MODE 1: soft gobo sampled where the segment carries the most light (the
      end nearest the lens), its disk coordinate clamped inside; open slots skip the term
- [x] 1.2 `bloom.js`: glow facing from the beam's field (full inside it, falling off outside to a
      dim side glow); inside the beam, size and strength grow with light output (log scale, size
      up to about 1 m); glowing cells unchanged
- [x] 1.3 `fixture_shapes.js`: 15 lm/W for Strobe only, Blinder at 30
- [x] 1.4 Notes: `src/plugins/visualizer/CLAUDE.md` (brightness bullet, bloom row)

## 2. Review

- [x] 2.1 Screenshots: a blinder, a JDC1 and a Sharpy seen inside, near, side and behind at Low,
      Medium and High; the demo from the audience and the default camera; shown before the full
      checks

## 3. Verify and document

- [x] 3.1 App check `brightness`: no dip in the haze above a blinder's lens looking up its beam at
      Medium; a blinder 20° off axis glares above a Sharpy 20° off axis; a Sharpy's glare drops
      off axis; the blinder counts 6,870 lm and the strobe 18,000
- [x] 3.2 Manual `interface/visualizer`: glare and brightness paragraph; `npm run docs:manual:check`
- [x] 3.3 Full `npm run app:check` after the review; touched files lint clean
