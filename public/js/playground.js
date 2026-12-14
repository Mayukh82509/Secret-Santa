import * as THREE from './three.module.js';

window.initPlayground = function (container, onComplete, onProgress) {
  const TOTAL = 9;
  let completed = 0;
  let disposed = false;
  let matchFound = false;
  const winningClick = 1 + Math.floor(Math.random() * 4);

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.6;
  renderer.domElement.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;display:block;';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070b18);
  scene.fog = new THREE.FogExp2(0x070b18, 0.028);

  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);

  let playerX = 0, playerZ = 8, playerYaw = Math.PI;
  let targetX = playerX, targetZ = playerZ, targetYaw = playerYaw;
  const CAM_DIST = 4.0, CAM_H = 3.5, PLAYER_H = 0, MOVE_SPD = 0.07, TURN_SPD = 0.035;

  // ===== Player Character =====
  const player = new THREE.Group();

  // Body
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xC44040, emissive: 0xC44040, emissiveIntensity: 0.1, roughness: 0.6 });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.6, 8), bodyMat);
  torso.position.y = 1.05; torso.castShadow = true; player.add(torso);

  // Coat bottom flare
  const coatBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.4, 8), bodyMat);
  coatBottom.position.y = 0.55; coatBottom.castShadow = true; player.add(coatBottom);

  // Head
  const headMat = new THREE.MeshStandardMaterial({ color: 0xF5CBA7, roughness: 0.8 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), headMat);
  head.position.y = 1.55; head.castShadow = true; player.add(head);

  // Santa hat
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xC44040, emissive: 0x661010, emissiveIntensity: 0.2 });
  const hatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }));
  hatBase.position.y = 1.68; player.add(hatBase);
  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.35, 10), hatMat);
  hatCone.position.y = 1.88; hatCone.rotation.z = 0.2; player.add(hatCone);
  const hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }));
  hatPom.position.set(0.08, 2.03, 0); player.add(hatPom);

  // Arms
  const armMat = new THREE.MeshStandardMaterial({ color: 0xC44040, emissive: 0x661010, emissiveIntensity: 0.1 });
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.45, 6), armMat);
  leftArm.position.set(-0.3, 1.0, 0); leftArm.rotation.z = 0.3; leftArm.castShadow = true; player.add(leftArm);
  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.45, 6), armMat);
  rightArm.position.set(0.3, 1.0, 0); rightArm.rotation.z = -0.3; rightArm.castShadow = true; player.add(rightArm);

  // Legs
  const legMat = new THREE.MeshStandardMaterial({ color: 0x1a3366, roughness: 0.7 });
  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.4, 6), legMat);
  leftLeg.position.set(-0.1, 0.2, 0); leftLeg.castShadow = true; player.add(leftLeg);
  const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.4, 6), legMat);
  rightLeg.position.set(0.1, 0.2, 0); rightLeg.castShadow = true; player.add(rightLeg);

  // Boots
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 });
  const leftBoot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.16), bootMat);
  leftBoot.position.set(-0.1, 0.02, 0.02); player.add(leftBoot);
  const rightBoot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.16), bootMat);
  rightBoot.position.set(0.1, 0.02, 0.02); player.add(rightBoot);

  player.position.set(playerX, 0, playerZ);
  player.rotation.y = playerYaw + Math.PI;
  scene.add(player);

  let walkCycle = 0;
  let isMoving = false;

  function resize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  function updateCamera() {
    playerX += (targetX - playerX) * 0.1;
    playerZ += (targetZ - playerZ) * 0.1;
    playerYaw += (targetYaw - playerYaw) * 0.1;

    player.position.set(playerX, 0, playerZ);
    player.rotation.y = playerYaw + Math.PI;

    const camX = playerX - Math.sin(playerYaw) * CAM_DIST;
    const camZ = playerZ - Math.cos(playerYaw) * CAM_DIST;
    camera.position.set(camX, CAM_H, camZ);
    camera.lookAt(playerX, 1.2, playerZ);
  }
  updateCamera();

  // ===== Lights =====
  scene.add(new THREE.AmbientLight(0x334466, 1.2));
  const moon = new THREE.DirectionalLight(0x6688cc, 1.0);
  moon.position.set(8, 14, 4);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  const sc = moon.shadow.camera;
  sc.left = sc.bottom = -12; sc.right = sc.top = 12; sc.near = 1; sc.far = 30;
  scene.add(moon);

  const warm = new THREE.PointLight(0xffcc66, 0.8, 25);
  warm.position.set(0, 5, 0);
  scene.add(warm);

  // Lamp posts
  function addLamp(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 2.4, 6), new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.3 }));
    pole.position.y = 1.2; pole.castShadow = true; g.add(pole);
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.7 }));
    hood.position.y = 2.5; g.add(hood);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffdd88 }));
    bulb.position.y = 2.35; g.add(bulb);
    const light = new THREE.PointLight(0xffcc66, 2.0, 10);
    light.position.y = 2.35; g.add(light);
    scene.add(g);
  }
  addLamp(-4, 4); addLamp(4, 4); addLamp(-4, -4); addLamp(4, -4);

  // ===== Ground =====
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(16, 64),
    new THREE.MeshStandardMaterial({ color: 0xe0e0f0, roughness: 0.95, emissive: 0x1a1a2a, emissiveIntensity: 0.2 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // ===== Central Christmas Tree =====
  const treeG = new THREE.Group();
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x5c3a1e });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.2, 8), trunkM);
  trunk.position.y = 0.6; trunk.castShadow = true; treeG.add(trunk);
  const treeM = new THREE.MeshStandardMaterial({ color: 0x2D6B4A, emissive: 0x0a1f14, emissiveIntensity: 0.4 });
  [[2.0, 2.8, 2.5], [1.4, 2.2, 4.0], [0.85, 1.6, 5.2]].forEach(([r, h, y]) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10), treeM);
    c.position.y = y; c.castShadow = true; treeG.add(c);
  });
  const treeStar = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28),
    new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0xffd700, emissiveIntensity: 1.0 })
  );
  treeStar.position.y = 6.2; treeStar.rotation.y = Math.PI / 4; treeG.add(treeStar);
  const ornColors = [0xC44040, 0xC9A84C, 0x4477cc, 0xffffff];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + (i % 2) * 0.3;
    const layer = i < 5 ? 0 : i < 10 ? 1 : 2;
    const r = [1.7, 1.15, 0.6][layer];
    const y = [2.8, 4.2, 5.4][layer] + (Math.random() - 0.5) * 0.4;
    const orn = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 8),
      new THREE.MeshStandardMaterial({ color: ornColors[i % 4], emissive: ornColors[i % 4], emissiveIntensity: 0.4, roughness: 0.2, metalness: 0.5 })
    );
    orn.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    treeG.add(orn);
  }
  scene.add(treeG);

  // ===== Background Trees =====
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.25;
    const d = 10 + Math.random() * 4;
    const g = new THREE.Group();
    const h = 2.5 + Math.random() * 2.5;
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.5, 6), trunkM));
    g.children[0].position.y = 0.25;
    g.add(new THREE.Mesh(new THREE.ConeGeometry(0.5 + Math.random() * 0.4, h, 7), new THREE.MeshStandardMaterial({ color: 0x1a4030, emissive: 0x081810, emissiveIntensity: 0.3 })));
    g.children[1].position.y = 0.5 + h / 2;
    g.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    scene.add(g);
  }

  // ===== Stars =====
  const starGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(250 * 3);
  for (let i = 0; i < 250; i++) {
    const a = Math.random() * Math.PI * 2, el = 0.3 + Math.random() * 0.5, d = 30 + Math.random() * 20;
    sp[i * 3] = Math.cos(a) * Math.cos(el) * d;
    sp[i * 3 + 1] = Math.sin(el) * d;
    sp[i * 3 + 2] = Math.sin(a) * Math.cos(el) * d;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, sizeAttenuation: true })));

  // ===== Snow =====
  const SNOW_N = 500;
  const snowGeo = new THREE.BufferGeometry();
  const snowP = new Float32Array(SNOW_N * 3);
  const snowV = [];
  for (let i = 0; i < SNOW_N; i++) {
    snowP[i * 3] = (Math.random() - 0.5) * 28;
    snowP[i * 3 + 1] = Math.random() * 14;
    snowP[i * 3 + 2] = (Math.random() - 0.5) * 28;
    snowV.push(-0.007 - Math.random() * 0.013);
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowP, 3));
  scene.add(new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.06, transparent: true, opacity: 0.7, sizeAttenuation: true })));

  // ===== Interactables =====
  const interactables = [];
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const bursts = [];

  function showFloatingMessage(text, isMatch) {
    const msg = document.createElement('div');
    msg.textContent = text;
    msg.style.cssText = `
      position:absolute; top:50%; left:50%; transform:translate(-50%,-50%) scale(0.5);
      font-family:Georgia,serif; font-size:${isMatch ? '2rem' : '1.4rem'}; font-weight:700;
      color:${isMatch ? '#ffd700' : '#ff6b6b'}; text-align:center;
      text-shadow:0 2px 20px ${isMatch ? 'rgba(255,215,0,0.6)' : 'rgba(255,80,80,0.4)'};
      pointer-events:none; z-index:20;
      opacity:0; transition: all 0.5s cubic-bezier(0.34,1.56,0.64,1);
      white-space:nowrap;
    `;
    container.appendChild(msg);
    requestAnimationFrame(() => {
      msg.style.opacity = '1';
      msg.style.transform = 'translate(-50%,-50%) scale(1)';
    });
    setTimeout(() => {
      msg.style.opacity = '0';
      msg.style.transform = 'translate(-50%,-80%) scale(0.8)';
      setTimeout(() => msg.remove(), 500);
    }, isMatch ? 1500 : 1200);
  }

  function markDone(obj) {
    if (obj.done || matchFound) return;
    obj.done = true;
    completed++;
    onProgress(completed, TOTAL);
    if (obj.indicator) { obj.group.remove(obj.indicator); obj.indicator.geometry.dispose(); obj.indicator.material.dispose(); obj.indicator = null; }

    if (completed >= winningClick) {
      matchFound = true;
      showFloatingMessage('Match Found!', true);
      setTimeout(onComplete, 2000);
    } else {
      const missMsgs = ['Not here, keep looking!', 'Try another one!', 'Nope! Keep exploring!', 'Almost... try again!'];
      showFloatingMessage(missMsgs[Math.floor(Math.random() * missMsgs.length)], false);
    }
  }

  function makeRing(parent, r) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(r, r + 0.04, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
    );
    m.rotation.x = -Math.PI / 2; m.position.y = 0.03;
    parent.add(m);
    return m;
  }

  function burst(x, y, z, color) {
    const N = 24;
    const geo = new THREE.BufferGeometry();
    const p = new Float32Array(N * 3);
    const v = [];
    for (let i = 0; i < N; i++) {
      p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
      const a1 = Math.random() * Math.PI * 2, a2 = Math.random() * Math.PI - Math.PI / 2;
      const spd = 0.06 + Math.random() * 0.1;
      v.push({ vx: Math.cos(a1) * Math.cos(a2) * spd, vy: Math.sin(a2) * spd + 0.04, vz: Math.sin(a1) * Math.cos(a2) * spd });
    }
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.12, transparent: true, opacity: 1 }));
    scene.add(pts);
    bursts.push({ pts, geo, v, life: 1 });
  }

  // ---- Gift Box ----
  function addBox(x, z, color, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY || 0;
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, emissive: color, emissiveIntensity: 0.15 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.9), mat);
    body.position.y = 0.4; body.castShadow = true; g.add(body);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.82, -0.45);
    g.add(lidPivot);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.1, 0.96), mat.clone());
    lid.position.set(0, 0, 0.45); lid.castShadow = true; lidPivot.add(lid);

    const ribM = new THREE.MeshStandardMaterial({ color: 0xC9A84C, roughness: 0.3, metalness: 0.5 });
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 0.92), ribM);
    r1.position.y = 0.41; g.add(r1);
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.82, 0.08), ribM);
    r2.position.y = 0.41; g.add(r2);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 8, 12), ribM);
    bow.position.y = 0.9; bow.rotation.x = Math.PI / 2; g.add(bow);

    const light = new THREE.PointLight(0xffd700, 0, 6);
    light.position.y = 0.5; g.add(light);

    const ind = makeRing(g, 0.7);
    scene.add(g);

    const obj = { type: 'box', group: g, meshes: [body, lid, r1, r2, bow], lidPivot, light, indicator: ind, done: false, anim: -1 };
    obj.activate = () => { markDone(obj); obj.anim = 0; light.intensity = 4; burst(g.position.x, 1.2, g.position.z, 0xffd700); };
    interactables.push(obj);
  }

  // ---- Candle ----
  function addCandle(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const bM = new THREE.MeshStandardMaterial({ color: 0x8B6914, roughness: 0.4, metalness: 0.6 });
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 0.08, 16), bM));
    g.children[0].position.y = 0.04;

    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.6, 10), new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.5, metalness: 0.4, emissive: 0x222222, emissiveIntensity: 0.3 }));
    pedestal.position.y = 0.34; pedestal.castShadow = true; g.add(pedestal);

    const cM = new THREE.MeshStandardMaterial({ color: 0xFFF5E1, roughness: 0.8, emissive: 0xFFF5E1, emissiveIntensity: 0.1 });
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.7, 10), cM);
    candle.position.y = 0.99; candle.castShadow = true; g.add(candle);

    const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.07, 4), new THREE.MeshStandardMaterial({ color: 0x222 }));
    wick.position.y = 1.37; g.add(wick);

    const fMat = new THREE.MeshBasicMaterial({ color: 0xff7700, transparent: true, opacity: 0 });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 8), fMat);
    flame.position.y = 1.52; g.add(flame);
    const iFMat = new THREE.MeshBasicMaterial({ color: 0xffee44, transparent: true, opacity: 0 });
    const iFlame = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.14, 8), iFMat);
    iFlame.position.y = 1.49; g.add(iFlame);

    const light = new THREE.PointLight(0xff8844, 0, 5);
    light.position.y = 1.55; g.add(light);

    const ind = makeRing(g, 0.4);
    scene.add(g);

    const obj = { type: 'candle', group: g, meshes: [g.children[0], pedestal, candle, wick, flame, iFlame], flame, iFlame, fMat, iFMat, light, indicator: ind, done: false, anim: -1 };
    obj.activate = () => { markDone(obj); obj.anim = 0; fMat.opacity = 1; iFMat.opacity = 1; light.intensity = 2.5; };
    interactables.push(obj);
  }

  // ---- Balloon ----
  function addBalloon(x, z, color) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const bMat = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.05, emissive: color, emissiveIntensity: 0.2 });
    const balloon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 12), bMat);
    balloon.scale.y = 1.3; balloon.position.y = 2.6; balloon.castShadow = true; g.add(balloon);

    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3 }));
    hl.position.set(-0.09, 2.78, 0.13); g.add(hl);

    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.08, 6), bMat.clone());
    knot.position.y = 2.14; knot.rotation.x = Math.PI; g.add(knot);

    const pts = [];
    for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector3(Math.sin(i * 0.3) * 0.03, 2.1 - i * 0.21, 0));
    const str = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x999999, transparent: true, opacity: 0.5 }));
    g.add(str);

    const ind = makeRing(g, 0.5);
    scene.add(g);

    const obj = {
      type: 'balloon', group: g, meshes: [balloon, hl, knot], balloon, hl, knot, str,
      indicator: ind, done: false, anim: -1, bobPh: Math.random() * Math.PI * 2, color
    };
    obj.activate = () => { markDone(obj); obj.anim = 0; burst(g.position.x, 2.6, g.position.z, color); };
    interactables.push(obj);
  }

  // Place objects around the scene
  addBox(-3, 2, 0xC44040, 0.3);
  addBox(0.5, 4, 0x2D6B4A, -0.2);
  addBox(3.5, 2.5, 0xC9A84C, 0.5);

  addCandle(4.5, -1);
  addCandle(3, -3.5);
  addCandle(0.5, -4.5);

  addBalloon(-4, -1, 0xC44040);
  addBalloon(-3, -3.5, 0x2D6B4A);
  addBalloon(-1, -5, 0x4477cc);

  // ===== Input =====
  const keys = { fwd: false, back: false, left: false, right: false };
  function bind(id, k) {
    const el = document.getElementById(id);
    if (!el) return;
    const on = () => { keys[k] = true; };
    const off = () => { keys[k] = false; };
    el.addEventListener('mousedown', on); el.addEventListener('mouseup', off); el.addEventListener('mouseleave', off);
    el.addEventListener('touchstart', e => { e.preventDefault(); on(); }, { passive: false });
    el.addEventListener('touchend', off); el.addEventListener('touchcancel', off);
  }
  bind('pg-fwd', 'fwd'); bind('pg-back', 'back'); bind('pg-left', 'left'); bind('pg-right', 'right');

  const keyMap = { ArrowUp: 'fwd', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right', w: 'fwd', s: 'back', a: 'left', d: 'right' };
  const kd = e => { if (keyMap[e.key]) keys[keyMap[e.key]] = true; };
  const ku = e => { if (keyMap[e.key]) keys[keyMap[e.key]] = false; };
  document.addEventListener('keydown', kd);
  document.addEventListener('keyup', ku);

  // Click / tap on 3D objects
  function onClick(e) {
    if (matchFound) return;
    const rect = renderer.domElement.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    pointer.x = ((cx - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((cy - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    for (const obj of interactables) {
      if (obj.done) continue;
      if (raycaster.intersectObjects(obj.meshes, true).length > 0) {
        obj.activate();
        break;
      }
    }
  }
  renderer.domElement.addEventListener('click', onClick);
  renderer.domElement.addEventListener('touchend', e => {
    if (e.changedTouches.length === 1) {
      const t = e.changedTouches[0];
      onClick({ clientX: t.clientX, clientY: t.clientY });
    }
  });

  // Hover hint
  const hintEl = document.getElementById('pg-hint');
  renderer.domElement.addEventListener('mousemove', e => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    let hit = false;
    for (const obj of interactables) {
      if (obj.done) continue;
      if (raycaster.intersectObjects(obj.meshes, true).length > 0) {
        hit = true;
        const labels = { box: 'Click to open the gift!', candle: 'Click to light the candle!', balloon: 'Click to pop the balloon!' };
        if (hintEl) hintEl.textContent = labels[obj.type];
        renderer.domElement.style.cursor = 'pointer';
        break;
      }
    }
    if (!hit) {
      if (hintEl) hintEl.textContent = matchFound ? '' : 'Walk around and click objects to find your match!';
      renderer.domElement.style.cursor = 'default';
    }
  });

  // ===== Animation Loop =====
  const clock = new THREE.Clock();

  function animate() {
    if (disposed) return;
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.getElapsedTime();

    // Movement (right button turns right from player's POV, left turns left)
    if (keys.left) targetYaw += TURN_SPD;
    if (keys.right) targetYaw -= TURN_SPD;
    isMoving = false;
    if (keys.fwd) {
      targetX += Math.sin(targetYaw) * MOVE_SPD;
      targetZ += Math.cos(targetYaw) * MOVE_SPD;
      isMoving = true;
    }
    if (keys.back) {
      targetX -= Math.sin(targetYaw) * MOVE_SPD * 0.7;
      targetZ -= Math.cos(targetYaw) * MOVE_SPD * 0.7;
      isMoving = true;
    }
    const dist = Math.sqrt(targetX * targetX + targetZ * targetZ);
    if (dist > 9) { targetX *= 9 / dist; targetZ *= 9 / dist; }

    // Walking animation
    if (isMoving) {
      walkCycle += dt * 8;
      const swing = Math.sin(walkCycle) * 0.4;
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.6;
      rightArm.rotation.x = swing * 0.6;
      leftBoot.position.z = 0.02 + Math.sin(walkCycle) * 0.04;
      rightBoot.position.z = 0.02 - Math.sin(walkCycle) * 0.04;
    } else {
      leftLeg.rotation.x *= 0.85;
      rightLeg.rotation.x *= 0.85;
      leftArm.rotation.x *= 0.85;
      rightArm.rotation.x *= 0.85;
    }

    updateCamera();

    // Snow
    const sa = snowGeo.attributes.position.array;
    for (let i = 0; i < SNOW_N; i++) {
      sa[i * 3 + 1] += snowV[i];
      sa[i * 3] += Math.sin(t * 0.5 + i) * 0.0008;
      if (sa[i * 3 + 1] < 0) { sa[i * 3 + 1] = 12 + Math.random() * 2; sa[i * 3] = (Math.random() - 0.5) * 28; sa[i * 3 + 2] = (Math.random() - 0.5) * 28; }
    }
    snowGeo.attributes.position.needsUpdate = true;

    // Tree star
    treeStar.rotation.y += 0.015;

    // Indicators pulse
    for (const obj of interactables) {
      if (!obj.done && obj.indicator) obj.indicator.material.opacity = 0.3 + Math.sin(t * 3) * 0.2;
    }

    // Object animations
    for (const obj of interactables) {
      if (obj.type === 'balloon' && !obj.done) {
        obj.bobPh += 0.018;
        const bob = Math.sin(obj.bobPh) * 0.18;
        obj.balloon.position.y = 2.6 + bob;
        obj.hl.position.y = 2.78 + bob;
        obj.knot.position.y = 2.14 + bob;
      }
      if (obj.type === 'box' && obj.anim >= 0 && obj.anim < 2) {
        obj.anim += dt * 1.8;
        const p = Math.min(obj.anim / 0.6, 1);
        obj.lidPivot.rotation.x = -p * 2.2;
        obj.light.intensity = Math.max(0, 4 * (1 - obj.anim / 2));
      }
      if (obj.type === 'candle' && obj.done) {
        const f = 1 + Math.sin(t * 9 + Math.random() * 0.5) * 0.15;
        obj.flame.scale.set(f, 1 + Math.sin(t * 7) * 0.12, f);
        obj.iFlame.scale.set(f * 0.7, 1 + Math.sin(t * 11) * 0.08, f * 0.7);
        obj.light.intensity = 2 + Math.sin(t * 8) * 0.6;
      }
      if (obj.type === 'balloon' && obj.anim >= 0 && obj.anim < 1.5) {
        obj.anim += dt * 5;
        if (obj.anim < 0.15) {
          const s = 1 + obj.anim * 2;
          obj.balloon.scale.set(s, 1.3 * s, s);
        } else {
          const s = Math.max(0, 1 - (obj.anim - 0.15) * 1.5);
          obj.balloon.scale.set(s, s, s);
          obj.hl.visible = false; obj.knot.visible = false; obj.str.visible = false;
        }
      }
    }

    // Particle bursts
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life -= dt * 1.2;
      if (b.life <= 0) { scene.remove(b.pts); b.geo.dispose(); b.pts.material.dispose(); bursts.splice(i, 1); continue; }
      b.pts.material.opacity = b.life;
      const pa = b.geo.attributes.position.array;
      for (let j = 0; j < b.v.length; j++) {
        pa[j * 3] += b.v[j].vx; pa[j * 3 + 1] += b.v[j].vy; pa[j * 3 + 2] += b.v[j].vz;
        b.v[j].vy -= 0.002;
      }
      b.geo.attributes.position.needsUpdate = true;
    }

    renderer.render(scene, camera);
  }
  animate();

  return function dispose() {
    disposed = true;
    window.removeEventListener('resize', resize);
    document.removeEventListener('keydown', kd);
    document.removeEventListener('keyup', ku);
    renderer.dispose();
  };
};
