/*
 * quick.js — press Play online and be in the same game as everybody else.
 *
 * No code and no choice of host or join: there are three open rooms with
 * names nobody ever sees, and every device walks them in the same order. It
 * tries to CLAIM each one, and the broker answers the only question that
 * matters. An id has one holder, so either the room was empty and this device
 * is now its host, or somebody is there and this device joins them. Claiming
 * first, rather than looking first, is what stops two people who press at the
 * same moment from both becoming hosts and waiting for each other.
 *
 * A match already running is not a reason to walk on: with this few players
 * the next room is almost certainly empty, so the newcomer waits in the hangar
 * and is seated in the next match (session.js). Only a full or silent room is.
 *
 * The names are not three code words, so the keypad cannot reach these rooms
 * and a private game cannot land in one.
 *
 * shortcut: the walk stops at the first empty room, so someone can open room
 * one while people play in room two; worth a second look once rooms fill up.
 */

export const QUICK_ROOMS = ['quick-1', 'quick-2', 'quick-3'];

/*
 * host(room) and join(room) resolve with a session or throw an error with a
 * key (or, refused by a host, a why); cancelled() says the player has walked
 * away. Resolves with a session, or null when every room was full or silent,
 * or nobody is waiting any more.
 */
export async function findRoom({ host, join, cancelled }) {
  for (const room of QUICK_ROOMS) {
    if (cancelled()) return null;
    try {
      return await host(room);
    } catch (error) {
      // Only "somebody has it" means there is somebody to join. Anything else
      // is the broker being out of reach, and the next room is no nearer.
      if (error?.key !== 'codeTaken') throw error;
    }
    if (cancelled()) return null;
    try {
      return await join(room);
    } catch (error) {
      // Walking on would leave two friends in two rooms with no idea why.
      if (error?.why === 'version') throw error;
    }
  }
  return null;
}
