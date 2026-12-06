# Two-Phone Multiplayer (experimental)

Two players, one cat each, on two devices. There is no game server: the devices
talk to each other directly over a WebRTC data channel. This page explains how
they find each other (matchmaking) and how the game stays in sync once they have.

Code: [`src/net/`](src/net/)

| File | Role |
| --- | --- |
| `transport.js` | Room codes, the PeerJS handshake, the same-browser test transport |
| `NetSync.js` | Host and guest roles, messages, disconnect handling |
| `snapshot.js` | Binary encoding of cat and prop state |
| `NetLobby.js`, `net.css` | The "Play on Two Phones" screens, code and QR |

## Matchmaking

Two browsers can't open a WebRTC connection to each other out of the blue.
Each one first has to learn the other's session description (codecs, keys) and
its network candidates (local IP and port, and sometimes a public address).
That exchange is called signaling, and it needs a meeting point both sides can
reach. This game uses the free public **PeerJS** broker at `0.peerjs.com` as that
meeting point. It carries only a few small messages per connection; no game data
goes through it.

### Hosting

1. The host taps **Host on This Phone**.
2. `transport.js` makes a 4-character room code from an alphabet without
   look-alike characters (no `0`/`O`, `1`/`I`), for example `K7QD`.
3. It registers with the broker under the peer id `bytes-adventures-k7qd`.
   If that id is already taken, it picks a new code (up to 4 tries).
4. The lobby shows the code, plus a QR code and a link to the same page with
   `?join=K7QD` added. The link keeps `gfx`, `net` and `peer` from the host's
   URL, so a host running `?gfx=low` hands low graphics to the guest too.

### Joining

1. The guest scans the QR code (or opens the link, or types the code).
   With `?join=CODE` in the URL the game skips straight to joining.
2. The guest registers with the broker under a random id and asks it to
   connect to `bytes-adventures-<code>`.
3. The broker passes the offer and answer between the two phones. The phones
   then try each network path they know, and pick one that works:
   - **Same Wi-Fi:** the direct local path almost always wins, so traffic
     stays inside the home network.
   - **Different networks:** a STUN server tells each phone its public address
     so they can try to reach each other. If that fails, PeerJS's default TURN
     relay can carry the traffic. This was not designed for or tested.
4. Once the data channel opens, the broker is no longer needed. The game uses
   one reliable, ordered channel in raw mode (strings for control messages,
   ArrayBuffers for snapshots).
5. The guest sends `join`; the host answers `hello` with the level, the round
   state, which cat the guest plays, and the number of props and interactables
   so the guest can warn if its build of the level does not match.

If the code is wrong the broker reports `peer-unavailable`, shown as
"No game with that code". If the broker can't be reached, the lobby says so.
Joining gives up after 20 seconds.

Only one guest is accepted at a time. A third device is told "That game
already has two players".

## Roles once connected

**The host is the game.** It runs all the physics, the scoring and the clock,
exactly as in single-player, and plays the cat chosen on the start screen. The
other cat, normally the Buddy AI, is driven by the guest's input instead.

**The guest is a mirror with one predicted cat.**

- 30 times a second it sends its stick direction (already turned into a world
  direction using its own camera), sprint and crouch. Buttons (jump, swipe,
  yank, meow) go out the moment they are pressed.
- It moves its own cat locally straight away, so steering feels immediate.
  When the host's position for that cat drifts more than 35 cm away (or more
  than a few centimetres while standing still), the guest eases toward it;
  past 1.2 m it snaps.
- Swipes and yanks only play their animation and sound on the guest. The host
  applies their effect, so a drawer never opens twice.
- It never scores, breaks or topples anything by itself. Scores, breaks and
  interactions (drawers, cables, lamps) arrive from the host and are replayed.

**Snapshots** go from host to guest up to 30 times a second: both cats
(position, velocity, facing, animation timers) and every prop that is awake or
has just fallen asleep. Once a second a keyframe lists every prop, which fixes
any drift and is about 9 KB on the largest level. Props are identified by the
order the level builds them in, which is why `npm test` checks that two builds
of a level come out in the same order.

**Round flow** belongs to the host: start, level switch, reset, game over. When
the guest taps Play Again, Reset, Switch Level or Keep Playing, it asks the host,
and the host does it for both phones. Swap Cat and Summon Buddy are hidden in
network play, because each phone owns one cat.

## Disconnects and reconnects

- Both sides send something at least 30 times a second, so 5 seconds of silence
  counts as gone (closed tab, locked screen, Wi-Fi drop). WebRTC by itself can
  take 30 seconds to notice. A page that closes also says goodbye right away.
- **Host side:** the guest's cat goes back to the Buddy AI and a toast says the
  other player left. The room code stays open.
- **Guest side:** a "Connection Lost" screen with a Reload button. The page URL
  carries `?join=CODE`, so reloading rejoins the same game, mid-round included.
- If the **host** phone sleeps or closes, the game stops: it runs the
  simulation. Its room code is gone, so host again and share the new code.

## Testing without two phones

- `?net=local` swaps PeerJS for a `BroadcastChannel`: host in one tab, join
  in another tab of the same browser. No network needed.
- `?peer=host:port` points PeerJS at a self-hosted PeerServer
  (`npx peerjs --port 9000`, from the `peer` npm package) instead of the public one.
- `window.__GAME__.net.stats` shows message counts and bytes in each direction.

## Known limits

- Two players only.
- Depends on `0.peerjs.com` for the handshake. If it is down, nobody can join
  (games already connected keep going). A way around it would be a QR-only
  handshake, where each phone shows its connection details as a QR code for
  the other to scan.
- Fast-tumbling props can look slightly jumpy on the guest, because they are
  corrected from snapshots.
- Both phones must run the same version of the game. A version mismatch is
  detected and reported, but only at the protocol level.
