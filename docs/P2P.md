# Peer to peer

Online LOBBOTS: one host runs the match, every other device connects straight
to it, and nothing of ours runs anywhere but one small Worker for TURN.

The trade, in two lines: PeerJS's public broker introduces the devices and
sees the three-word code and connection details, never the game; the pair in
ten that cannot connect directly is relayed by Cloudflare's TURN, which sees
those players' IP addresses and traffic volume, never the game.

## Quick join

Since v0.9.0 Play online asks nothing: it walks three open rooms with fixed,
unseen names (`quick-1` to `quick-3`, `js/net/quick.js`) and for each one tries
to claim the id at the broker. Claimed means this device hosts; taken means it
joins; full (ten people) or silent for 8 seconds means the next room. The
broker allows one holder per id, so two people pressing at once cannot both
become the host.

A match in progress is joined, not skipped, with a code as well as without. The
newcomer waits in the hangar, is told a match is running, and has a seat in the
next one. They do not watch: they get none of the match's stream, and nothing
they send reaches it (`inMatch` in `js/net/session.js`).

Code words are unchanged, behind "Play with a code", and are the way to a
private game: anybody at all can land in an open room, where they see the names
in it, and a WebRTC peer can see the other's IP address.

It needs the broker, since nothing else can say who holds a room. Without one
the lobby says so. `node tools/quick-smoke.mjs` runs the walk against a pretend
broker, and `node tools/net-smoke.mjs` the guest who arrives mid-match.

## Where the rest is

It is written down in full where the code and the player meet it, so it is
not repeated here:

- `README.md`, "The honest limits": the broker, the relay, and what each sees.
- `ARCHITECTURE.md` §13 "Online": the host-authoritative shape, the replica,
  the codes and the signalling order.
- The headers of `js/net/rendezvous.js` (the broker) and `js/net/webrtc.js`
  (Cloudflare's TURN and its Worker).
