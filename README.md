# Squid Game 3D — Red Light, Green Light

A real-time multiplayer browser game inspired by the "Red Light, Green Light" challenge. Survive the doll's gaze, reach the finish line, and don't get caught moving on red light.

## Stack

- **Backend:** Node.js, Express, Socket.io — authoritative room/game state, real-time sync.
- **Frontend:** Vanilla JS (ES modules, no build step) + Three.js for 3D rendering.
- **Audio:** All sound effects (gunfire, screams, alarms, chimes) are synthesized live with the Web Audio API — no external audio assets.
- **3D models:** Procedurally built from primitives (players, doll, guards, map) — no external asset downloads, fully self-contained.

## Run it

```bash
npm install
npm start
```

Open `http://localhost:3000` in a browser. Open it in multiple tabs/devices to test multiplayer.

## How it works

- **Quick Play** drops you into any open room, or creates a new one.
- **Create Room** generates a 6-character room code others can join with (`Join Room`) or via a shareable link (`?room=CODE`).
- Each room holds up to **50 players** and runs a **60-second lobby countdown**. If the room fills to capacity before the timer ends, the match starts immediately. Otherwise, any empty seats are filled with bots when the timer hits zero.
- Once the match starts, the giant doll alternates between green light (move freely) and red light (freeze!) on unpredictable random timers. Moving during red light gets you eliminated — instantly, with no warning of exactly when light will flip.
- Reach the finish line before the 4-minute match clock runs out to survive.
- Bots play with randomized "skill" — some freeze instantly, some risk it and get caught — so every match plays out differently.

## Controls

- `W` / `Arrow Up` — move forward
- `A` / `D` or `Arrow Left` / `Arrow Right` — strafe

## Project structure

```
server/
  index.js         Express + Socket.io wiring, route handlers
  Room.js           Game state machine: lobby timer, light cycle, movement, elimination, win/loss
  RoomManager.js    Tracks all active rooms, room code generation
  utils.js          Room code + bot name helpers
public/
  index.html        Screens: menu, lobby, countdown, game, results
  css/style.css
  js/
    main.js         Screen flow + Socket.io event wiring
    network.js       Socket.io client wrapper
    game.js          Client-side render loop, input capture, HUD updates
    scene.js         Three.js scene/camera/lighting/map construction
    characters.js    Procedural player + doll 3D models, walk/elimination animations
    audio.js         Web Audio synthesized sound effects
```
