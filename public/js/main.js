import { socket, createRoom, joinRoom, quickPlay } from './network.js';
import { createGame } from './game.js';
import { unlockAudio, playCountdownBeep } from './audio.js';

const screens = {
  menu: document.getElementById('screen-menu'),
  lobby: document.getElementById('screen-lobby'),
  countdown: document.getElementById('screen-countdown'),
  game: document.getElementById('screen-game'),
  results: document.getElementById('screen-results'),
};

function showScreen(name) {
  for (const key of Object.keys(screens)) {
    screens[key].classList.toggle('active', key === name);
  }
}

let myId = null;
let game = null;
let pendingPlayers = [];

function getName() {
  const v = document.getElementById('input-name').value.trim();
  return v || `Player${Math.floor(Math.random() * 9000 + 100)}`;
}

document.getElementById('btn-quick-play').addEventListener('click', () => {
  unlockAudio();
  quickPlay(getName());
});

document.getElementById('btn-create-room').addEventListener('click', () => {
  unlockAudio();
  createRoom(getName());
});

document.getElementById('btn-join-room').addEventListener('click', () => {
  unlockAudio();
  const code = document.getElementById('input-join-code').value.trim();
  if (!code) {
    document.getElementById('menu-error').textContent = 'Enter a room code.';
    return;
  }
  joinRoom(code, getName());
});

document.getElementById('btn-copy-code').addEventListener('click', () => {
  const code = document.getElementById('lobby-code').textContent;
  navigator.clipboard?.writeText(code).catch(() => {});
});

document.getElementById('btn-play-again').addEventListener('click', () => {
  window.location.reload();
});

function renderLobby(data) {
  document.getElementById('lobby-code').textContent = data.code;
  document.getElementById('lobby-count').textContent = data.players.length;
  document.getElementById('lobby-capacity').textContent = data.capacity;
  document.getElementById('lobby-timer').textContent = data.secondsLeft;
  const list = document.getElementById('lobby-player-list');
  list.innerHTML = '';
  for (const p of data.players) {
    const li = document.createElement('li');
    const tag = p.isBot ? '<span class="tag-bot">BOT</span>' : (p.id === myId ? '<span class="tag-you">YOU</span>' : '');
    li.innerHTML = `<span>#${p.number} ${p.name}</span>${tag}`;
    list.appendChild(li);
  }
}

socket.on('room_joined', (data) => {
  myId = data.you.id;
  document.getElementById('menu-error').textContent = '';
  showScreen('lobby');
  renderLobby(data);
  const url = new URL(window.location.href);
  url.searchParams.set('room', data.code);
  window.history.replaceState({}, '', url);
});

socket.on('join_error', (data) => {
  document.getElementById('menu-error').textContent = data.message;
});

socket.on('lobby_update', (data) => {
  if (screens.lobby.classList.contains('active')) renderLobby(data);
});

socket.on('game_starting', (data) => {
  pendingPlayers = data.players;
  showScreen('countdown');
  let count = Math.ceil(data.countdownMs / 1000);
  const el = document.getElementById('countdown-number');
  el.textContent = count;
  playCountdownBeep(false);
  const iv = setInterval(() => {
    count -= 1;
    if (count <= 0) {
      clearInterval(iv);
      return;
    }
    el.textContent = count;
    playCountdownBeep(count === 1);
  }, 1000);
});

socket.on('game_started', (data) => {
  showScreen('game');
  document.getElementById('eliminated-overlay').classList.add('hidden');
  document.getElementById('finished-overlay').classList.add('hidden');
  game = createGame(document.getElementById('canvas-container'));
  game.setPlayers(data.players || pendingPlayers, myId);
  game.start();
});

socket.on('light_change', (data) => {
  game?.onLightChange(data.light);
});

socket.on('game_state', (data) => {
  game?.updateState(data);
});

socket.on('player_eliminated', (data) => {
  game?.eliminate(data.id, data.reason);
});

socket.on('player_finished', (data) => {
  game?.finish(data.id);
});

socket.on('game_over', (data) => {
  const list = document.getElementById('results-list');
  list.innerHTML = '';
  if (data.winners.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'No survivors made it to the finish line.';
    list.appendChild(li);
  } else {
    data.winners.forEach((w, i) => {
      const li = document.createElement('li');
      const seconds = (w.time / 1000).toFixed(1);
      li.innerHTML = `<span class="rank">#${i + 1}</span><span>${w.name} ${w.isBot ? '(bot)' : ''} — ${seconds}s</span>`;
      list.appendChild(li);
    });
  }
  showScreen('results');
  game?.destroy();
  game = null;
});

// auto-join via ?room=CODE
const params = new URLSearchParams(window.location.search);
const roomFromUrl = params.get('room');
if (roomFromUrl) {
  document.getElementById('input-join-code').value = roomFromUrl.toUpperCase();
}
