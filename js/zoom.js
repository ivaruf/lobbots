/*
 * zoom.js — the field is the camera's: drag, pinch, wheel and double tap.
 *
 * The owner, 2026-11-29, first "allow zoom in and out in the play field",
 * then: "You should be able to zoom with two fingers and drag with 1, let the
 * power and angle buttons be the only way to change fire settings." So the
 * field aims at nothing any more (input.js) and every touch on it is a look:
 *
 *   one finger, or the mouse   drags the view around a zoomed-in hill
 *   two fingers                zoom (pinch) and move together
 *   the wheel, a trackpad      zooms around the pointer
 *   a double tap               the whole hill again
 *
 * render.js owns the camera (zoomAt, panBy, resetView) and keeps it inside
 * the field; at the default view, the whole hill, a drag has nowhere to go
 * and simply does nothing. A drag starts only after DRAG_SLOP px, so a tap
 * stays a tap and two of them can mean "show me everything". It works
 * whoever's turn it is, so you can study the hill while a bot thinks.
 */
const DRAG_SLOP = 8;

export function createZoom(canvas, renderer) {
  const fingers = new Map(); // pointerId -> { x, y }
  let pinching = false;
  let dragging = false;
  let lastDist = 0;
  let lastMidX = 0;
  let lastMidY = 0;
  let downAt = 0;
  let downX = 0;
  let downY = 0;
  // Double tap: where and when the last clean tap ended.
  let tapAt = -1e9;
  let tapX = 0;
  let tapY = 0;

  function measure() {
    const [a, b] = fingers.values();
    lastDist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    lastMidX = (a.x + b.x) / 2;
    lastMidY = (a.y + b.y) / 2;
  }

  function onDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Capture is a convenience; moves still arrive without it.
    }
    if (fingers.size === 1) {
      dragging = false;
      downAt = performance.now();
      downX = lastMidX = e.clientX;
      downY = lastMidY = e.clientY;
      return;
    }
    if (fingers.size === 2) {
      pinching = true;
      dragging = false;
      measure();
    }
  }

  function onMove(e) {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    f.x = e.clientX;
    f.y = e.clientY;
    if (pinching && fingers.size >= 2) {
      const [a, b] = fingers.values();
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      renderer.panBy(midX - lastMidX, midY - lastMidY);
      renderer.zoomAt(midX, midY, dist / lastDist);
      lastDist = dist;
      lastMidX = midX;
      lastMidY = midY;
      return;
    }
    if (pinching || fingers.size !== 1) return;
    if (!dragging && Math.hypot(e.clientX - downX, e.clientY - downY) < DRAG_SLOP) return;
    dragging = true;
    renderer.panBy(e.clientX - lastMidX, e.clientY - lastMidY);
    lastMidX = e.clientX;
    lastMidY = e.clientY;
  }

  function onUp(e) {
    if (!fingers.has(e.pointerId)) return;
    fingers.delete(e.pointerId);
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      // Already gone.
    }
    if (pinching) {
      // A pinch is never a tap. Whichever finger stays down carries on as a
      // one-finger drag from where it is now.
      if (fingers.size < 2) pinching = false;
      if (fingers.size === 1) {
        const [f] = fingers.values();
        lastMidX = downX = f.x;
        lastMidY = downY = f.y;
        dragging = true;
      }
      tapAt = -1e9;
      return;
    }
    if (e.type !== 'pointerup' || fingers.size || dragging) return;
    const now = performance.now();
    if (now - downAt > 300) return;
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

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
}
