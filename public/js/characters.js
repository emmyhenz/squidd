import * as THREE from 'three';

function numberTagTexture(number) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f1e9d8';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#111';
  ctx.font = 'bold 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(number, 64, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

// Low-poly procedural humanoid built from primitives - no external assets.
export function createPlayerModel({ number, isBot, isGuard = false }) {
  const group = new THREE.Group();

  const suitColor = isGuard ? 0xc4146b : (isBot ? 0x2f7d4f : 0x1fae6e);
  const skinColor = 0xe8b98c;

  const suitMat = new THREE.MeshStandardMaterial({ color: suitColor, roughness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.36), suitMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  group.add(torso);

  // Number tag on chest
  if (!isGuard) {
    const tagGeo = new THREE.PlaneGeometry(0.3, 0.3);
    const tagMat = new THREE.MeshStandardMaterial({ map: numberTagTexture(number), roughness: 1 });
    const tag = new THREE.Mesh(tagGeo, tagMat);
    tag.position.set(0, 1.22, 0.185);
    group.add(tag);
  }

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 16), skinMat);
  head.position.y = 1.78;
  head.castShadow = true;
  group.add(head);

  // Mask for guards
  if (isGuard) {
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.275, 16, 16, 0, Math.PI * 2, 0, Math.PI / 1.4), darkMat);
    mask.position.y = 1.78;
    group.add(mask);
  } else {
    const eyeGeo = new THREE.SphereGeometry(0.03, 6, 6);
    const eyeL = new THREE.Mesh(eyeGeo, darkMat);
    eyeL.position.set(-0.09, 1.8, 0.24);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.09;
    group.add(eyeL, eyeR);
  }

  // Hips pivot for legs
  const hips = new THREE.Group();
  hips.position.y = 0.86;
  group.add(hips);

  function makeLimb(width, length, material, originY) {
    const pivot = new THREE.Group();
    pivot.position.y = originY;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(width, width * 0.85, length, 8), material);
    mesh.position.y = -length / 2;
    mesh.castShadow = true;
    pivot.add(mesh);
    return pivot;
  }

  const legL = makeLimb(0.11, 0.78, suitMat, 0);
  legL.position.x = -0.16;
  const legR = makeLimb(0.11, 0.78, suitMat, 0);
  legR.position.x = 0.16;
  hips.add(legL, legR);

  const shoulders = new THREE.Group();
  shoulders.position.y = 1.5;
  group.add(shoulders);

  const armL = makeLimb(0.09, 0.62, isGuard ? suitMat : skinMat, 0);
  armL.position.x = -0.38;
  const armR = makeLimb(0.09, 0.62, isGuard ? suitMat : skinMat, 0);
  armR.position.x = 0.38;
  shoulders.add(armL, armR);

  group.userData.parts = { legL, legR, armL, armR, head, torso };
  group.userData.walkPhase = Math.random() * Math.PI * 2;
  group.userData.isBot = isBot;
  group.userData.isAlive = true;
  group.userData.fallProgress = 0;

  return group;
}

export function animateWalk(model, dt, moving) {
  const { legL, legR, armL, armR } = model.userData.parts;
  if (moving) {
    model.userData.walkPhase += dt * 9;
  }
  const swing = moving ? Math.sin(model.userData.walkPhase) * 0.55 : Math.sin(model.userData.walkPhase) * 0.04;
  legL.rotation.x = swing;
  legR.rotation.x = -swing;
  armL.rotation.x = -swing * 0.8;
  armR.rotation.x = swing * 0.8;
}

export function animateElimination(model, dt) {
  if (model.userData.fallProgress >= 1) return;
  model.userData.fallProgress = Math.min(1, model.userData.fallProgress + dt * 2.2);
  const t = model.userData.fallProgress;
  model.rotation.x = -Math.PI / 2 * t;
  model.position.y = -0.0 * t;
}

// The Squid Game sentinel doll - giant head, pigtail braids, simple dress.
export function createDoll() {
  const group = new THREE.Group();

  const dressMat = new THREE.MeshStandardMaterial({ color: 0xd6362f, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1d2a8, roughness: 0.85 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.9, 0.5, 16), new THREE.MeshStandardMaterial({ color: 0x8a8a8a }));
  base.position.y = 0.25;
  group.add(base);

  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 2.2, 12), dressMat);
  legs.position.y = 1.6;
  group.add(legs);

  const dress = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.6, 16), dressMat);
  dress.position.y = 3.0;
  group.add(dress);

  const head = new THREE.Mesh(new THREE.SphereGeometry(1.05, 24, 24), skinMat);
  head.position.y = 4.9;
  head.castShadow = true;
  group.add(head);

  const eyeGeo = new THREE.SphereGeometry(0.1, 8, 8);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.35, 4.95, 0.92);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.35;
  group.add(eyeL, eyeR);

  for (const side of [-1, 1]) {
    const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 1.4, 8), hairMat);
    braid.position.set(side * 1.05, 4.6, -0.2);
    braid.rotation.z = side * 0.35;
    group.add(braid);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), hairMat);
    tip.position.set(side * 1.4, 3.95, -0.2);
    group.add(tip);
  }

  group.userData.facingPlayers = false;
  return group;
}

export function setDollFacing(doll, facingPlayers, t) {
  const targetY = facingPlayers ? Math.PI : 0;
  doll.rotation.y = THREE.MathUtils.lerp(doll.rotation.y, targetY, t);
}
