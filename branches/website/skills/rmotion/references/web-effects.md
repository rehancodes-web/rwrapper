# Interactive web effects

Choose one effect that explains the subject or makes navigation easier. Keep the underlying content usable before animation starts. These recipes use browser APIs. The linked examples are optional visual references.

## Glass lettering that breaks into dust

[Working title](https://rehancodes-web.github.io/websitedemos/) · [Canvas implementation](https://github.com/rehancodes-web/websitedemos/blob/b1f4443/glass-dust.js)

1. Keep a real heading. Give the decorative render empty alt text and hide its canvas from assistive technology. Use a same-origin transparent image or render type after fonts load. For rounded glass, sample a signed distance field, derive normals from its gradient and shade the bevel with studio highlights. Keep a clean resting render.
2. Sample the image on a jittered grid. Skip transparent cells. Each grain owns a source coordinate, colour, mass, velocity, size, release timer and matching alpha-mask cell. Cut out only the moving cells with destination-out. Restore those cells as their grains return. Leave untouched glyphs sharp.
3. Map pointer positions from the bounding rectangle to a fixed simulation width such as 576. Measure velocity in those units per second. Sweep the segment between samples, including turns, to catch fast gestures. Test both resting positions and airborne positions so a reverse swipe can catch particles mid-flight. Vary fracture thresholds using correlated noise. A stationary hover gets a small lift and local eddies. Moving input transfers momentum along the stroke.
4. Use a fixed 1/120 second step with a bounded accumulator. Start with 0.1–0.55 seconds of free flight, mass-dependent air resistance and downward gravity. Restore cohesion with a damped spring. These functions assume positive mass near one, an origin (u,v) and a contact weight from zero to one.

```js
function push(p, dx, dy, seconds, contact) {
  const length = Math.hypot(dx,dy);
  if (!length) return;
  const speed = 1900*Math.tanh(length/Math.max(seconds,0.004)/1900);
  const coupling = 1-Math.exp(-length*0.075*contact/p.mass);
  p.vx += (dx/length*speed-p.vx)*coupling;
  p.vy += (dy/length*speed-p.vy)*coupling;
  p.free = 0.11+contact*(0.22+speed*0.0001);
}
function step(p, dt) {
  p.free -= dt;
  const w = p.free>0 ? 0 : 12/Math.sqrt(p.mass);
  const drag = w ? 1.76*w : 4.1/p.mass;
  p.vx += ((p.u-p.x)*w*w - drag*p.vx)*dt;
  p.vy += ((p.v-p.y)*w*w - drag*p.vy + (w?0:210))*dt;
  p.x += p.vx*dt;
  p.y += p.vy*dt;
}
```

### Prevent a straight cut at the edges

Oversize the canvas by about 25% on each side. Intersect its extents with the viewport and clipping ancestors including their actual overflow clip margins. Convert those extents into the same coordinates as the grains. Recompute on viewport and element resize. Apply the following only to moving particles. Keep integrating invisible particles so they can fly back in.

```js
const gap = Math.min(x-left, right-x, y-top, bottom-y);
const t = Math.max(0,Math.min(1,(gap-2)/(58+16*seed))); // seed in [-1,1]
const size = radius*t*t*(3-2*t);
```

Fade before adjacent copy. Preserve vertical scrolling and pinch zoom for horizontal gestures. Release on pointer leave, up, cancellation, lost capture and blur. Stop rendering when settled, offscreen or hidden. Reduced motion keeps the glass intact.

## Other effect recipes

- **[Dust hologram](https://rehancodes-web.github.io/websitedemos/#demo/dust)**. Sample text alpha into a cloud with stable depth per point. Project with perspective, vary brightness by depth and reassign targets when the word changes. A scatter control gives points a short impulse. Keep a text equivalent.
- **[Action spiral](https://rehancodes-web.github.io/websitedemos/#demo/spiral)**. Map drag distance to unwrapped progress. For each item wrap phase into [0,1), use angle = phase × turns × 2π, radius = inner + span × phase², and rotate the item along the tangent. Draw small items first. Snap to steps on release. Provide previous and next buttons and avoid trapping page scroll.
- **[Dynamic hand](https://rehancodes-web.github.io/websitedemos/#demo/hand)**. Draw an SVG hand anchored at the index fingertip. Measure button centres in the same container, then translate and rotate around the tip. Follow hover and keyboard focus, press briefly on selection and return to the chosen item on leave. Set pointer-events to none on the artwork.
- **[Infinite gallery](https://rehancodes-web.github.io/websitedemos/#demo/infinite)**. Track unbounded pan coordinates. Recycle a fixed viewport-sized tile pool plus overscan, using ((n % count) + count) % count for negative indices. Fling using recent velocity, then settle to a tile. Suppress clicks after drags and provide keyboard navigation plus an accessible project link.
- **[Zero gravity](https://rehancodes-web.github.io/websitedemos/#demo/gravity)**. Integrate velocity in seconds. Transfer recent drag velocity on release, separate overlapping bodies and exchange only approaching normal velocities. Dampen impacts when gravity is on. Pause when hidden and offer pause, reset and keyboard selection.
- **[3D environment](https://rehancodes-web.github.io/websitedemos/#demo/room)**. Compose real geometry, materials and lighting. Ease camera position and aim independently between labelled stations. Bound drag movement, cap pixel ratio, share geometry and render on demand. Provide reset, an image fallback, text for each stop and instant camera cuts with reduced motion.
- **Exploded software stack**. Put each component in an SVG group under one isometric projection. Stagger separation along the vertical axis and move pulses through connected ports. Keep callouts attached. Give the toggle an accessible name and pressed state.
- **Scroll storytelling**. Map progress to chapter transforms. Use a sticky stage for horizontal travel, independent depth rates for parallax, staggered sticky offsets for stacking cards and variable weight or clipping for kinetic typography. Offer direct chapter controls and a readable document flow for short screens and reduced motion.
- **Reveal sliders and reactive sound**. Drive clipping with a labelled range input. Start audio only on explicit play, ramp gain to prevent clicks, and stop audio and visual frames on teardown.

## Browser acceptance checks

Compare equal paths left and right, fast and slow, then reverse mid-flight. The centroid should follow the input and faster swipes should travel farther. Compare the settled title with the original. Check both edges at narrow phone, tablet and desktop widths for hard clipping, horizontal scroll and overlap. Test touch cancellation, keyboard actions, resize, hidden tabs and reduced motion. Verify no leftover animation loop or active audio after leaving the page.
