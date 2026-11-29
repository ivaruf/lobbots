/*
 * input.js — keyboard and pointer turned into the five intents the game has.
 *
 * Nothing here knows what a mech is. It reports what the player asked for and
 * js/main.js decides whether the sim is listening:
 *
 *     onAngle(delta)   integer degrees, signed
 *     onPower(delta)   integer power points, signed
 *     onWeapon(dir)    -1 / +1 through the arsenal
 *     onFire()
 *     onEscape()       one step back — main.js decides what that is
 *
 * Two rules give this file most of its shape.
 *
 * THE FIELD IS NOT A CONTROL (since 2026-11-29). A drag on the field used to
 * aim, horizontal for angle and vertical for power. The owner: "You should be
 * able to zoom with two fingers and drag with 1, let the power and angle
 * buttons be the only way to change fire settings." So the field belongs to
 * the camera (js/zoom.js: one finger moves it, two zoom), and the barrel moves
 * only by the HUD's pills (js/ui.js, holdRate below) and these keys — which
 * also means a finger moving around the hill can never nudge a shot.
 *
 * THE DOM OWNS ITS OWN KEYS. A key event whose target is a text field is that
 * field's business and we never see it, except that Escape there leaves the
 * field. A button owns Enter, Space and Tab
 * only when the player reached it WITH THE KEYBOARD, so
 * tabbing to a weapon and pressing Space picks it. A button that merely kept
 * focus after a mouse click owns nothing: clicking a weapon and then reaching
 * for the arrows and Space must aim and fire, not press the weapon again, and
 * until 2026-10-01 it silently did neither. Arrows, Q and E never belong to
 * a button at all. Escape is
 * the single exception in both directions: it works from anywhere, and even
 * when the sim has taken the controls away, because "I cannot get out of
 * this" is the one failure a pause button exists to prevent. It goes one step
 * back (hub §2) — a panel's Back, the pause menu in play, the arcade from the
 * setup screen — and js/main.js onEscape says which.
 *
 * Direction convention, chosen once and shared with the HUD pills: RIGHT and
 * UP raise the number on the readout. → and a rightward drag raise the angle,
 * ↑ and an upward drag raise the power. The alternative — mapping the drag to
 * where the barrel physically swings — needs to know which way the mech
 * faces, which is the sim's business, and it reverses itself halfway across
 * the field. Matching the readout is the rule that never lies.
 */

// ---------------------------------------------------------------------------
// The hold ramp. Exported because js/ui.js drives the HUD's − / + pills from
// exactly this curve: one tuning for the pills and the arrow keys, or they
// drift apart the first time either is touched.
//
// A press is one step. Keep holding and, after a beat long enough that a tap
// is never two steps, it repeats — starting brisk and winding up.
//
// The ramp is QUICK, and quicker than the first playtest had it: angle runs
// 0..180 and power 1..100, and the owner's first note was that a held key
// crawled. A held arrow now swings the barrel across the whole field in
// about two seconds, the way the old DOS game did. Fine control is a tap
// (one step), Shift on the keyboard (one step, no repeat), or the drag.
// ---------------------------------------------------------------------------

/** Seconds a press is held before it begins to repeat at all. */
export const HOLD_DELAY = 0.2;

const RATE_START = 18; // steps/second the moment repeating starts
const RATE_END = 110; // steps/second once wound all the way up
const RAMP = 0.9; // seconds from one to the other

/** Steps per second for a press that has been held `heldSeconds`. */
export function holdRate(heldSeconds) {
  const t = Math.min(1, Math.max(0, (heldSeconds - HOLD_DELAY) / RAMP));
  // Squared, so the first half-second stays controllable and the long hold
  // is the one that gets away from you.
  return RATE_START + (RATE_END - RATE_START) * t * t;
}


export function createInput(canvas, handlers = {}) {
  const on = {
    onAngle() {},
    onPower() {},
    onWeapon() {},
    onFire() {},
    onEscape() {},
    ...handlers,
  };

  let enabled = false;

  // ------------------------------------------------------------------ keys
  // One entry per axis while its key is down: { dir, t, acc }. `acc` counts
  // fractional steps so the ramp above can be integrated smoothly rather than
  // rounded into a stutter.
  const held = { angle: null, power: null };
  let raf = 0;
  let lastFrame = 0;

  function startHold(axis, dir, emit) {
    const cur = held[axis];
    if (cur && cur.dir === dir) return; // OS key-repeat: already running
    held[axis] = { dir, t: 0, acc: 0, emit };
    emit(dir); // the press itself is always worth exactly one step
    if (!raf) {
      lastFrame = now();
      raf = requestAnimationFrame(tick);
    }
  }

  function stopHold(axis) {
    held[axis] = null;
    if (!held.angle && !held.power && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  }

  function stopAll() {
    stopHold('angle');
    stopHold('power');
  }

  function now() {
    return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  }

  function tick() {
    raf = 0;
    const t = now();
    // A backgrounded tab hands back a huge dt; clamp it or the barrel swings
    // half a circle the moment the player comes back.
    const dt = Math.min(0.1, Math.max(0, t - lastFrame));
    lastFrame = t;
    for (const axis of ['angle', 'power']) {
      const h = held[axis];
      if (!h) continue;
      h.t += dt;
      if (h.t < HOLD_DELAY) continue;
      h.acc += holdRate(h.t) * dt;
      const steps = Math.floor(h.acc);
      if (steps > 0) {
        h.acc -= steps;
        h.emit(h.dir * steps);
      }
    }
    if (held.angle || held.power) raf = requestAnimationFrame(tick);
  }

  /** A text field owns every key it gets — Escape only to leave it. */
  function isField(t) {
    if (!t || !t.tagName) return false;
    const tag = t.tagName;
    return (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      t.isContentEditable === true
    );
  }

  /**
   * The button a pointer last pressed, while it still holds the focus that
   * press gave it. Tracked by hand rather than read off :focus-visible,
   * because browsers promote a mouse-focused element to focus-visible on the
   * very first key pressed over it — which is exactly the key in question.
   * Any focus that arrives some other way (Tab, script) clears it.
   */
  let pointerFocus = null;
  document.addEventListener('pointerdown', (e) => {
    pointerFocus = e.target && e.target.closest ? e.target.closest('button, [role="button"]') : null;
  }, true);
  document.addEventListener('focusin', (e) => {
    if (e.target !== pointerFocus) pointerFocus = null;
  }, true);

  /** A button the keyboard brought focus to: it owns Enter, Space and Tab. */
  function isKeyboardButton(t) {
    if (!t || !(t.tagName === 'BUTTON' || t.getAttribute?.('role') === 'button')) return false;
    return t !== pointerFocus;
  }

  function onKeyDown(e) {
    if (isField(e.target)) {
      // Escape in a field leaves the field and does nothing else. The lobby's
      // callsign box sits on a screen where Escape is Back, and dismissing an
      // autocomplete must not also walk the player out of the room.
      if (e.key === 'Escape') {
        e.preventDefault();
        e.target.blur();
      }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return; // browser shortcut, not ours

    if (e.key === 'Escape') {
      // Always, enabled or not: this is the way out. What "out" means on each
      // screen is main.js's onEscape; this only makes sure it is the one
      // thing the press does.
      e.preventDefault();
      if (e.repeat) return;
      stopAll();
      on.onEscape();
      return;
    }

    const owned = e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter' || e.key === 'Tab';
    if (owned && isKeyboardButton(e.target)) return;
    if (!enabled) return;
    // A mouse-clicked button still holding focus would otherwise answer the
    // Space we are about to treat as FIRE with a click of its own on keyup.
    if (owned && e.target && e.target.tagName === 'BUTTON') e.target.blur();

    switch (e.key) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        // The keys move the BARREL, not the number: 0° points right and 180°
        // points left, so the right arrow lowers the angle. Reading it the
        // other way round was the first bug the owner found.
        const dir = e.key === 'ArrowRight' ? -1 : 1;
        e.preventDefault();
        // Shift is the fine adjustment: one degree per press, no repeat, and
        // OS key-repeat ignored so a leaned-on key cannot sneak a ramp in.
        if (e.shiftKey) {
          if (!e.repeat) on.onAngle(dir);
          return;
        }
        startHold('angle', dir, on.onAngle);
        return;
      }
      case 'ArrowUp':
      case 'ArrowDown': {
        const dir = e.key === 'ArrowUp' ? 1 : -1;
        e.preventDefault();
        if (e.shiftKey) {
          if (!e.repeat) on.onPower(dir);
          return;
        }
        startHold('power', dir, on.onPower);
        return;
      }
      case 'q':
      case 'Q':
        e.preventDefault();
        if (!e.repeat) on.onWeapon(-1);
        return;
      case 'e':
      case 'E':
        e.preventDefault();
        if (!e.repeat) on.onWeapon(1);
        return;
      case 'Tab':
        // Only while we hold the controls: outside a turn, Tab is the
        // browser's and a player reaching for a button must still find one.
        e.preventDefault();
        if (!e.repeat) on.onWeapon(e.shiftKey ? -1 : 1);
        return;
      case ' ':
      case 'Spacebar':
      case 'Enter':
        e.preventDefault();
        if (!e.repeat) {
          stopAll();
          on.onFire();
        }
        return;
      default:
        return;
    }
  }

  function onKeyUp(e) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') stopHold('angle');
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') stopHold('power');
  }

  // ----------------------------------------------------------------- wire
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  // A lost window keeps no keys down: alt-tabbing away mid-hold used to leave
  // the barrel climbing forever.
  window.addEventListener('blur', stopAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAll();
  });


  return {
    /** main.js enables this only while a human is aiming. */
    setEnabled(v) {
      const next = !!v;
      if (next === enabled) return;
      enabled = next;
      if (!enabled) stopAll();
    },
    get enabled() {
      return enabled;
    },
  };
}
