import * as THREE from 'three';
import { buildScene, buildMap } from './scene.js';
import { createPlayerModel, createDoll, animateWalk, animateElimination, setDollFacing } from './characters.js';
import { playGreenLightChime, playRedLightAlarm, playGunshot, playScream, playWinFanfare } from './audio.js';
import { sendInput } from './network.js';

const FINISH_Z = 120;

export function createGame(container) {
  const { scene, camera, renderer } = buildScene(container);
  buildMap(scene, FINISH_Z);

  const doll = createDoll();
  doll.position.set(0, 0, FINISH_Z + 6);
  scene.add(doll);

  const models = new Map(); // id -> THREE.Group
  const targets = new Map(); // id -> {x,z}
  let localId = null;
  let light = 'green';
  let lastScreamAt = 0;
  let running = false;
  const clock = new THREE.Clock();

  const input = { forward: false, left: false, right: false };
  let lastSentInput = '';

  function keyHandler(down) {
    return (e) => {
      switch (e.code) {
        case 'KeyW': case 'ArrowUp': input.forward = down; break;
        case 'KeyA': case 'ArrowLeft': input.left = down; break;
        case 'KeyD': case 'ArrowRight': input.right = down; break;
        default: return;
      }
      const sig = `${input.forward}${input.left}${input.right}`;
      if (sig !== lastSentInput) {
        lastSentInput = sig;
        sendInput(input);
      }
    };
  }
  const onKeyDown = keyHandler(true);
  const onKeyUp = keyHandler(false);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // resend periodically as a safety net against dropped packets
  const heartbeat = setInterval(() => sendInput(input), 400);

  function setPlayers(playerList, myId) {
    localId = myId;
    for (const meta of playerList) {
      if (models.has(meta.id)) continue;
      const model = createPlayerModel({ number: meta.number, isBot: meta.isBot });
      scene.add(model);
      models.set(meta.id, model);
      targets.set(meta.id, { x: 0, z: 0, alive: true, finished: false });
    }
  }

  function updateState({ light: newLight, timeLeftMs, players }) {
    light = newLight;
    for (const p of players) {
      const t = targets.get(p.id);
      if (!t) continue;
      t.x = p.x; t.z = p.z; t.alive = p.alive; t.finished = p.finished;
    }
    updateHud(timeLeftMs, players);
  }

  function onLightChange(newLight) {
    light = newLight;
    if (newLight === 'red') playRedLightAlarm();
    if (newLight === 'green') playGreenLightChime();
    setDollFacing(doll, newLight === 'red' || newLight === 'turning_red', 1);
    const banner = document.getElementById('light-banner');
    if (banner) {
      banner.className = 'light-banner ' + (newLight === 'red' ? 'red' : newLight === 'green' ? 'green' : 'turning');
      banner.textContent = newLight === 'red' ? 'RED LIGHT' : newLight === 'green' ? 'GREEN LIGHT' : '...';
    }
  }

  function eliminate(id, reason) {
    const model = models.get(id);
    if (model) model.userData.isAlive = false;
    const now = performance.now();
    playGunshot();
    if (id === localId || now - lastScreamAt > 180) {
      playScream();
      lastScreamAt = now;
    }
    if (id === localId) {
      document.getElementById('eliminated-overlay').classList.remove('hidden');
    }
  }

  function finish(id) {
    if (id === localId) {
      document.getElementById('finished-overlay').classList.remove('hidden');
      playWinFanfare();
    }
  }

  function updateHud(timeLeftMs, players) {
    const aliveCount = players.filter((p) => p.alive && !p.finished).length;
    document.getElementById('hud-alive').textContent = aliveCount;
    const totalSec = Math.ceil(timeLeftMs / 1000);
    const mm = Math.floor(totalSec / 60);
    const ss = String(totalSec % 60).padStart(2, '0');
    document.getElementById('hud-time').textContent = `${mm}:${ss}`;
    const me = players.find((p) => p.id === localId);
    if (me) {
      document.getElementById('hud-distance').textContent = Math.max(0, Math.round(FINISH_Z - me.z));
    }
  }

  function animate() {
    if (!running) return;
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());

    for (const [id, model] of models) {
      const t = targets.get(id);
      if (!t) continue;
      model.position.x = THREE.MathUtils.lerp(model.position.x, t.x, 0.3);
      model.position.z = THREE.MathUtils.lerp(model.position.z, t.z, 0.3);

      if (!t.alive) {
        animateElimination(model, dt);
      } else {
        const moving = Math.abs(model.position.x - t.x) > 0.01 || Math.abs(model.position.z - t.z) > 0.01;
        animateWalk(model, dt, moving || (id === localId && (input.forward || input.left || input.right)));
      }
    }

    const localModel = models.get(localId);
    if (localModel) {
      const camTargetPos = new THREE.Vector3(localModel.position.x * 0.6, localModel.position.y + 4.2, localModel.position.z - 7);
      camera.position.lerp(camTargetPos, 0.08);
      camera.lookAt(localModel.position.x, localModel.position.y + 1.4, localModel.position.z + 6);
    }

    renderer.render(scene, camera);
  }

  function start() {
    running = true;
    clock.start();
    animate();
  }

  function destroy() {
    running = false;
    clearInterval(heartbeat);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    renderer.dispose();
    if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
  }

  return { setPlayers, updateState, onLightChange, eliminate, finish, start, destroy };
}
