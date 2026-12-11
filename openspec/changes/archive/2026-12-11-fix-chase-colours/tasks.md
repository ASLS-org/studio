## 1. Fix

- [x] 1.1 `uikit.input.select.vue`: the `modelValue` watcher sets what the select shows without
      emitting `update:modelValue` or `input`; choices by pointer or keyboard still emit
- [x] 1.2 `group.model.js` colour setter: same colour does nothing; otherwise repaint only the
      chases in the previous colour

## 2. Verify and document

- [x] 2.1 App check scenario: clicking Ring, Floor, Ring in the demo keeps every chase colour and
      the show saved; setting Ring's colour repaints only its chases in the old colour; the
      `selects` scenario still passes
- [x] 2.2 Manual `programming/groups`: the Color row; touched files lint clean; demo check passes
