/*
 * zoom.js — pinch, wheel and double tap on the field, turned into the camera.
 *
 * The owner, 2026-11-29: "allow zoom in and out in the play field". On a phone
 * the whole hill fits in a strip where a walker is 20 px tall, so a player can
 * now look closer. render.js owns the camera (zoomAt, panBy, resetView); this
 * file only reads fingers, and it works whoever's turn it is, so you can study
 * the hill while a bot thinks.
 *
 * ONE FINGER STILL AIMS. A drag on the field is angle and power (input.js),
 * so zoom takes TWO fingers: pinch to zoom, move them together to pan. The
 * moment a second finger lands, the aim drag of the first is cancelled and
 * both belong to the camera until they lift — a pinch must never swing the
 * barrel. That only works if these listeners hear the second finger first,
 * which is why main.js creates this before input.js, and why they are
 * capture listeners: capture runs first on the target in current browsers,
 * and registration order covers the older ones.
 *
 * A double tap goes back to the whole field. A single tap on the field does
 * nothing in this game (input.js: click-to-fire loses matches), so two quick
 * taps are free to mean "show me everything". The mouse wheel zooms around
 * the pointer; a mouse drag still aims, and the follow camera does the panning.
 */
export function createZoom(canvas, renderer, input) {
  const fingers = new Map(); // pointerId -> { x, y }
  let pinching = false;
  let lastDist = 0;
  let lastMidX = 0;
  let lastMidY = 0;
  // Double tap: where and when the last clean tap ended.
  let tapAt = -1e9;
  let tapX = 0;
  let tapY = 0;
  let downAt = 0;
  let downX = 0;
  let downY = 0;

  function measure() {
    const [a, b] = fingers.values();
    lastDist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    lastMidX = (a.x + b.x) / 2;
    lastMidY = (a.y + b.y) / 2;
  }

  function onDown(e) {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size === 1) {
      downAt = performance.now();
      downX = e.clientX;
      downY = e.clientY;
      return;
    }
    if (fingers.size === 2) {
      pinching = true;
      input.cancelDrag();
      measure();
    }
    // The second finger is the camera's, never a new aim drag.
    e.stopImmediatePropagation();
  }

  function onMove(e) {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    f.x = e.clientX;
    f.y = e.clientY;
    if (!pinching || fingers.size < 2) return;
    e.stopImmediatePropagation();
    const [a, b] = fingers.values();
    const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    renderer.panBy(midX - lastMidX, midY - lastMidY);
    renderer.zoomAt(midX, midY, dist / lastDist);
    lastDist = dist;
    lastMidX = midX;
    lastMidY = midY;
  }

  function onUp(e) {
    if (!fingers.has(e.pointerId)) return;
    fingers.delete(e.pointerId);
    if (pinching) {
      e.stopImmediatePropagation();
      if (fingers.size < 2) pinching = false;
      // A pinch's fingers are never taps. One left behind rests until it
      // lifts: its aim drag was cancelled when the pinch began.
      tapAt = -1e9;
      return;
    }
    if (e.type !== 'pointerup' || fingers.size) return;
    const now = performance.now();
    const still = Math.hypot(e.clientX - downX, e.clientY - downY) < 12 && now - downAt < 300;
    if (!still) return;
    if (now - tapAt < 340 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 48) {
      renderer.resetView();
      tapAt = -1e9;
      return;
    }
    tapAt = now;
    tapX = e.clientX;
    tapY = e.clientY;
  }

  function onWheel(e) {
    e.preventDefault();
    // A trackpad pinch arrives as a ctrl-wheel with small deltas; both zoom.
    const step = e.ctrlKey ? 0.01 : 0.0015;
    renderer.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * step));
  }

  canvas.addEventListener('pointerdown', onDown, true);
  canvas.addEventListener('pointermove', onMove, true);
  canvas.addEventListener('pointerup', onUp, true);
  canvas.addEventListener('pointercancel', onUp, true);
  canvas.addEventListener('wheel', onWheel, { passive: false });
}
