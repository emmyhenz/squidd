import * as THREE from 'three';

export function buildScene(container) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x131326);
  scene.fog = new THREE.Fog(0x131326, 40, 160);

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 500);
  camera.position.set(0, 6, -10);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Lighting
  const hemi = new THREE.HemisphereLight(0xbcd2ff, 0x2a1830, 0.65);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff2da, 1.1);
  sun.position.set(30, 50, -20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -70;
  sun.shadow.camera.right = 70;
  sun.shadow.camera.top = 70;
  sun.shadow.camera.bottom = -70;
  scene.add(sun);

  const pink1 = new THREE.PointLight(0xff2d78, 0.6, 60);
  pink1.position.set(-14, 12, 60);
  scene.add(pink1);
  const pink2 = pink1.clone();
  pink2.position.set(14, 12, 60);
  scene.add(pink2);

  return { scene, camera, renderer };
}

export function buildMap(scene, finishZ) {
  const groupMap = new THREE.Group();

  // Ground corridor
  const groundMat = new THREE.MeshStandardMaterial({ color: 0xcdbd8f, roughness: 1 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(26, finishZ + 40), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, finishZ / 2);
  ground.receiveShadow = true;
  groupMap.add(ground);

  // Start line
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const startLine = new THREE.Mesh(new THREE.PlaneGeometry(24, 0.4), lineMat);
  startLine.rotation.x = -Math.PI / 2;
  startLine.position.set(0, 0.01, 0);
  groupMap.add(startLine);

  const finishMat = new THREE.MeshStandardMaterial({ color: 0x1fae6e });
  const finishLine = new THREE.Mesh(new THREE.PlaneGeometry(24, 0.6), finishMat);
  finishLine.rotation.x = -Math.PI / 2;
  finishLine.position.set(0, 0.01, finishZ);
  groupMap.add(finishLine);

  // Side walls
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x46426e, roughness: 0.8 });
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5, finishZ + 30), wallMat);
    wall.position.set(side * 13, 2.5, finishZ / 2);
    wall.castShadow = true;
    groupMap.add(wall);
  }

  // Guard towers near finish
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x222233 });
  for (const side of [-1, 1]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2, 9, 2), towerMat);
    tower.position.set(side * 11, 4.5, finishZ + 4);
    groupMap.add(tower);
  }

  // Distance markers every 20m
  const markerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 });
  for (let z = 20; z < finishZ; z += 20) {
    const marker = new THREE.Mesh(new THREE.PlaneGeometry(24, 0.08), markerMat);
    marker.rotation.x = -Math.PI / 2;
    marker.position.set(0, 0.01, z);
    groupMap.add(marker);
  }

  scene.add(groupMap);
  return groupMap;
}
