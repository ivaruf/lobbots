# Peer to peer

Online LOBBOTS: one host runs the match, every other device connects straight
to it, and nothing of ours runs anywhere but one small Worker for TURN.

The trade, in two lines: PeerJS's public broker introduces the devices and
sees the three-word code and connection details, never the game; the pair in
ten that cannot connect directly is relayed by Cloudflare's TURN, which sees
those players' IP addresses and traffic volume, never the game.

It is written down in full where the code and the player meet it, so it is
not repeated here:

- `README.md`, "The honest limits": the broker, the relay, and what each sees.
- `ARCHITECTURE.md` §13 "Online": the host-authoritative shape, the replica,
  the codes and the signalling order.
- The headers of `js/net/rendezvous.js` (the broker) and `js/net/webrtc.js`
  (Cloudflare's TURN and its Worker).
