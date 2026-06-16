const { randomBetween, randomBotName } = require('./utils');

const CAPACITY = 50;
const LOBBY_SECONDS = 60;
const MAP_LENGTH = 130; // z distance from start (0) to finish line
const FINISH_Z = 120;
const MOVE_SPEED = 7.5; // units / second
const STRAFE_SPEED = 4.5;
const RED_GRACE_MS = 250; // human reflex grace after light is fully red
const MATCH_DURATION_MS = 4 * 60 * 1000; // 4 minute hard cap
const TICK_MS = 100;

const LIGHT = {
  GREEN: 'green',
  TURNING_RED: 'turning_red',
  RED: 'red',
  TURNING_GREEN: 'turning_green',
};

let nextNumber = 1;

class Room {
  constructor(code, io) {
    this.code = code;
    this.io = io;
    this.players = new Map(); // id -> player state
    this.status = 'lobby'; // lobby | starting | playing | ended
    this.createdAt = Date.now();
    this.lobbyEndsAt = this.createdAt + LOBBY_SECONDS * 1000;
    this.light = LIGHT.GREEN;
    this.lightChangedAt = Date.now();
    this.lightDuration = randomBetween(3000, 6000);
    this.gameStartAt = null;
    this.lobbyTimer = null;
    this.tickTimer = null;
  }

  get realPlayerCount() {
    let c = 0;
    for (const p of this.players.values()) if (!p.isBot) c++;
    return c;
  }

  get isFull() {
    return this.players.size >= CAPACITY;
  }

  get isJoinable() {
    return this.status === 'lobby' && !this.isFull;
  }

  addPlayer(id, name, isBot = false) {
    const number = String(nextNumber++).padStart(3, '0');
    const player = {
      id,
      name: (name || `Player ${number}`).slice(0, 16),
      number,
      isBot,
      x: randomBetween(-9, 9),
      z: randomBetween(-3, 0),
      alive: true,
      finished: false,
      finishTime: null,
      eliminatedReason: null,
      input: { forward: false, left: false, right: false },
      botSkill: isBot ? randomBetween(0.15, 0.97) : null,
      botNextDecisionAt: 0,
    };
    this.players.set(id, player);
    return player;
  }

  removePlayer(id) {
    this.players.delete(id);
  }

  startLobbyClock(onLobbyTick, onLobbyEnd) {
    this.lobbyTimer = setInterval(() => {
      const secondsLeft = Math.max(0, Math.ceil((this.lobbyEndsAt - Date.now()) / 1000));
      onLobbyTick(secondsLeft);
      if (secondsLeft <= 0 || this.isFull) {
        clearInterval(this.lobbyTimer);
        onLobbyEnd();
      }
    }, 1000);
  }

  fillWithBots() {
    const slotsLeft = CAPACITY - this.players.size;
    for (let i = 0; i < slotsLeft; i++) {
      const number = String(nextNumber).padStart(3, '0');
      this.addPlayer(`bot-${this.code}-${number}-${Math.random().toString(36).slice(2, 7)}`, randomBotName(number), true);
    }
  }

  publicPlayerList() {
    return Array.from(this.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      number: p.number,
      isBot: p.isBot,
    }));
  }

  beginGame() {
    this.status = 'playing';
    this.gameStartAt = Date.now();
    this.light = LIGHT.GREEN;
    this.lightChangedAt = Date.now();
    this.lightDuration = randomBetween(3000, 6000);
    this.tickTimer = setInterval(() => this.tick(), TICK_MS);
  }

  setInput(id, input) {
    const p = this.players.get(id);
    if (!p || p.isBot) return;
    p.input.forward = !!input.forward;
    p.input.left = !!input.left;
    p.input.right = !!input.right;
  }

  updateLightState(now) {
    const elapsed = now - this.lightChangedAt;
    if (elapsed < this.lightDuration) return null;

    let next;
    let nextDuration;
    switch (this.light) {
      case LIGHT.GREEN:
        next = LIGHT.TURNING_RED;
        nextDuration = 700;
        break;
      case LIGHT.TURNING_RED:
        next = LIGHT.RED;
        nextDuration = randomBetween(2000, 5200);
        break;
      case LIGHT.RED:
        next = LIGHT.TURNING_GREEN;
        nextDuration = 500;
        break;
      case LIGHT.TURNING_GREEN:
      default:
        next = LIGHT.GREEN;
        nextDuration = randomBetween(2500, 6000);
        break;
    }
    this.light = next;
    this.lightChangedAt = now;
    this.lightDuration = nextDuration;
    return next;
  }

  driveBot(p, now) {
    if (now >= p.botNextDecisionAt) {
      p.botNextDecisionAt = now + randomBetween(250, 900);
      const cautious = this.light === LIGHT.RED || this.light === LIGHT.TURNING_RED;
      if (cautious) {
        // chance a bot fails to react in time, scaled by (1 - skill)
        const failChance = this.light === LIGHT.RED ? (1 - p.botSkill) * 0.18 : (1 - p.botSkill) * 0.05;
        p.input.forward = Math.random() < failChance;
        p.input.left = false;
        p.input.right = false;
      } else {
        p.input.forward = Math.random() < 0.85 + p.botSkill * 0.1;
        p.input.left = Math.random() < 0.15;
        p.input.right = !p.input.left && Math.random() < 0.15;
      }
    }
  }

  tick() {
    const now = Date.now();
    const dt = TICK_MS / 1000;
    const prevLight = this.light;
    const changedTo = this.updateLightState(now);
    if (changedTo) {
      this.io.to(this.code).emit('light_change', { light: changedTo, duration: this.lightDuration });
    }

    const isRedEnforced = this.light === LIGHT.RED && now - this.lightChangedAt > RED_GRACE_MS;

    for (const p of this.players.values()) {
      if (!p.alive || p.finished) continue;

      if (p.isBot) this.driveBot(p, now);

      const moving = p.input.forward || p.input.left || p.input.right;

      if (isRedEnforced && moving) {
        p.alive = false;
        p.eliminatedReason = 'movement';
        this.io.to(this.code).emit('player_eliminated', { id: p.id, reason: 'movement' });
        continue;
      }

      if (moving && !isRedEnforced) {
        if (p.input.forward) p.z += MOVE_SPEED * dt;
        if (p.input.left) p.x -= STRAFE_SPEED * dt;
        if (p.input.right) p.x += STRAFE_SPEED * dt;
        p.x = Math.max(-11, Math.min(11, p.x));
      }

      if (p.z >= FINISH_Z) {
        p.z = FINISH_Z;
        p.finished = true;
        p.finishTime = now - this.gameStartAt;
        this.io.to(this.code).emit('player_finished', { id: p.id, time: p.finishTime });
      }
    }

    const elapsedMatch = now - this.gameStartAt;
    const timeLeftMs = Math.max(0, MATCH_DURATION_MS - elapsedMatch);

    if (timeLeftMs <= 0) {
      for (const p of this.players.values()) {
        if (p.alive && !p.finished) {
          p.alive = false;
          p.eliminatedReason = 'timeout';
          this.io.to(this.code).emit('player_eliminated', { id: p.id, reason: 'timeout' });
        }
      }
    }

    const stillPlaying = Array.from(this.players.values()).some((p) => p.alive && !p.finished);

    this.io.to(this.code).emit('game_state', {
      light: this.light,
      timeLeftMs,
      players: Array.from(this.players.values()).map((p) => ({
        id: p.id,
        x: p.x,
        z: p.z,
        alive: p.alive,
        finished: p.finished,
      })),
    });

    if (!stillPlaying || timeLeftMs <= 0) {
      this.endGame();
    }
  }

  endGame() {
    if (this.status === 'ended') return;
    this.status = 'ended';
    clearInterval(this.tickTimer);
    const winners = Array.from(this.players.values())
      .filter((p) => p.finished)
      .sort((a, b) => a.finishTime - b.finishTime)
      .map((p) => ({ id: p.id, name: p.name, number: p.number, isBot: p.isBot, time: p.finishTime }));
    this.io.to(this.code).emit('game_over', { winners });
  }

  destroy() {
    if (this.lobbyTimer) clearInterval(this.lobbyTimer);
    if (this.tickTimer) clearInterval(this.tickTimer);
  }
}

module.exports = { Room, CAPACITY, LOBBY_SECONDS, LIGHT, FINISH_Z, MAP_LENGTH };
