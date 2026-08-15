# Original canvas source

`particles.js` is the original HTML canvas implementation these SVGs were
adapted from. It drives `<canvas>` elements classed by pattern name
(`fibonacci`, `donut`, `asteroids`, `wave`, `gravitydispersion`, `power`)
with an IntersectionObserver, a spatial grid for connection lookups, and
per-pattern particle behaviors.

GitHub READMEs cannot execute JavaScript, so `../generate.js` re-expresses
the patterns declaratively: SMIL `animateTransform` for orbital motion and
CSS keyframes for the fade-in/fade-out pulsation.
