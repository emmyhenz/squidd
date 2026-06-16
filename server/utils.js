const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no ambiguous 0/O/1/I

function randomRoomCode(length = 6) {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

const BOT_NAMES = [
  'Player', 'Guest', 'Bot', 'Drifter', 'Stranger', 'Runner', 'Shadow', 'Ghost',
  'Rookie', 'Wanderer', 'Outlier', 'Hopeful', 'Gambler', 'Loner', 'Nomad'
];

function randomBotName(number) {
  const n = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
  return `${n}-${number}`;
}

module.exports = { randomRoomCode, randomBetween, randomBotName };
