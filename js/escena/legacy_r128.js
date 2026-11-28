// Escena 3D actual (Three.js r128). Provisional: se reemplaza en las fases 2 a 6.
// Parte de simulacion3d/ (ver LEEME.md). Son scripts clásicos que comparten variables globales.

// =========================================================================
// 3. ARQUITECTURA DEL MODELO 3D (SECCIONES 4 A 10 DE LA GUÍA)
// =========================================================================

// 3.1 CONFIGURACIÓN Y COORDENADAS DE MUNDO (Sección 5.1)
const LAYOUT = {
  estanque:    [-13.0, 0.0, 0.0],
  bomba:       [ -8.5, 0.0, 0.0],
  valvula:     [ -5.0, 0.6, 0.0],
  invernadero: [  5.0, 0.0, 0.0],
  ldr:         [  0.6, 0.0, 4.8],
  gabinete:    [ -5.0, 0.0, 6.0]
};

const COLORS = {
  suelo: 0x22c55e,
  ldr:   0xeab308,
  dht:   0x3b82f6,
  trig:  0xf97316,
  echo:  0xa855f7,
  servo: 0xec4899,
  rele:  0x06b6d4,
  agua:  0x38bdf8
};

const TANK = { radio: 1.2, alto: 4.0, base: 0.3 };

// Datos técnicos de la Sección 13 (del PDF entregado)
const FICHAS_TECNICAS = {
  estanque: {
    pin: "GPIO 5 (TRIG) / GPIO 18 (ECHO + Divisor 1kΩ/2kΩ)",
    titulo: "① Estanque de Reserva (200 cm) + Ultrasonido HC-SR04",
    desc: "Mide el nivel de agua por tiempo de vuelo acústico (ToF) de arriba hacia abajo. El pin ECHO de 5 V pasa por un divisor resistivo 1 kΩ / 2 kΩ para entregar 3.33 V seguros al GPIO 18 del ESP32.",
    vcc: "5.0 V DC (VIN)",
    rango: "2–400 cm (±3 mm) • Alerta ≥150 cm, Corte ≥170 cm",
    interfaz: "Pulso digital TRIG 10 µs / ECHO ToF"
  },
  bomba: {
    pin: "GPIO 2 (vía Módulo Relé 5V NO/COM)",
    titulo: "② Bomba Centrífuga de Riego",
    desc: "Impulsa el agua desde la base del estanque hacia la línea principal (y = 0.6) y el colector del invernadero. Su alimentación de potencia es conmutada por los contactos NO/COM del relé.",
    vcc: "Potencia vía Relé (5V/12V)",
    rango: "Caudal regulado por válvula • Enclavamiento <15% tanque",
    interfaz: "Conmutación por Relé Optoacoplado"
  },
  valvula: {
    pin: "GPIO 13 (PWM 50 Hz)",
    titulo: "③ Válvula de Bola + Micro Servomotor SG90",
    desc: "El servomotor SG90 mueve mecánicamente la palanca de la válvula de bola en tres posiciones según el algoritmo: 0° cerrada, 60° riego medio (<40% suelo) y 90° riego máximo (<20% suelo o >75% radiación).",
    vcc: "4.8–6.0 V DC (VIN)",
    rango: "0° a 180° (Pulso 500–2400 µs a 50 Hz)",
    interfaz: "PWM 16-bit (duty_u16 en MicroPython)"
  },
  invernadero: {
    pin: "Red Hidráulica de Goteo (12 Plantas)",
    titulo: "④ Invernadero Tipo Túnel y Cultivo de Tomate",
    desc: "Dos camas de cultivo elevadas con cintas de riego por goteo y 12 plantas con respuesta fisiológica en tiempo real (marchitez <20%, estrés leve 20–40%, vigor óptimo 40–75%, exceso >85%).",
    vcc: "Hidráulica pasiva",
    rango: "Histéresis de humedad: Inicio <40% • Corte ≥70%",
    interfaz: "2 cintas de goteo + 12 goteros"
  },
  suelo: {
    pin: "GPIO 34 (ADC1_CH6)",
    titulo: "⑤ Sonda Capacitiva de Humedad de Suelo (Potenciómetro en Wokwi)",
    desc: "Mide el contenido volumétrico de agua en la zona radicular. Conectada al bloque ADC1 (GPIO 34) para evitar interferencias con el transceptor Wi-Fi del ESP32.",
    vcc: "3.3 V DC",
    rango: "0–3.3 V (ADC 12 bits: 0–4095 → 0–100%)",
    interfaz: "Analógica (ADC.ATTN_11DB)"
  },
  clima: {
    pin: "GPIO 4 (DHT22) / GPIO 35 (LDR ADC1_CH7)",
    titulo: "⑥ Estación Climática: DHT22 (Dosel) + LDR GL5528 (Exterior)",
    desc: "El DHT22 mide temperatura y humedad relativa del aire dentro del invernadero para calcular el Déficit de Presión de Vapor (VPD). El módulo LDR mide radiación solar para detectar estrés evaporativo (>75%).",
    vcc: "3.3 V DC",
    rango: "DHT22: -40 a 80°C (±0.5°C), 0–100% HR • LDR: 0–10,000 lux",
    interfaz: "1-Wire Digital (GPIO 4) + ADC1 (GPIO 35)"
  },
  ldr: {
    pin: "GPIO 35 (ADC1_CH7)",
    titulo: "⑥ Fotorresistor LDR GL5528 (Radiación Solar)",
    desc: "Instalado en un mástil exterior de 2 m libre de sombras. Si la radiación supera el 75% durante un ciclo de riego, el ESP32 abre la válvula al 100% (90°) para compensar la evapotranspiración.",
    vcc: "3.3 V DC",
    rango: "0–3.3 V → 0–100% (~0–10,000 lux PAR)",
    interfaz: "Analógica ADC1_CH7 (12 bits)"
  },
  gabinete: {
    pin: "ESP32 DevKit V1 + Relé GPIO 2 + LEDs GPIO 19/21",
    titulo: "⑦ Gabinete de Control (Escala Ampliada ×8)",
    desc: "Aloja el microcontrolador ESP32 ejecutando main.py, la protoboard con el divisor resistivo 1kΩ/2kΩ y resistencias de 220Ω, el módulo relé optoacoplado y los pilotos LED verde (bomba) y rojo (alerta tanque).",
    vcc: "5 V USB / 3.3 V Lógica CMOS",
    rango: "Dual-Core 240 MHz • Wi-Fi 802.11 b/g/n REST API :80",
    interfaz: "MicroPython (ADC, PWM, 1-Wire, HTTP Socket)"
  }
};

// Inicialización de Escena, Cámara, Renderer WebGL Optimizado y Controles
const container = document.getElementById("canvas-container");
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bd4f5);
scene.fog = new THREE.FogExp2(0xcbe8fa, 0.008);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 260);
camera.position.set(-2, 16, 26);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(1.0);
// En Modo Fluido por defecto desactivamos el shadow map para eliminar muestreo PCF por píxel
renderer.shadowMap.enabled = false;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
container.appendChild(renderer.domElement);

// Activar modo fluido por defecto para evitar sobrecarga de compositor CSS
document.body.classList.add("perf-fluid");
let calidadUltra = false;

const labelsContainerEl = document.getElementById("labels-layer");

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI / 2 - 0.02;
controls.minDistance = 2.5;
controls.maxDistance = 55;
controls.target.set(-2, 1.5, 1);

// 3.2 HELPERS
// Fábrica ligera de materiales 3D (Blinn-Phong / Lambert en lugar de PBR GGX pesado)
function crearMat3D(opts = {}) {
  const metal = opts.metalness || 0;
  const rough = opts.roughness !== undefined ? opts.roughness : 0.5;
  const cfg = {};
  if (opts.color !== undefined) cfg.color = opts.color;
  if (opts.emissive !== undefined) cfg.emissive = opts.emissive;
  if (opts.emissiveIntensity !== undefined) cfg.emissiveIntensity = opts.emissiveIntensity;
  if (opts.map !== undefined) cfg.map = opts.map;
  if (opts.transparent !== undefined) cfg.transparent = opts.transparent;
  if (opts.opacity !== undefined) cfg.opacity = opts.opacity;
  if (opts.side !== undefined) cfg.side = opts.side;
  if (opts.depthWrite !== undefined) cfg.depthWrite = opts.depthWrite;
  if (metal >= 0.25 || rough <= 0.4) {
    cfg.shininess = Math.round(Math.max(18, (1.0 - rough) * 95 + metal * 45));
    cfg.specular = metal >= 0.6 ? 0x64748b : 0x334155;
    return new THREE.MeshPhongMaterial(cfg);
  }
  return new THREE.MeshLambertMaterial(cfg);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function makeCanvasTexture(drawFn, w = 256, h = 256) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return { tex, canvas: c, ctx };
}

function makeTube(points, radius, material, tubularSegments = 32) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, 8, false);
  const mesh = new THREE.Mesh(geo, material);
  return { mesh, curve, geo };
}

const _sharedPulseGeo = new THREE.SphereGeometry(0.09, 8, 8);
function makeWire(points, color, radius = 0.032) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const mat = new THREE.MeshLambertMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.12
  });
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, radius, 6, false), mat);
  const pulses = [];
  const pulseMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  for (let i = 0; i < 2; i++) {
    const p = new THREE.Mesh(_sharedPulseGeo, pulseMat);
    p.visible = false;
    p.userData.t = 0;
    p.userData.rev = false;
    p.userData.dynamic = true;
    mesh.add(p);
    pulses.push(p);
  }

  // reverse = true -> pulso viaja desde el Gabinete ESP32 hacia el componente
  function emit(reverse = false) {
    const p = pulses.find(q => !q.visible);
    if (!p) return;
    p.visible = true;
    p.userData.t = 0;
    p.userData.rev = reverse;
  }

  function update(dt) {
    for (let i = 0; i < pulses.length; i++) {
      const p = pulses[i];
      if (!p.visible) continue;
      p.userData.t += dt * 0.95;
      if (p.userData.t >= 1.0) {
        p.visible = false;
        continue;
      }
      const u = p.userData.rev ? 1.0 - p.userData.t : p.userData.t;
      curve.getPointAt(u, p.position);
    }
  }

  return { mesh, mat, curve, emit, update };
}

const c2dMarkers = [];
function makeMarker(num, title, idKey, posVec) {
  const div = document.createElement("div");
  div.className = "c2d-marker";
  div.innerHTML = `<span class="c2d-num">${num}</span><span>${title}</span><span class="c2d-detail" id="c2d-det-${idKey}"></span>`;
  div.onclick = (e) => {
    e.stopPropagation();
    focusComponente(idKey);
  };
  div.onmouseenter = () => highlightComponentFromUI(idKey);
  div.onmouseleave = () => highlightComponentFromUI(null);
  labelsContainerEl.appendChild(div);
  const item = { idKey, div, pos: posVec, lastX: -9999, lastY: -9999, lastShow: false, lastVis: true };
  c2dMarkers.push(item);
  return item;
}

// Objetos preasignados para evitar new THREE.* dentro de animate() (Sección 10)
const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _tmpVec3   = new THREE.Vector3();
const _dummyObj  = new THREE.Object3D();
const _lastCamPos = new THREE.Vector3(-999, -999, -999);
const _lastCamTgt = new THREE.Vector3(-999, -999, -999);
let _lastHoveredMarker = null;

function updateMarkers2D(force = false) {
  if (!state.mostrar_labels_3d) return;
  const camMoved = force ||
    _lastCamPos.distanceToSquared(camera.position) > 0.00005 ||
    _lastCamTgt.distanceToSquared(controls.target) > 0.00005;
  const hoverChanged = _lastHoveredMarker !== hoveredCompId;
  if (!camMoved && !hoverChanged) return;

  _lastCamPos.copy(camera.position);
  _lastCamTgt.copy(controls.target);
  _lastHoveredMarker = hoveredCompId;

  const halfW = window.innerWidth * 0.5;
  const halfH = window.innerHeight * 0.5;
  const camDist = camera.position.distanceTo(controls.target);
  const showAllDetails = camDist < 15.5;

  for (let i = 0; i < c2dMarkers.length; i++) {
    const m = c2dMarkers[i];
    const showDet = showAllDetails || hoveredCompId === m.idKey;
    if (m.lastShow !== showDet) {
      m.lastShow = showDet;
      m.div.classList.toggle("show-detail", showDet);
    }
    if (camMoved) {
      _tmpVec3.copy(m.pos).project(camera);
      const vis = _tmpVec3.z <= 1.0;
      if (m.lastVis !== vis) {
        m.lastVis = vis;
        m.div.style.display = vis ? "flex" : "none";
      }
      if (vis) {
        const x = (_tmpVec3.x * halfW + halfW) | 0;
        const y = (-_tmpVec3.y * halfH + halfH) | 0;
        if (x !== m.lastX || y !== m.lastY) {
          m.lastX = x;
          m.lastY = y;
          m.div.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
        }
      }
    }
  }
}

// Cajas de colisión invisibles (8 cajas = 96 triángulos en total) para Raycasting instantáneo (<0.01 ms)
const HIT_BOUNDS = {
  estanque:    [[-13.0, 2.4, 0.0, 3.0, 4.9, 3.0]],
  bomba:       [[ -8.5, 0.7, 0.0, 2.2, 1.5, 1.6]],
  valvula:     [[ -5.0, 0.7, 0.0, 1.8, 1.8, 1.8]],
  invernadero: [[  5.0, 2.0, 0.0, 9.2, 4.2, 7.6]],
  suelo:       [[  3.1, 0.8, 1.8, 1.0, 1.5, 1.0]],
  clima:       [[  0.6, 2.2, 4.8, 1.2, 4.4, 1.2], [5.0, 2.2, 0.0, 1.0, 2.2, 1.0]],
  gabinete:    [[ -5.0, 2.1, 6.0, 3.8, 3.8, 1.6]]
};
const _hitProxyMat = new THREE.MeshBasicMaterial();

// Registro central de componentes interactivos (Sección 3.4)
const COMPONENTES = {};
function registrarComponente(id, group, updateFn, cameraKey) {
  const hits = [];
  const boundsList = HIT_BOUNDS[id] || [];
  boundsList.forEach(b => {
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(b[3], b[4], b[5]), _hitProxyMat);
    proxy.position.set(b[0], b[1], b[2]);
    proxy.updateMatrixWorld(true);
    proxy.userData.compId = id;
    hits.push(proxy);
  });

  const materials = [];
  group.traverse(child => {
    if (child.isMesh) {
      child.userData.compId = id;
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach(m => {
          if (!materials.includes(m)) {
            m.userData = m.userData || {};
            m.userData.origOpacity = m.opacity !== undefined ? m.opacity : 1.0;
            m.userData.origTransparent = !!m.transparent;
            m.userData.origEmissive = m.emissive ? m.emissive.getHex() : null;
            materials.push(m);
          }
        });
      }
    }
  });
  COMPONENTES[id] = { id, group, update: updateFn, hits, materials, cameraKey: cameraKey || id };
}

// =========================================================================
// 3.3 CONSTRUCTORES DE LA ESCENA 3D (FASES 1 A 6)
// =========================================================================

// FASE 1: ENTORNO DE DÍA, CIELO DINÁMICO, CÉSPED, GRAVA Y CANALETA
let sunLightRef = null;
function buildEntorno() {
  const group = new THREE.Group();
  scene.add(group);

  const hemiLight = new THREE.HemisphereLight(0xbde0fe, 0x6b8e23, 0.8);
  scene.add(hemiLight);

  const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.35);
  fillLight.position.set(-14, 14, -10);
  scene.add(fillLight);

  const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.3);
  sunLight.position.set(10, 22, 12);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  const d = 18.5;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 58;
  sunLight.shadow.bias = -0.0006;
  sunLight.userData.dynamic = true; // no congelar: su dirección depende de la radiación
  scene.add(sunLight);
  sunLightRef = sunLight;

  // Esfera solar visible
  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.25, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  sunMesh.userData.dynamic = true;
  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.28 })
  );
  sunMesh.add(sunHalo);
  scene.add(sunMesh);

  // Domo de cielo con degradado dinámico
  const skyCanvasObj = makeCanvasTexture((ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#56abdf");
    g.addColorStop(0.55, "#9bd4f5");
    g.addColorStop(1, "#e0f2fe");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, 64, 256);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(125, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyCanvasObj.tex, side: THREE.BackSide, depthWrite: false })
  );
  group.add(skyDome);

  // Terreno de césped con textura de ruido natural (MeshLambertMaterial para máximo rendimiento de fragmentos)
  const grassTexObj = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#4d7c2b";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#3f6a22" : "#5c8d36";
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, 256, 256);
  grassTexObj.tex.wrapS = grassTexObj.tex.wrapT = THREE.RepeatWrapping;
  grassTexObj.tex.repeat.set(24, 24);

  const grassGround = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshLambertMaterial({ map: grassTexObj.tex })
  );
  grassGround.rotation.x = -Math.PI / 2;
  grassGround.position.y = -0.02;
  grassGround.receiveShadow = true;
  group.add(grassGround);

  // Camino / plataforma de grava clara que delimita la estación agrícola
  const gravelTexObj = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2000; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#94a3b8" : "#e2e8f0";
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, 256, 256);
  gravelTexObj.tex.wrapS = gravelTexObj.tex.wrapT = THREE.RepeatWrapping;
  gravelTexObj.tex.repeat.set(12, 6);

  const gravelPad = new THREE.Mesh(
    new THREE.BoxGeometry(28.5, 0.06, 15.5),
    new THREE.MeshLambertMaterial({ map: gravelTexObj.tex })
  );
  gravelPad.position.set(-1.5, 0.01, 1.5);
  gravelPad.receiveShadow = true;
  group.add(gravelPad);

  // Canaleta gris de cables en el suelo (desde el gabinete hacia sensores y actuadores)
  const trayMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
  const mainTray = new THREE.Mesh(new THREE.BoxGeometry(19.5, 0.06, 0.28), trayMat);
  mainTray.position.set(-3.8, 0.06, 4.8);
  group.add(mainTray);

  [
    { x: -13.0, z: 2.4, len: 4.8 },
    { x:  -8.5, z: 2.4, len: 4.8 },
    { x:  -5.0, z: 3.0, len: 6.0 },
    { x:   3.1, z: 3.3, len: 3.0 },
    { x:   5.0, z: 2.4, len: 4.8 }
  ].forEach(b => {
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, b.len), trayMat);
    br.position.set(b.x, 0.055, b.z);
    group.add(br);
  });

  let lastRad = -1;
  function update(s) {
    if (Math.abs(s.radiacion_pct - lastRad) > 1.0) {
      lastRad = s.radiacion_pct;
      const rNorm = s.radiacion_pct / 100.0;
      const sunAngle = 0.22 + rNorm * 1.15;
      sunLight.position.set(Math.cos(sunAngle) * 20 - 2, Math.sin(sunAngle) * 22 + 4, 11);
      sunMesh.position.copy(sunLight.position);
      sunLight.intensity = 0.35 + rNorm * 1.25;
      hemiLight.intensity = 0.35 + rNorm * 0.5;
      renderer.shadowMap.needsUpdate = true;

      // Actualizar matiz del cielo según radiación solar (0% atardecer azulado -> 100% día pleno)
      _tmpColorA.setHex(0x1e293b).lerp(_tmpColorB.setHex(0x87ceeb), rNorm);
      scene.background.copy(_tmpColorA);
      scene.fog.color.copy(_tmpColorA);
    }
  }

  return { group, update, sunLight, sunMesh };
}

// FASE 2: (A) ESTANQUE DE AGUA (200 cm) + SENSOR ULTRASÓNICO HC-SR04 (Sección 6.1)
let tankWallMatRef = null;
function buildEstanque() {
  const group = new THREE.Group();
  group.position.set(...LAYOUT.estanque);
  scene.add(group);

  // Base de hormigón (0.3 u de alto)
  const baseMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.42, 1.5, TANK.base, 24),
    new THREE.MeshLambertMaterial({ color: 0x64748b })
  );
  baseMesh.position.y = TANK.base / 2;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // Pared translúcida del tanque (radio 1.2, altura 4.0 = 200 cm) con brillo especular ligero
  tankWallMatRef = new THREE.MeshPhongMaterial({
    color: 0xcbd5e1,
    specular: 0xffffff,
    shininess: 90,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const tankWall = new THREE.Mesh(
    new THREE.CylinderGeometry(TANK.radio, TANK.radio, TANK.alto, 28, 1, true),
    tankWallMatRef
  );
  tankWall.position.y = TANK.base + TANK.alto / 2;
  group.add(tankWall);

  // Aro superior, inferior y 3 anillos estructurales intermedios de refuerzo industrial
  const rimMat = crearMat3D({ color: 0x475569, metalness: 0.65, roughness: 0.32 });
  [0.02, 1.0, 2.0, 3.0, TANK.alto].forEach((yOff, idx) => {
    const rTube = (idx === 0 || idx === 4) ? 0.052 : 0.026;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(TANK.radio + 0.02, rTube, 8, 28), rimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = TANK.base + yOff;
    group.add(ring);
  });

  // Tapa de inspección (manhole) superior + respiradero con filtro (breather cap)
  const manhole = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.1, 16), rimMat);
  manhole.position.set(-0.55, TANK.base + TANK.alto + 0.04, -0.45);
  group.add(manhole);

  const breatherPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.22, 12), rimMat);
  breatherPipe.position.set(-0.55, TANK.base + TANK.alto + 0.18, -0.45);
  const breatherCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.075, 0.08, 16),
    crearMat3D({ color: 0xef4444, metalness: 0.35, roughness: 0.4 })
  );
  breatherCap.position.set(-0.55, TANK.base + TANK.alto + 0.30, -0.45);
  group.add(breatherPipe, breatherCap);

  // Escalera marinera de acceso lateral (-X) con peldaños InstancedMesh
  const ladderRailGeo = new THREE.CylinderGeometry(0.025, 0.025, TANK.alto + 0.35, 8);
  [-0.18, 0.18].forEach(zRail => {
    const rail = new THREE.Mesh(ladderRailGeo, rimMat);
    rail.position.set(-TANK.radio - 0.14, TANK.base + TANK.alto / 2, zRail);
    group.add(rail);
  });
  const rungInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 8), rimMat, 10);
  for (let i = 0; i < 10; i++) {
    _dummyObj.position.set(-TANK.radio - 0.14, TANK.base + 0.32 + i * 0.38, 0);
    _dummyObj.rotation.set(Math.PI / 2, 0, 0);
    _dummyObj.scale.set(1, 1, 1);
    _dummyObj.updateMatrix();
    rungInst.setMatrixAt(i, _dummyObj.matrix);
  }
  rungInst.instanceMatrix.needsUpdate = true;
  group.add(rungInst);

  // Tubo visor lateral transparente (sight-glass) junto a la regla graduada con boya roja de nivel
  const sightTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, TANK.alto - 0.15, 10),
    new THREE.MeshPhongMaterial({ color: 0xe2e8f0, specular: 0xffffff, shininess: 90, transparent: true, opacity: 0.45 })
  );
  sightTube.position.set(-0.62, TANK.base + TANK.alto / 2, TANK.radio + 0.08);
  group.add(sightTube);

  const sightFloat = new THREE.Mesh(
    new THREE.SphereGeometry(0.052, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  sightFloat.position.set(-0.62, TANK.base + 2.0, TANK.radio + 0.08);
  sightFloat.userData.dynamic = true;
  group.add(sightFloat);

  // Anillo rojo parpadeante en la marca de 170 cm (bloqueo de bomba)
  const y170 = TANK.base + TANK.alto * (1.0 - 170.0 / 200.0);
  const cutoffRingMat = crearMat3D({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.3
  });
  const cutoffRing = new THREE.Mesh(
    new THREE.TorusGeometry(TANK.radio + 0.035, 0.035, 8, 28),
    cutoffRingMat
  );
  cutoffRing.rotation.x = Math.PI / 2;
  cutoffRing.position.y = y170;
  group.add(cutoffRing);

  // Anillo ámbar en la marca de 150 cm (alerta LED rojo)
  const y150 = TANK.base + TANK.alto * (1.0 - 150.0 / 200.0);
  const alertRing = new THREE.Mesh(
    new THREE.TorusGeometry(TANK.radio + 0.03, 0.028, 8, 28),
    crearMat3D({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.25 })
  );
  alertRing.rotation.x = Math.PI / 2;
  alertRing.position.y = y150;
  group.add(alertRing);

  // Regla graduada vertical exterior de frente a la cámara (+Z), medida desde el sensor hacia abajo (0 a 200 cm)
  const rulerTexObj = makeCanvasTexture((ctx, w, h) => {
    // Fondo pizarra industrial oscuro con bisel
    ctx.fillStyle = "rgba(11, 15, 25, 0.92)";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, w - 6, h - 6);

    // Encabezado técnico
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(6, 6, w - 12, 38);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 20px 'JetBrains Mono', monospace";
    ctx.fillText("NIVEL HC-SR04 (cm)", 24, 32);

    // Franja de volumen porcentual a la izquierda
    const barX = 18, barW = 16, barY = 56, barH = h - 74;
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(barX, barY, barW, barH);
    const grad = ctx.createLinearGradient(0, barY, 0, barY + barH);
    grad.addColorStop(0, "#38bdf8");
    grad.addColorStop(0.70, "#10b981");
    grad.addColorStop(0.75, "#fbbf24");
    grad.addColorStop(0.85, "#ef4444");
    grad.addColorStop(1.0, "#991b1b");
    ctx.fillStyle = grad;
    ctx.fillRect(barX + 2, barY + 2, barW - 4, barH - 4);

    // Marcas y texto milimétrico
    const marks = [
      { cm: 0,   lbl: "0 cm · 100% LLENO",       color: "#38bdf8", major: true },
      { cm: 25,  lbl: "25 cm · 88%",             color: "#e2e8f0", major: false },
      { cm: 50,  lbl: "50 cm · 75%",             color: "#e2e8f0", major: true },
      { cm: 75,  lbl: "75 cm · 62%",             color: "#cbd5e1", major: false },
      { cm: 100, lbl: "100 cm · 50% MEDIO",      color: "#cbd5e1", major: true },
      { cm: 125, lbl: "125 cm · 38%",            color: "#cbd5e1", major: false },
      { cm: 150, lbl: "150 cm · 25% ALERTA",     color: "#fbbf24", major: true },
      { cm: 170, lbl: "170 cm · 15% CORTE BOMBA",color: "#fb7185", major: true },
      { cm: 200, lbl: "200 cm · 0% VACÍO",       color: "#94a3b8", major: true }
    ];

    // Ticks menores cada 10 cm
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    for (let cm = 10; cm < 200; cm += 10) {
      if (cm % 25 === 0 || cm === 170) continue;
      const y = barY + (cm / 200.0) * barH;
      ctx.beginPath();
      ctx.moveTo(barX + barW + 4, y);
      ctx.lineTo(barX + barW + 16, y);
      ctx.stroke();
    }

    // Ticks mayores y etiquetas
    marks.forEach(m => {
      const y = barY + (m.cm / 200.0) * barH;
      ctx.strokeStyle = m.color;
      ctx.lineWidth = m.major ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(barX + barW + 4, y);
      ctx.lineTo(barX + barW + (m.major ? 32 : 18), y);
      ctx.stroke();

      ctx.fillStyle = m.color;
      ctx.font = m.major ? "bold 19px 'JetBrains Mono', monospace" : "16px 'JetBrains Mono', monospace";
      ctx.fillText(m.lbl, barX + barW + 40, y + 6);
    });
  }, 384, 768);

  const rulerPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.12, TANK.alto),
    new THREE.MeshBasicMaterial({ map: rulerTexObj.tex, transparent: true })
  );
  rulerPlane.position.set(0, TANK.base + TANK.alto / 2, TANK.radio + 0.08);
  group.add(rulerPlane);

  // Columna de agua (radio 1.15) + disco de superficie aparte
  const waterMat = new THREE.MeshPhongMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.15,
    specular: 0xbae6fd,
    shininess: 80,
    transparent: true,
    opacity: 0.78
  });
  const waterCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.0, 24), waterMat);
  waterCyl.userData.dynamic = true;
  group.add(waterCyl);

  const surfaceMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
  const waterSurface = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), surfaceMat);
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.userData.dynamic = true;
  group.add(waterSurface);

  // Puente superior y módulo HC-SR04 en (0, 4.55, 0) relativo mirando hacia abajo
  const bridge = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.12, 0.5),
    crearMat3D({ color: 0x334155, metalness: 0.5, roughness: 0.4 })
  );
  bridge.position.set(0, TANK.base + TANK.alto + 0.08, 0);
  group.add(bridge);

  const hcsr04 = new THREE.Group();
  hcsr04.position.set(0, 4.55, 0);
  group.add(hcsr04);

  const hcPcb = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.05, 0.4),
    crearMat3D({ color: 0x0284c7, roughness: 0.3 })
  );
  hcsr04.add(hcPcb);

  const transMat = crearMat3D({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.18 });
  const meshGridMat = crearMat3D({ color: 0x0f172a, metalness: 0.5, roughness: 0.6 });
  [-0.24, 0.24].forEach(xOff => {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 20), transMat);
    cyl.position.set(xOff, -0.12, 0);
    hcsr04.add(cyl);
    const innerGrid = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.02, 16), meshGridMat);
    innerGrid.position.set(xOff, -0.225, 0);
    hcsr04.add(innerGrid);
  });
  // Cristal oscilador de 4 MHz en el PCB del HC-SR04
  const xtal = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.08), transMat);
  xtal.position.set(0, 0.04, 0);
  hcsr04.add(xtal);

  // Frente de onda de ida (azul claro) y eco de retorno (violeta) - ciclo de 1.2 s
  const waveDownMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8 });
  const waveDown = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 8, 20), waveDownMat);
  waveDown.rotation.x = Math.PI / 2;
  waveDown.userData.dynamic = true;
  group.add(waveDown);

  const waveEchoMat = new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.8 });
  const waveEcho = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 8, 20), waveEchoMat);
  waveEcho.rotation.x = Math.PI / 2;
  waveEcho.userData.dynamic = true;
  group.add(waveEcho);

  // Brida empernada de latón y boquilla de salida en la base (+X, y = 0.4) con 6 pernos hexagonales
  const brassMat = crearMat3D({ color: 0xd97706, metalness: 0.78, roughness: 0.25 });
  const outletFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16), brassMat);
  outletFlange.rotation.z = Math.PI / 2;
  outletFlange.position.set(TANK.radio + 0.02, 0.4, 0);
  group.add(outletFlange);

  const boltMat = crearMat3D({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 });
  const flangeBolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.08, 6), boltMat, 6);
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI) / 3;
    _dummyObj.position.set(TANK.radio + 0.02, 0.4 + Math.sin(ang) * 0.17, Math.cos(ang) * 0.17);
    _dummyObj.rotation.set(0, 0, Math.PI / 2);
    _dummyObj.scale.set(1, 1, 1);
    _dummyObj.updateMatrix();
    flangeBolts.setMatrixAt(i, _dummyObj.matrix);
  }
  flangeBolts.instanceMatrix.needsUpdate = true;
  group.add(flangeBolts);

  const outletNozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.4, 16),
    rimMat
  );
  outletNozzle.rotation.z = Math.PI / 2;
  outletNozzle.position.set(TANK.radio + 0.15, 0.4, 0);
  group.add(outletNozzle);

  makeMarker("①", "Estanque + HC-SR04", "estanque", new THREE.Vector3(LAYOUT.estanque[0], 5.15, LAYOUT.estanque[2]));

  function update(s, dt, now) {
    const nivel = Math.max(0.02, (200.0 - s.distancia_tanque_cm) / 200.0);
    const hAgua = TANK.alto * nivel;
    waterCyl.scale.set(1, hAgua, 1);
    waterCyl.position.y = TANK.base + hAgua / 2;

    const surfY = TANK.base + hAgua + 0.01;
    waterSurface.position.y = surfY;
    waterSurface.rotation.z = Math.sin(now * 0.003) * 0.02;
    sightFloat.position.y = surfY;

    // Color del agua según estado (normal #38bdf8, alerta 30% #f59e0b, bloqueo 30% #ef4444)
    _tmpColorA.setHex(0x38bdf8);
    if (s.distancia_tanque_cm >= TANQUE_UMBRAL_CRITICO_CM) {
      _tmpColorA.lerp(_tmpColorB.setHex(0xef4444), 0.35);
      cutoffRingMat.emissiveIntensity = 0.6 + Math.sin(now * 0.012) * 0.5;
    } else if (s.distancia_tanque_cm >= TANQUE_UMBRAL_ALERTA_CM) {
      _tmpColorA.lerp(_tmpColorB.setHex(0xf59e0b), 0.32);
      cutoffRingMat.emissiveIntensity = 0.15;
    } else {
      cutoffRingMat.emissiveIntensity = 0.15;
    }
    waterMat.color.copy(_tmpColorA);

    // Ciclo ToF de 1.2 s (0..0.6s baja onda azul, 0.6..1.2s sube eco violeta)
    const topSensorY = 4.35;
    const cycle = (now * 0.001) % 1.2;
    if (cycle < 0.6) {
      const p = cycle / 0.6;
      waveDown.visible = true;
      waveEcho.visible = false;
      waveDown.position.y = topSensorY - p * (topSensorY - surfY);
      const sc = 0.6 + p * 1.4;
      waveDown.scale.set(sc, sc, 1);
      waveDownMat.opacity = (1.0 - p * 0.5) * 0.85;
    } else {
      const p = (cycle - 0.6) / 0.6;
      waveDown.visible = false;
      waveEcho.visible = true;
      waveEcho.position.y = surfY + p * (topSensorY - surfY);
      const sc = 1.8 - p * 1.1;
      waveEcho.scale.set(sc, sc, 1);
      waveEchoMat.opacity = (1.0 - p * 0.5) * 0.85;
    }
  }

  registrarComponente("estanque", group, update, "estanque");
  return { group, update };
}

// FASE 3A: (B) BOMBA CENTRÍFUGA INDUSTRIAL + MANÓMETRO FUNCIONAL (Controlada por Relé GPIO 2) (Sección 6.2)
function buildBomba() {
  const group = new THREE.Group();
  group.position.set(...LAYOUT.bomba);
  scene.add(group);

  // Losa de hormigón 2.0 x 1.4 u + patas de fundición
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(2.0, 0.22, 1.4),
    new THREE.MeshLambertMaterial({ color: 0x64748b })
  );
  slab.position.y = 0.11;
  slab.receiveShadow = true;
  group.add(slab);

  const castMat = crearMat3D({ color: 0x334155, metalness: 0.7, roughness: 0.32 });
  [-0.4, 0.2].forEach(xFoot => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.82), castMat);
    foot.position.set(xFoot, 0.32, 0);
    group.add(foot);
  });

  const pumpAssembly = new THREE.Group();
  pumpAssembly.position.y = 0.6;
  pumpAssembly.userData.dynamic = true;
  group.add(pumpAssembly);

  // Motor trasero gris con 10 aletas de disipación (InstancedMesh), cáncamo superior y caja de bornes
  const motorMat = crearMat3D({ color: 0x475569, metalness: 0.70, roughness: 0.28 });
  const motorBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.72, 24),
    motorMat
  );
  motorBody.rotation.z = Math.PI / 2;
  motorBody.position.set(-0.36, 0, 0);
  motorBody.castShadow = true;
  pumpAssembly.add(motorBody);

  const finsInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.52, 0.52, 0.024, 24),
    motorMat,
    10
  );
  for (let i = 0; i < 10; i++) {
    _dummyObj.position.set(-0.66 + i * 0.066, 0, 0);
    _dummyObj.rotation.set(0, 0, Math.PI / 2);
    _dummyObj.scale.set(1, 1, 1);
    _dummyObj.updateMatrix();
    finsInst.setMatrixAt(i, _dummyObj.matrix);
  }
  finsInst.instanceMatrix.needsUpdate = true;
  pumpAssembly.add(finsInst);

  // Cáncamo de elevación superior (lifting eyebolt)
  const eyeBoltMat = crearMat3D({ color: 0x94a3b8, metalness: 0.85, roughness: 0.2 });
  const eyeBoltRing = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.016, 8, 16), eyeBoltMat);
  eyeBoltRing.position.set(-0.36, 0.54, 0);
  pumpAssembly.add(eyeBoltRing);

  // Caja de bornes eléctricos sobre el motor + prensaestopas de latón
  const terminalBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.26), castMat);
  terminalBox.position.set(-0.36, 0.50, 0.14);
  pumpAssembly.add(terminalBox);

  const brassMat = crearMat3D({ color: 0xd97706, metalness: 0.78, roughness: 0.25 });
  const glandNut = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 6), brassMat);
  glandNut.rotation.x = Math.PI / 2;
  glandNut.position.set(-0.36, 0.48, 0.30);
  pumpAssembly.add(glandNut);

  // Cuerpo hidráulico (voluta) verde petróleo metálico + bridas de succión/descarga con pernos
  const voluteMat = crearMat3D({ color: 0x0f766e, metalness: 0.75, roughness: 0.22 });
  const voluteBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.46, 0.54, 24),
    voluteMat
  );
  voluteBody.rotation.z = Math.PI / 2;
  voluteBody.position.set(0.22, 0, 0);
  voluteBody.castShadow = true;
  pumpAssembly.add(voluteBody);

  // Cuello de descarga vertical con brida empernada
  const dischargeNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.36, 16), voluteMat);
  dischargeNeck.position.set(0.22, 0.52, 0);
  const dischargeFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.05, 16), voluteMat);
  dischargeFlange.position.set(0.22, 0.70, 0);
  pumpAssembly.add(dischargeNeck, dischargeFlange);

  // Manómetro de Presión industrial (0 a 4 bar / 0 a 60 psi) con esfera de alta definición
  const gaugeBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.20, 0.20, 0.08, 24),
    crearMat3D({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.15 })
  );
  gaugeBody.rotation.x = Math.PI / 2;
  gaugeBody.position.set(0.22, 0.86, 0.04);
  pumpAssembly.add(gaugeBody);

  const gaugeFaceTex = makeCanvasTexture((ctx, w, h) => {
    const cx = w / 2, cy = h / 2, r = w * 0.44;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Arco de zona óptima de presión (2.0 a 3.0 bar)
    // 0 bar = 135°, 4 bar = 405° (rango angular de 270°)
    const startRad = (135 + (2.0 / 4.0) * 270) * (Math.PI / 180);
    const endRad = (135 + (3.0 / 4.0) * 270) * (Math.PI / 180);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.78, startRad, endRad);
    ctx.strokeStyle = "rgba(16, 185, 129, 0.75)";
    ctx.lineWidth = 10;
    ctx.stroke();

    // Ticks de escala
    for (let b = 0; b <= 4; b += 0.5) {
      const deg = 135 + (b / 4.0) * 270;
      const rad = deg * (Math.PI / 180);
      const isMajor = b % 1 === 0;
      const rInner = isMajor ? r * 0.65 : r * 0.74;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(rad) * rInner, cy + Math.sin(rad) * rInner);
      ctx.lineTo(cx + Math.cos(rad) * (r * 0.85), cy + Math.sin(rad) * (r * 0.85));
      ctx.strokeStyle = isMajor ? "#0f172a" : "#64748b";
      ctx.lineWidth = isMajor ? 3 : 1.5;
      ctx.stroke();

      if (isMajor) {
        const tx = cx + Math.cos(rad) * (r * 0.52);
        const ty = cy + Math.sin(rad) * (r * 0.52);
        ctx.fillStyle = "#0f172a";
        ctx.font = "bold 18px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(b), tx, ty);
      }
    }

    // Texto central
    ctx.fillStyle = "#0284c7";
    ctx.font = "bold 15px 'JetBrains Mono', monospace";
    ctx.fillText("BAR", cx, cy + 28);
    ctx.fillStyle = "#10b981";
    ctx.font = "bold 13px 'JetBrains Mono', monospace";
    ctx.fillText("2.8 ÓPT", cx, cy + 45);
  }, 256, 256);

  const gaugeFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.17, 24),
    new THREE.MeshBasicMaterial({ map: gaugeFaceTex.tex })
  );
  gaugeFace.position.set(0.22, 0.86, 0.082);
  pumpAssembly.add(gaugeFace);

  const gaugeNeedlePivot = new THREE.Group();
  gaugeNeedlePivot.position.set(0.22, 0.86, 0.086);
  gaugeNeedlePivot.userData.dynamic = true;
  pumpAssembly.add(gaugeNeedlePivot);

  const gaugeNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.13, 0.008),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  gaugeNeedle.position.y = 0.05;
  gaugeNeedlePivot.add(gaugeNeedle);

  const needleHub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.015, 12),
    crearMat3D({ color: 0x0f172a, metalness: 0.8 })
  );
  needleHub.rotation.x = Math.PI / 2;
  gaugeNeedlePivot.add(needleHub);

  // Tapa frontal transparente para ver el impulsor
  const frontCover = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.44, 0.08, 20),
    new THREE.MeshPhongMaterial({ color: 0xe2e8f0, specular: 0xffffff, shininess: 90, transparent: true, opacity: 0.32 })
  );
  frontCover.rotation.z = Math.PI / 2;
  frontCover.position.set(0.52, 0, 0);
  pumpAssembly.add(frontCover);

  // Impulsor de 6 aspas (gira sobre X a 18 rad/s con aceleración/frenado suave)
  const impellerGroup = new THREE.Group();
  impellerGroup.position.set(0.32, 0, 0);
  impellerGroup.userData.dynamic = true;
  pumpAssembly.add(impellerGroup);

  const bladeMat = crearMat3D({
    color: 0x34d399,
    emissive: 0x059669,
    emissiveIntensity: 0.25,
    metalness: 0.5,
    roughness: 0.25
  });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.14, 16), bladeMat);
  hub.rotation.z = Math.PI / 2;
  impellerGroup.add(hub);

  for (let i = 0; i < 6; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 0.06), bladeMat);
    blade.rotation.x = (i * Math.PI) / 3;
    impellerGroup.add(blade);
  }

  makeMarker("②", "Bomba · Relé GPIO 2", "bomba", new THREE.Vector3(LAYOUT.bomba[0], 1.75, LAYOUT.bomba[2]));

  let omega = 0;
  let currentGaugeAngle = 1.8;
  function update(s, dt, now) {
    const targetOmega = s.bomba_activa ? 18.0 : 0.0;
    omega += (targetOmega - omega) * Math.min(1.0, dt * 4.5);
    impellerGroup.rotation.x += omega * dt;

    // Aguja del manómetro: reposo 0 bar (+1.8 rad) -> operación 2.8 bar (-0.75 rad)
    const targetGauge = s.bomba_activa ? -0.75 + Math.sin(now * 0.025) * 0.04 : 1.8;
    currentGaugeAngle += (targetGauge - currentGaugeAngle) * Math.min(1.0, dt * 6.0);
    gaugeNeedlePivot.rotation.z = currentGaugeAngle;

    // Vibración sutil a 30 Hz cuando está activa
    if (s.bomba_activa) {
      pumpAssembly.position.y = 0.6 + Math.sin(now * 0.188) * 0.009;
      bladeMat.emissiveIntensity = 0.55;
    } else {
      pumpAssembly.position.y = 0.6;
      bladeMat.emissiveIntensity = 0.15;
    }
  }

  registrarComponente("bomba", group, update, "bomba");
  return { group, update };
}

// FASE 3B: (C) VÁLVULA DE BOLA + SERVOMOTOR SG90 CON ENGRANAJES VISIBLES + DIAL (Sección 6.3)
function buildValvula() {
  const group = new THREE.Group();
  group.position.set(...LAYOUT.valvula);
  scene.add(group);

  // Pedestal de soporte bajo la válvula
  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.16, 0.6, 16),
    crearMat3D({ color: 0x475569, metalness: 0.6, roughness: 0.35 })
  );
  stand.position.y = -0.3;
  group.add(stand);

  // Esfera central de latón maquinado de la válvula de bola + bridas roscadas y 4 pernos pasantes
  const bodyMat = crearMat3D({ color: 0xd97706, metalness: 0.82, roughness: 0.22 });
  const ballBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.44, 6), bodyMat);
  ballBody.rotation.z = Math.PI / 2;
  ballBody.castShadow = true;
  group.add(ballBody);

  [-0.28, 0.28].forEach(xOff => {
    const hexCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.20, 8), bodyMat);
    hexCollar.rotation.z = Math.PI / 2;
    hexCollar.position.x = xOff;
    group.add(hexCollar);
  });

  // 4 Pernos tensores de acero inoxidable
  const tieBoltMat = crearMat3D({ color: 0x94a3b8, metalness: 0.88, roughness: 0.18 });
  const tieBolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.018, 0.58, 8), tieBoltMat, 4);
  tieBolts.rotation.z = Math.PI / 2;
  const boltOffsets = [
    [-0.18, -0.18],
    [ 0.18, -0.18],
    [-0.18,  0.18],
    [ 0.18,  0.18]
  ];
  for (let i = 0; i < 4; i++) {
    _dummyObj.position.set(0, boltOffsets[i][0], boltOffsets[i][1]);
    _dummyObj.rotation.set(0, 0, 0);
    _dummyObj.scale.set(1, 1, 1);
    _dummyObj.updateMatrix();
    tieBolts.setMatrixAt(i, _dummyObj.matrix);
  }
  tieBolts.instanceMatrix.needsUpdate = true;
  group.add(tieBolts);

  // Soporte lateral en L y cuerpo translúcido azul del Servomotor SG90 con pestañas y engranajes de latón
  const sg90Bracket = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.55, 0.22),
    crearMat3D({ color: 0x334155, metalness: 0.5 })
  );
  sg90Bracket.position.set(-0.22, 0.45, -0.18);
  group.add(sg90Bracket);

  const sg90Mat = new THREE.MeshPhongMaterial({ color: 0x0284c7, specular: 0x93c5fd, shininess: 85, transparent: true, opacity: 0.82 });
  const sg90Body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.4, 0.23), sg90Mat);
  sg90Body.position.set(0, 0.68, 0);
  sg90Body.castShadow = true;
  group.add(sg90Body);

  // Etiqueta del servo "TOWER PRO SG90"
  const sg90LabelTex = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px 'JetBrains Mono', monospace";
    ctx.fillText("TOWER PRO", 12, 28);
    ctx.fillStyle = "#fef08a";
    ctx.font = "bold 18px 'JetBrains Mono', monospace";
    ctx.fillText("SG90 9g", 36, 52);
  }, 160, 64);
  const sg90Label = new THREE.Mesh(
    new THREE.PlaneGeometry(0.38, 0.16),
    new THREE.MeshBasicMaterial({ map: sg90LabelTex.tex })
  );
  sg90Label.position.set(0, 0.68, 0.12);
  group.add(sg90Label);

  // Pestañas laterales de montaje del SG90
  const sg90Ears = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.04, 0.23), sg90Mat);
  sg90Ears.position.set(0, 0.76, 0);
  group.add(sg90Ears);

  // 3 Engranajes reductores internos de latón visibles a través de la carcasa azul del SG90
  const gearMat = crearMat3D({ color: 0xfbbf24, metalness: 0.85, roughness: 0.22 });
  const gear1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12), gearMat);
  gear1.position.set(0, 0.76, 0);
  const gear2 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 10), gearMat);
  gear2.position.set(0.11, 0.68, 0);
  const gear3 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 10), gearMat);
  gear3.position.set(-0.12, 0.64, 0);
  group.add(gear1, gear2, gear3);

  // Grupo móvil que gira según state.valvula_angulo (palanca roja + brazo blanco SG90 + varilla de acople)
  const pivotGroup = new THREE.Group();
  pivotGroup.userData.dynamic = true;
  group.add(pivotGroup);

  // Eje vertical + tuerca superior
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 12), bodyMat);
  stem.position.y = 0.45;
  pivotGroup.add(stem);

  const lockNut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 6), gearMat);
  lockNut.position.y = 0.40;
  pivotGroup.add(lockNut);

  // Palanca plana roja con funda de vinilo orientada hacia +Z cuando el ángulo es 0°
  const leverMat = crearMat3D({ color: 0xef4444, roughness: 0.28, metalness: 0.2 });
  const redLever = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.065, 0.92), leverMat);
  redLever.position.set(0, 0.36, 0.38);
  pivotGroup.add(redLever);

  // Brazo blanco del SG90 arriba + tornillo central + varilla metálica de acople
  const whiteHorn = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.045, 0.56),
    crearMat3D({ color: 0xf8fafc, roughness: 0.3 })
  );
  whiteHorn.position.set(0, 0.92, 0.22);
  pivotGroup.add(whiteHorn);

  const linkRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8),
    crearMat3D({ color: 0xe2e8f0, metalness: 0.85 })
  );
  linkRod.position.set(0, 0.64, 0.45);
  pivotGroup.add(linkRod);

  // Aguja indicadora que baja hacia el dial del suelo
  const dialNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.03, 1.05),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  dialNeedle.position.set(0, -0.54, 0.48);
  pivotGroup.add(dialNeedle);

  // Dial semicircular en el suelo bajo la válvula (Sección 6.3: 0° CERRADA, 60° RIEGO MEDIO, 90° RIEGO MÁXIMO)
  const dialCanvasObj = makeCanvasTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, r = w * 0.44;

    // Base circular oscura con reborde
    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    ctx.beginPath();
    ctx.arc(cx, cy, r + 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Sectores coloreados de fondo entre 0° y 90° (en canvas: de 90° a 0°)
    // Sector 0° a 45° (canvas 90° a 45°)
    ctx.fillStyle = "rgba(100, 116, 139, 0.22)";
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, Math.PI / 4, Math.PI / 2);
    ctx.closePath();
    ctx.fill();

    // Sector 45° a 75° (canvas 45° a 15°)
    ctx.fillStyle = "rgba(2, 132, 199, 0.26)";
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, Math.PI / 12, Math.PI / 4);
    ctx.closePath();
    ctx.fill();

    // Sector 75° a 90° (canvas 15° a 0°)
    ctx.fillStyle = "rgba(16, 185, 129, 0.28)";
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, 0, Math.PI / 12);
    ctx.closePath();
    ctx.fill();

    // Ticks de graduación cada 15°
    for (let deg = 0; deg <= 90; deg += 15) {
      const ang = (90 - deg) * (Math.PI / 180);
      const isMajor = deg === 0 || deg === 60 || deg === 90;
      const rIn = isMajor ? r * 0.70 : r * 0.82;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
      ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
      ctx.strokeStyle = isMajor ? "#38bdf8" : "#64748b";
      ctx.lineWidth = isMajor ? 3.5 : 1.5;
      ctx.stroke();
    }

    // Tres sectores clave con textos informativos nítidos
    const sectors = [
      { ang: Math.PI / 2,  lbl: "0° CERRADA",       sub: "Caudal 0%",           col: "#94a3b8", tx: cx + 18, ty: cy + r * 0.76 },
      { ang: Math.PI / 6,  lbl: "60° CAUDAL MEDIO", sub: "Suelo < 40%",         col: "#38bdf8", tx: cx + r * 0.38, ty: cy + r * 0.44 },
      { ang: 0,            lbl: "90° CAUDAL MÁX",   sub: "<20% o Sol>75%",      col: "#34d399", tx: cx + r * 0.52, ty: cy - 14 }
    ];

    sectors.forEach(sec => {
      ctx.strokeStyle = sec.col;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sec.ang) * r, cy + Math.sin(sec.ang) * r);
      ctx.stroke();

      ctx.fillStyle = sec.col;
      ctx.font = "bold 21px 'JetBrains Mono', monospace";
      ctx.fillText(sec.lbl, sec.tx, sec.ty);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "15px 'IBM Plex Sans', sans-serif";
      ctx.fillText(sec.sub, sec.tx, sec.ty + 20);
    });
  }, 512, 512);

  const dialMesh = new THREE.Mesh(
    new THREE.CircleGeometry(1.25, 36),
    new THREE.MeshBasicMaterial({ map: dialCanvasObj.tex, transparent: true })
  );
  dialMesh.rotation.x = -Math.PI / 2;
  dialMesh.position.set(0, -0.57, 0);
  group.add(dialMesh);

  makeMarker("③", "Válvula + SG90", "valvula", new THREE.Vector3(LAYOUT.valvula[0], 2.0, LAYOUT.valvula[2]));

  let currentAngleRad = 0;
  function update(s, dt) {
    // 0° = hacia +Z (rotación Y = 0); 90° = alineada con +X (rotación Y = +PI/2)
    const targetRad = (s.valvula_angulo * Math.PI) / 180.0;
    const maxStep = (60.0 * Math.PI / 180.0) * (dt / 0.1);
    const diff = targetRad - currentAngleRad;
    if (Math.abs(diff) <= maxStep) currentAngleRad = targetRad;
    else currentAngleRad += Math.sign(diff) * maxStep;
    pivotGroup.rotation.y = currentAngleRad;
  }

  registrarComponente("valvula", group, update, "valvula");
  return { group, update };
}

// FASE 3C: TUBERÍAS CONTINUAS, AGUA ANIMADA EN EL INTERIOR Y GOTEO (Sección 6.4)
function buildTuberias() {
  const group = new THREE.Group();
  scene.add(group);

  const pvcMat = new THREE.MeshPhongMaterial({
    color: 0xe2e8f0,
    specular: 0xffffff,
    shininess: 85,
    transparent: true,
    opacity: 0.35,
    depthWrite: false
  });

  // Textura de agua en movimiento con flechas volumétricas (chevrons » » ») indicadoras de dirección física de flujo
  const flowTexObj = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#0284c7";
    ctx.fillRect(0, 0, w, h);
    // Flechas chevron luminosas indicando sentido hacia el invernadero (+X)
    for (let x = 0; x < w; x += 32) {
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.moveTo(x, 4);
      ctx.lineTo(x + 12, h / 2);
      ctx.lineTo(x, h - 4);
      ctx.lineTo(x + 6, h - 4);
      ctx.lineTo(x + 18, h / 2);
      ctx.lineTo(x + 6, 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#e0f2fe";
      ctx.fillRect(x + 20, h / 2 - 2, 4, 4);
    }
  }, 256, 32);
  flowTexObj.tex.wrapS = flowTexObj.tex.wrapT = THREE.RepeatWrapping;
  flowTexObj.tex.repeat.set(18, 1);

  const flowMatUp = new THREE.MeshBasicMaterial({ map: flowTexObj.tex, transparent: true, opacity: 0.9 });
  const flowMatDown = new THREE.MeshBasicMaterial({ map: flowTexObj.tex, transparent: true, opacity: 0.9 });

  // Tramo 1 (Aguas arriba: salida del estanque x=-11.8 -> bomba x=-8.5 -> entrada válvula x=-5.3)
  const ptsUp = [
    [-11.8, 0.4, 0],
    [-10.2, 0.4, 0],
    [ -9.1, 0.6, 0],
    [ -7.9, 0.6, 0],
    [ -5.3, 0.6, 0]
  ];
  const pipeUp = makeTube(ptsUp, 0.12, pvcMat, 40);
  const waterUp = makeTube(ptsUp, 0.088, flowMatUp, 40);
  group.add(pipeUp.mesh, waterUp.mesh);

  // Tramo 2 (Aguas abajo: salida válvula x=-4.7 -> colector invernadero x=0.5)
  const ptsDown = [
    [-4.7, 0.6, 0],
    [-2.0, 0.6, 0],
    [ 0.5, 0.6, 0]
  ];
  const pipeDown = makeTube(ptsDown, 0.12, pvcMat, 32);
  const waterDown = makeTube(ptsDown, 0.088, flowMatDown, 32);
  group.add(pipeDown.mesh, waterDown.mesh);

  // Soportes de tubería con pedestales y abrazaderas omega metálicas
  const supportMat = crearMat3D({ color: 0x475569, metalness: 0.5 });
  const clampMat = crearMat3D({ color: 0x94a3b8, metalness: 0.8, roughness: 0.2 });
  [-10.5, -6.6, -3.2, -1.2, 0.4].forEach(xPos => {
    const sup = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.18), supportMat);
    sup.position.set(xPos, 0.28, 0);
    group.add(sup);

    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16, 1, true, 0, Math.PI), clampMat);
    clamp.rotation.x = -Math.PI / 2;
    clamp.position.set(xPos, 0.60, 0);
    group.add(clamp);
  });

  // Colector en T en x = 0.5 hacia las 2 cintas de goteo (z = -1.8 y z = +1.8)
  const manifoldPts = [
    [0.5, 0.6, -1.8],
    [0.5, 0.6,  0.0],
    [0.5, 0.6,  1.8]
  ];
  const manifoldPipe = makeTube(manifoldPts, 0.08, pvcMat, 16);
  const manifoldWater = makeTube(manifoldPts, 0.055, flowMatDown, 16);
  group.add(manifoldPipe.mesh, manifoldWater.mesh);

  // Dos cintas negras de goteo a lo largo de las camas (x = 0.5 a 9.2 en z = -1.8 y z = +1.8)
  const dripMat = crearMat3D({ color: 0x1e293b, roughness: 0.6 });
  [-1.8, 1.8].forEach(zBed => {
    const tape = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 8.7, 12), dripMat);
    tape.rotation.z = Math.PI / 2;
    tape.position.set(4.85, 0.56, zBed);
    group.add(tape);
  });

  // 12 Goteros (InstancedMesh) + 24 Gotas cayendo en bucle (InstancedMesh) junto a cada planta
  const plantXWorld = [1.2, 2.6, 4.0, 5.4, 6.8, 8.2];
  const bedZWorld = [-1.8, 1.8];
  const emitterGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.12, 10);
  const emitterMat = crearMat3D({ color: 0x0284c7 });
  const emittersInst = new THREE.InstancedMesh(emitterGeo, emitterMat, 12);
  group.add(emittersInst);

  const dropGeo = new THREE.SphereGeometry(0.055, 10, 10);
  const dropMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const dropsInst = new THREE.InstancedMesh(dropGeo, dropMat, 24);
  group.add(dropsInst);

  const emitterCoords = [];
  let eIdx = 0;
  bedZWorld.forEach(zPos => {
    plantXWorld.forEach(xPos => {
      _dummyObj.position.set(xPos, 0.55, zPos);
      _dummyObj.rotation.set(0, 0, Math.PI / 2);
      _dummyObj.scale.set(1, 1, 1);
      _dummyObj.updateMatrix();
      emittersInst.setMatrixAt(eIdx++, _dummyObj.matrix);
      emitterCoords.push({ x: xPos, z: zPos });
    });
  });
  emittersInst.instanceMatrix.needsUpdate = true;

  function update(s, dt, now) {
    const upstreamOn = s.bomba_activa;
    const downstreamOn = s.bomba_activa && s.valvula_angulo > 0;

    waterUp.mesh.visible = upstreamOn;
    waterDown.mesh.visible = downstreamOn;
    manifoldWater.mesh.visible = downstreamOn;
    dropsInst.visible = downstreamOn;

    if (downstreamOn) {
      const speed = (s.valvula_angulo / 90.0) * 1.65;
      flowTexObj.tex.offset.x -= dt * speed;

      // Actualizar caída de las 24 gotas (2 por cada uno de los 12 goteros)
      for (let i = 0; i < 12; i++) {
        const c = emitterCoords[i];
        for (let k = 0; k < 2; k++) {
          const phase = ((now * 0.0018 * (s.valvula_angulo / 60.0)) + i * 0.17 + k * 0.5) % 1.0;
          const yDrop = 0.54 - phase * 0.38;
          _dummyObj.position.set(c.x, yDrop, c.z + 0.08);
          const sc = 1.0 - phase * 0.25;
          _dummyObj.scale.set(sc, sc * 1.3, sc);
          _dummyObj.rotation.set(0, 0, 0);
          _dummyObj.updateMatrix();
          dropsInst.setMatrixAt(i * 2 + k, _dummyObj.matrix);
        }
      }
      dropsInst.instanceMatrix.needsUpdate = true;
    } else if (upstreamOn) {
      // Bomba encendida con válvula cerrada: leve vibración del agua presurizada aguas arriba
      flowTexObj.tex.offset.x = Math.sin(now * 0.015) * 0.04;
    }
  }

  return { group, update };
}

// FASE 4: (D) INVERNADERO TIPO TÚNEL Y CULTIVO CON 4 ESTADOS FISIOLÓGICOS (Sección 6.5)
let ghCoverMatRef = null;
function buildInvernadero() {
  const group = new THREE.Group();
  group.position.set(...LAYOUT.invernadero); // centro en (5, 0, 0), abarca x = 0..10 (-5..+5 rel), z = -4..+4
  scene.add(group);

  // Estructura de arcos metálicos cada 2 u (-4, -2, 0, 2, 4 relativo)
  const archMat = crearMat3D({ color: 0x94a3b8, metalness: 0.75, roughness: 0.25 });
  [-4, -2, 0, 2, 4].forEach(xRel => {
    // Columnas laterales
    [-3.6, 3.6].forEach(zSide => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 10), archMat);
      post.position.set(xRel, 1.1, zSide);
      group.add(post);
    });
    // Medio arco superior
    const arch = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.05, 10, 28, Math.PI), archMat);
    arch.rotation.y = Math.PI / 2;
    arch.position.set(xRel, 2.2, 0);
    group.add(arch);
  });

  // Cerchas diagonales en cruz de San Andrés (truss diagonals) en los 4 vanos laterales
  const trussInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.02, 0.02, 2.97, 6),
    archMat,
    16
  );
  let trIdx = 0;
  const bayX = [-3.0, -1.0, 1.0, 3.0];
  [-3.6, 3.6].forEach(zSide => {
    bayX.forEach(cx => {
      // Diagonal 1
      _dummyObj.position.set(cx, 1.1, zSide);
      _dummyObj.rotation.set(0, 0, 0.738);
      _dummyObj.scale.set(1, 1, 1);
      _dummyObj.updateMatrix();
      trussInst.setMatrixAt(trIdx++, _dummyObj.matrix);

      // Diagonal 2
      _dummyObj.position.set(cx, 1.1, zSide);
      _dummyObj.rotation.set(0, 0, -0.738);
      _dummyObj.scale.set(1, 1, 1);
      _dummyObj.updateMatrix();
      trussInst.setMatrixAt(trIdx++, _dummyObj.matrix);
    });
  });
  trussInst.instanceMatrix.needsUpdate = true;
  group.add(trussInst);

  // Largueros longitudinales
  [-3.6, -1.8, 0, 1.8, 3.6].forEach(zOff => {
    const yOff = 2.2 + Math.sqrt(Math.max(0, 3.6 * 3.6 - zOff * zOff));
    const purlin = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 8.4, 8), archMat);
    purlin.rotation.z = Math.PI / 2;
    purlin.position.set(0, yOff, zOff);
    group.add(purlin);
  });

  // Cubierta plástica translúcida tipo túnel (recortada en el frente +Z para ver el interior)
  ghCoverMatRef = new THREE.MeshPhongMaterial({
    color: 0xe0f2fe,
    specular: 0xffffff,
    shininess: 80,
    transparent: true,
    opacity: 0.13,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const tunnelRoof = new THREE.Mesh(
    new THREE.CylinderGeometry(3.62, 3.62, 8.2, 24, 1, true, 0, Math.PI * 0.82),
    ghCoverMatRef
  );
  tunnelRoof.rotation.z = Math.PI / 2;
  tunnelRoof.rotation.x = -Math.PI * 0.42;
  tunnelRoof.position.set(0, 2.2, 0);
  group.add(tunnelRoof);

  // Cortinas laterales enrollables del invernadero en z = -3.62 y z = +3.62
  const curtainMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  [-3.62, 3.62].forEach(zCurt => {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 8.3, 10), curtainMat);
    roll.rotation.z = Math.PI / 2;
    roll.position.set(0, 1.45, zCurt);
    group.add(roll);
  });

  // Dos camas elevadas 8.2 x 0.48 x 1.6 en z = -1.8 y z = +1.8 con bordes de madera y caballones (surcos)
  const woodMat = new THREE.MeshLambertMaterial({ color: 0x78350f });
  const soilMat = new THREE.MeshLambertMaterial({ color: 0x6b4423 });
  const puddleMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.0,
    depthWrite: false
  });

  [-1.8, 1.8].forEach(zBed => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(8.3, 0.48, 1.68), woodMat);
    frame.position.set(0, 0.24, zBed);
    frame.receiveShadow = true;
    group.add(frame);

    const soil = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.44, 1.5), soilMat);
    soil.position.set(0, 0.28, zBed);
    soil.receiveShadow = true;
    group.add(soil);

    // Caballón / lomo de tierra a lo largo de la hilera de plantas
    const furrow = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 7.9, 10), soilMat);
    furrow.rotation.z = Math.PI / 2;
    furrow.scale.set(1, 0.25, 1);
    furrow.position.set(0, 0.50, zBed);
    group.add(furrow);

    const puddle = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 1.35), puddleMat);
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(0, 0.52, zBed);
    group.add(puddle);
  });

  // Bulbos de humectación oscura bajo cada uno de los 12 goteros (InstancedMesh)
  const wetRingGeo = new THREE.CircleGeometry(0.32, 14);
  wetRingGeo.rotateX(-Math.PI / 2);
  const wetRingMat = new THREE.MeshBasicMaterial({
    color: 0x1e130a,
    transparent: true,
    opacity: 0.45,
    depthWrite: false
  });
  const wetRingsInst = new THREE.InstancedMesh(wetRingGeo, wetRingMat, 12);
  group.add(wetRingsInst);

  // 12 Plantas de tomate (6 por cama en x mundo = 1.2, 2.6, 4.0, 5.4, 6.8, 8.2 -> x rel = -3.8..+3.2)
  // Usamos InstancedMesh para tutores, tallos, 72 hojas y 36 frutos rojos (<200 draw calls)
  const relXList = [-3.8, -2.4, -1.0, 0.4, 1.8, 3.2];
  const relZList = [-1.8, 1.8];

  const stakeInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.035, 0.035, 1.65, 6),
    new THREE.MeshLambertMaterial({ color: 0x92400e }),
    12
  );
  const stemInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.05, 0.07, 1.35, 8),
    new THREE.MeshLambertMaterial({ color: 0x166534 }),
    12
  );
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x2f9e44 });
  const leafGeo = new THREE.ConeGeometry(0.32, 0.65, 6);
  leafGeo.rotateX(Math.PI / 2);
  leafGeo.scale(1.0, 0.28, 1.0);
  const leavesInst = new THREE.InstancedMesh(leafGeo, leafMat, 72);

  const fruitInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.1, 10, 10),
    new THREE.MeshLambertMaterial({ color: 0xef4444 }),
    36
  );

  group.add(stakeInst, stemInst, leavesInst, fruitInst);

  const plantCoords = [];
  let pIdx = 0, fIdx = 0;
  relZList.forEach(zRel => {
    relXList.forEach(xRel => {
      plantCoords.push({ x: xRel, z: zRel });

      // Tutor de madera
      _dummyObj.position.set(xRel - 0.14, 1.25, zRel - 0.1);
      _dummyObj.rotation.set(0, 0, 0);
      _dummyObj.scale.set(1, 1, 1);
      _dummyObj.updateMatrix();
      stakeInst.setMatrixAt(pIdx, _dummyObj.matrix);

      // Tallo
      _dummyObj.position.set(xRel, 1.15, zRel);
      _dummyObj.updateMatrix();
      stemInst.setMatrixAt(pIdx, _dummyObj.matrix);

      // 3 Tomates por planta
      for (let k = 0; k < 3; k++) {
        const ang = (k * Math.PI * 2) / 3 + 0.4;
        _dummyObj.position.set(xRel + Math.cos(ang) * 0.2, 1.05 + k * 0.18, zRel + Math.sin(ang) * 0.2);
        _dummyObj.scale.set(1, 1, 1);
        _dummyObj.updateMatrix();
        fruitInst.setMatrixAt(fIdx++, _dummyObj.matrix);
      }
      pIdx++;
    });
  });
  stakeInst.instanceMatrix.needsUpdate = true;
  stemInst.instanceMatrix.needsUpdate = true;
  fruitInst.instanceMatrix.needsUpdate = true;

  makeMarker("④", "Invernadero y Goteo", "invernadero", new THREE.Vector3(LAYOUT.invernadero[0] + 1.5, 4.4, 0));

  let currentDroop = -1.0;
  let wetRadiusScale = -1.0;
  const currentLeafColor = new THREE.Color(0x2f9e44);

  function update(s, dt, now) {
    // Color de la tierra interpolado entre seco #a47148 y húmedo #3b2a1a
    const humRatio = Math.max(0, Math.min(1, s.humedad_suelo_pct / 100.0));
    _tmpColorA.setHex(0xa47148).lerp(_tmpColorB.setHex(0x3b2a1a), humRatio);
    soilMat.color.copy(_tmpColorA);

    // Estado fisiológico de las plantas según la tabla de la Sección 6.5
    let targetDroop = 0.05;
    if (s.humedad_suelo_pct < 20.0) {
      targetDroop = 0.62; // Marchitas
      _tmpColorB.setHex(0x9ca34a);
    } else if (s.humedad_suelo_pct < 40.0) {
      targetDroop = 0.26; // Estrés leve
      _tmpColorB.setHex(0x65a30d);
    } else if (s.humedad_suelo_pct <= 85.0) {
      targetDroop = 0.04; // Sanas y erguidas
      _tmpColorB.setHex(0x2f9e44);
    } else {
      targetDroop = 0.18; // Exceso de agua
      _tmpColorB.setHex(0xa3b18a);
    }

    currentLeafColor.lerp(_tmpColorB, 0.08);
    leafMat.color.copy(currentLeafColor);

    // Charco translúcido si humedad > 85%
    const targetPuddle = s.humedad_suelo_pct > 85.0 ? Math.min(0.55, (s.humedad_suelo_pct - 85.0) / 25.0) : 0.0;
    puddleMat.opacity += (targetPuddle - puddleMat.opacity) * 0.08;

    const isIrrigating = s.bomba_activa && s.valvula_angulo > 0;
    const targetWet = isIrrigating ? 1.15 : (0.3 + humRatio * 0.6);
    wetRingMat.opacity = 0.18 + humRatio * 0.45;

    // Solo recalcular matrices de las 72 hojas y 12 bulbos húmedos cuando cambia su inclinación o radio
    const droopDiff = Math.abs(targetDroop - currentDroop);
    const wetDiff = Math.abs(targetWet - wetRadiusScale);
    if (droopDiff > 0.002 || wetDiff > 0.003) {
      currentDroop = currentDroop < 0 ? targetDroop : currentDroop + (targetDroop - currentDroop) * 0.12;
      wetRadiusScale = wetRadiusScale < 0 ? targetWet : wetRadiusScale + (targetWet - wetRadiusScale) * 0.15;

      let lIdx = 0;
      for (let i = 0; i < 12; i++) {
        const pc = plantCoords[i];
        _dummyObj.position.set(pc.x, 0.565, pc.z);
        _dummyObj.rotation.set(0, 0, 0);
        _dummyObj.scale.set(wetRadiusScale, 1, wetRadiusScale);
        _dummyObj.updateMatrix();
        wetRingsInst.setMatrixAt(i, _dummyObj.matrix);

        for (let j = 0; j < 6; j++) {
          const tier = j < 3 ? 0 : 1;
          const yaw = (j * Math.PI * 2) / 3 + tier * 0.5;
          const yHeight = tier === 0 ? 1.25 : 1.62;
          const rDist = tier === 0 ? 0.26 : 0.2;
          _dummyObj.position.set(
            pc.x + Math.cos(yaw) * rDist,
            yHeight,
            pc.z + Math.sin(yaw) * rDist
          );
          _dummyObj.rotation.set(currentDroop, -yaw + Math.PI / 2, 0);
          const sc = tier === 0 ? 1.05 : 0.85;
          _dummyObj.scale.set(sc, sc, sc);
          _dummyObj.updateMatrix();
          leavesInst.setMatrixAt(lIdx++, _dummyObj.matrix);
        }
      }
      wetRingsInst.instanceMatrix.needsUpdate = true;
      leavesInst.instanceMatrix.needsUpdate = true;
    }
  }

  registrarComponente("invernadero", group, update, "invernadero");
  return { group, update };
}

// FASE 5A: SENSORES FÍSICOS (Suelo GPIO 34, DHT22 GPIO 4, LDR GPIO 35) (Sección 6.6)
function buildSensores() {
  // 1. Sensor de humedad de suelo capacitivo en (-1.9, 0.5, 1.8) relativo al invernadero -> mundo (3.1, 0.5, 1.8)
  const grpSuelo = new THREE.Group();
  grpSuelo.position.set(3.1, 0.5, 1.8);
  scene.add(grpSuelo);

  // Horquilla negra clavada en la tierra + pistas doradas capacitivas + cabezal PCB con chip TL555I y conector JST
  const forkMat = crearMat3D({ color: 0x111827, roughness: 0.4 });
  const goldTraceMat = crearMat3D({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 });
  [-0.08, 0.08].forEach(xProng => {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.65, 0.03), forkMat);
    prong.position.set(xProng, 0.15, 0);
    grpSuelo.add(prong);
    const trace = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.56, 0.035), goldTraceMat);
    trace.position.set(xProng, 0.15, 0);
    grpSuelo.add(trace);
  });

  // Cabezal con serigrafía técnica blanca "CAPACITIVE SOIL MOISTURE v1.2"
  const probeHeadTex = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#166534";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 13px 'JetBrains Mono', monospace";
    ctx.fillText("CAPACITIVE SOIL", 12, 24);
    ctx.font = "11px 'JetBrains Mono', monospace";
    ctx.fillText("MOISTURE v1.2", 20, 42);
    ctx.fillStyle = "#fef08a";
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.fillText("VCC GND AOUT", 18, h - 14);
  }, 160, 140);

  const probeHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.28, 0.05),
    crearMat3D({ map: probeHeadTex.tex, roughness: 0.35 })
  );
  probeHead.position.set(0, 0.55, 0);
  grpSuelo.add(probeHead);

  const tl555Chip = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.09, 0.03),
    crearMat3D({ color: 0x0f172a })
  );
  tl555Chip.position.set(0, 0.54, 0.035);
  grpSuelo.add(tl555Chip);

  const jstHeader = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.08, 0.06),
    crearMat3D({ color: 0xf8fafc })
  );
  jstHeader.position.set(0, 0.69, 0.02);
  grpSuelo.add(jstHeader);

  // 3 Cables JST que salen de la sonda (Rojo VCC, Negro GND, Amarillo AOUT)
  const jstWireColors = [0xef4444, 0x0f172a, 0xfacc15];
  [-0.035, 0.0, 0.035].forEach((xOff, idx) => {
    const jstWire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.16, 6),
      crearMat3D({ color: jstWireColors[idx] })
    );
    jstWire.position.set(xOff, 0.80, 0.02);
    grpSuelo.add(jstWire);
  });

  // Mini barra vertical 0-100% junto a la sonda con marcas en 40% y 70%
  const gaugeBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 1.0, 0.04),
    crearMat3D({ color: 0x1e293b })
  );
  gaugeBack.position.set(0.34, 0.52, 0);
  grpSuelo.add(gaugeBack);

  const gaugeFillMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const gaugeFill = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.96, 0.05), gaugeFillMat);
  gaugeFill.position.set(0.34, 0.52, 0.01);
  gaugeFill.userData.dynamic = true;
  grpSuelo.add(gaugeFill);

  // Líneas de umbral 40% (ámbar) y 70% (verde)
  const mark40 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.06), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  mark40.position.set(0.34, 0.04 + 0.96 * 0.4, 0.01);
  const mark70 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.06), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
  mark70.position.set(0.34, 0.04 + 0.96 * 0.7, 0.01);
  grpSuelo.add(mark40, mark70);

  makeMarker("⑤", "Sonda Suelo GPIO 34", "suelo", new THREE.Vector3(3.1, 1.85, 1.8));

  function updateSuelo(s) {
    const ratio = Math.max(0.03, s.humedad_suelo_pct / 100.0);
    gaugeFill.scale.y = ratio;
    gaugeFill.position.y = 0.04 + (0.96 * ratio) / 2;
    gaugeFillMat.color.setHex(s.humedad_suelo_pct < 40 ? 0xf59e0b : 0x22c55e);
  }
  registrarComponente("suelo", grpSuelo, updateSuelo, "suelo");

  // 2. Sensor DHT22 (GPIO 4) en mástil central del invernadero (5, 0, 0) a 3 u de altura + LDR (GPIO 35) en (0.6, 0, 4.8)
  const grpClima = new THREE.Group();
  scene.add(grpClima);

  // Mástil del DHT22 en (5.0, 0, 0)
  const dhtMast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.06, 3.0, 12),
    crearMat3D({ color: 0x64748b, metalness: 0.6 })
  );
  dhtMast.position.set(5.0, 1.5, 0);
  grpClima.add(dhtMast);

  // Abrigo meteorológico (platos blancos apilados) + DHT22 con rejilla ranurada de ventilación
  const shieldMat = crearMat3D({ color: 0xf8fafc, roughness: 0.3 });
  for (let i = 0; i < 4; i++) {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.04, 20), shieldMat);
    plate.position.set(5.0, 2.75 + i * 0.09, 0);
    grpClima.add(plate);
  }

  // Rejilla ranurada auténtica del sensor DHT22 (Aosong AM2302)
  const dhtGrilleTex = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.fillStyle = "#94a3b8";
    // Ranuras horizontales de ventilación
    for (let y = 18; y < h - 30; y += 14) {
      ctx.beginPath();
      ctx.roundRect(14, y, w - 28, 6, 3);
      ctx.fill();
    }
    ctx.fillStyle = "#0284c7";
    ctx.font = "bold 13px 'JetBrains Mono', monospace";
    ctx.fillText("DHT22", 18, h - 10);
  }, 128, 160);

  const dhtBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.38, 0.14),
    crearMat3D({ map: dhtGrilleTex.tex, roughness: 0.3 })
  );
  dhtBody.position.set(5.0, 2.88, 0.18);
  grpClima.add(dhtBody);

  // Mástil exterior del LDR en LAYOUT.ldr = (0.6, 0, 4.8) de 4 u de alto
  const ldrMast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.07, 4.0, 12),
    crearMat3D({ color: 0x475569, metalness: 0.6 })
  );
  ldrMast.position.set(LAYOUT.ldr[0], 2.0, LAYOUT.ldr[2]);
  ldrMast.castShadow = true;
  grpClima.add(ldrMast);

  const ldrPcb = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.06, 0.34),
    crearMat3D({ color: 0x1d4ed8, roughness: 0.35 })
  );
  ldrPcb.position.set(LAYOUT.ldr[0], 4.02, LAYOUT.ldr[2]);
  grpClima.add(ldrPcb);

  // Chip comparador LM393 + trimmer azul multivuelta en el módulo LDR
  const lm393 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.10), crearMat3D({ color: 0x0f172a }));
  lm393.position.set(LAYOUT.ldr[0] - 0.1, 4.06, LAYOUT.ldr[2]);
  const trimmer = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.10), crearMat3D({ color: 0x0284c7 }));
  trimmer.position.set(LAYOUT.ldr[0] + 0.11, 4.06, LAYOUT.ldr[2] - 0.05);
  grpClima.add(lm393, trimmer);

  // Pastilla fotorresistora LDR con pista serpentina CdS (Sulfuro de Cadmio)
  const ldrTex = makeCanvasTexture((ctx, w, h) => {
    const cx = w / 2, cy = h / 2, r = w * 0.44;
    ctx.fillStyle = "#d97706";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Pista serpentina plateada/oscura
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = -3; i <= 3; i++) {
      const y = cy + i * 11;
      const xSpan = Math.sqrt(Math.max(0, r * r * 0.7 - (y - cy) * (y - cy)));
      if (i % 2 === 0) {
        ctx.moveTo(cx - xSpan, y);
        ctx.lineTo(cx + xSpan, y);
      } else {
        ctx.moveTo(cx + xSpan, y);
        ctx.lineTo(cx - xSpan, y);
      }
    }
    ctx.stroke();
  }, 128, 128);

  const ldrCell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.05, 16),
    crearMat3D({ map: ldrTex.tex, color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.35 })
  );
  ldrCell.position.set(LAYOUT.ldr[0], 4.07, LAYOUT.ldr[2] + 0.06);
  grpClima.add(ldrCell);

  // Cono de luz solar que desciende sobre el LDR (opacidad proporcional a radiacion_pct)
  const lightConeMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const lightCone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.2, 20, 1, true), lightConeMat);
  lightCone.position.set(LAYOUT.ldr[0], 5.6, LAYOUT.ldr[2]);
  grpClima.add(lightCone);

  makeMarker("⑥", "Clima DHT22 / LDR", "clima", new THREE.Vector3(LAYOUT.ldr[0], 4.65, LAYOUT.ldr[2]));

  function updateClima(s) {
    const rNorm = s.radiacion_pct / 100.0;
    lightConeMat.opacity = 0.04 + rNorm * 0.26;
    ldrCell.material.emissiveIntensity = 0.1 + rNorm * 0.8;
  }

  registrarComponente("clima", grpClima, updateClima, "clima");
  COMPONENTES["ldr"] = COMPONENTES["clima"];
  return { grpSuelo, grpClima };
}

// FASE 5B: (E) GABINETE DE CONTROL ESP32 (Escala Ampliada x8), PROTOBOARD, RELÉ Y LEDS (Sección 6.7)
let cabinetBoxMatRef = null;
function buildGabinete() {
  const group = new THREE.Group();
  group.position.set(...LAYOUT.gabinete); // (-5, 0, 6) mirando a +Z
  scene.add(group);

  // Base de hormigón + poste de soporte (parte inferior del gabinete a y = 1.2)
  const postPad = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.18, 1.2),
    crearMat3D({ color: 0x64748b, roughness: 0.85 })
  );
  postPad.position.y = 0.09;
  group.add(postPad);

  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.18, 1.2, 16),
    crearMat3D({ color: 0x475569, metalness: 0.5 })
  );
  post.position.y = 0.6;
  post.castShadow = true;
  group.add(post);

  // Caja del gabinete 3.2 x 2.4 x 0.8 (centro en y = 2.4)
  const cabCenterY = 2.4;
  cabinetBoxMatRef = crearMat3D({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.25 });
  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 0.1), cabinetBoxMatRef);
  backPlate.position.set(0, cabCenterY, -0.35);
  backPlate.castShadow = true;
  group.add(backPlate);

  // Paredes laterales, techo con visera cortagotas NEMA, piso y riel DIN metálico interno
  const topWall = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.08, 0.92), cabinetBoxMatRef);
  topWall.position.set(0, cabCenterY + 1.16, 0.05);
  const botWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.8), cabinetBoxMatRef);
  botWall.position.set(0, cabCenterY - 1.16, 0);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 0.8), cabinetBoxMatRef);
  leftWall.position.set(-1.56, cabCenterY, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 0.8), cabinetBoxMatRef);
  rightWall.position.set(1.56, cabCenterY, 0);
  const dinRail = new THREE.Mesh(
    new THREE.BoxGeometry(2.9, 0.18, 0.04),
    crearMat3D({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 })
  );
  dinRail.position.set(0, cabCenterY - 0.08, -0.27);
  group.add(topWall, botWall, leftWall, rightWall, dinRail);

  // Distintivo interno "ESCALA AMPLIADA x8"
  const badgeTexObj = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 24px 'JetBrains Mono', monospace";
    ctx.fillText("ESCALA AMPLIADA ×8", 18, 36);
  }, 300, 54);
  const scaleBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.22),
    new THREE.MeshBasicMaterial({ map: badgeTexObj.tex })
  );
  scaleBadge.position.set(0, cabCenterY + 0.96, -0.28);
  group.add(scaleBadge);

  // 1. ESP32 DevKit V1 (izquierda interior: x = -0.95, y = 2.35)
  const espSub = new THREE.Group();
  espSub.position.set(-0.95, cabCenterY - 0.05, -0.18);
  group.add(espSub);

  const espPcbTex = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#0b0f19";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    // Serigrafía de pines y modelo
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "bold 13px 'JetBrains Mono', monospace";
    ctx.fillText("3V3 EN VP VN D34 D35 D32 D33 D25 D26 D27 D14 D12 GND", 12, h - 42);
    ctx.fillText("GND D23 D22 TX RX D21 D19 D18 D5 D4 D2 D15 D0 5V", 12, h - 26);

    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 20px 'JetBrains Mono', monospace";
    ctx.fillText("ESP32 DevKit V1", 38, h - 8);
  }, 256, 384);

  const espPcb = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 1.55, 0.06),
    crearMat3D({ map: espPcbTex.tex, roughness: 0.4 })
  );
  espSub.add(espPcb);

  // Antena PCB Wi-Fi en meandro de cobre en el borde superior
  const pcbAntennaTex = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#0b0f19";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 5;
    // Meandro de cobre de la antena invertida F
    ctx.beginPath();
    ctx.moveTo(8, h - 6);
    ctx.lineTo(8, 8);
    ctx.lineTo(w - 8, 8);
    ctx.lineTo(w - 8, h - 6);
    for (let x = 20; x < w - 20; x += 16) {
      ctx.moveTo(x, 8);
      ctx.lineTo(x, h - 10);
    }
    ctx.stroke();
  }, 128, 64);
  const pcbAntenna = new THREE.Mesh(
    new THREE.PlaneGeometry(0.58, 0.22),
    new THREE.MeshBasicMaterial({ map: pcbAntennaTex.tex })
  );
  pcbAntenna.position.set(0, 0.65, 0.035);
  espSub.add(pcbAntenna);

  // Módulo blindado metálico ESP-WROOM-32 con grabado láser
  const wroomTex = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, w - 6, h - 6);

    ctx.fillStyle = "#1e293b";
    ctx.font = "bold 15px 'JetBrains Mono', monospace";
    ctx.fillText("Espressif", 16, 26);
    ctx.font = "bold 17px 'JetBrains Mono', monospace";
    ctx.fillText("ESP-WROOM-32", 12, 48);
    ctx.font = "9px 'JetBrains Mono', monospace";
    ctx.fillText("CE 0700 FCC ID: 2AC7Z", 8, 68);
    ctx.fillText("KCC-CRM-es5-ESP32", 8, 82);
  }, 160, 180);

  const wroomShield = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.68, 0.08),
    crearMat3D({ map: wroomTex.tex, metalness: 0.85, roughness: 0.25 })
  );
  wroomShield.position.set(0, 0.26, 0.05);
  espSub.add(wroomShield);

  const usbPort = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.16, 0.1),
    crearMat3D({ color: 0xcbd5e1, metalness: 0.9 })
  );
  usbPort.position.set(0, -0.74, 0.04);
  espSub.add(usbPort);

  // LEDs SMD integrados en el ESP32: Power 3V3 (rojo) y Status GPIO 2 (azul)
  const smdPowerLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.03, 0.02),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  smdPowerLed.position.set(-0.16, -0.66, 0.04);
  const smdStatusLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, 0.03, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x3b82f6 })
  );
  smdStatusLed.position.set(0.16, -0.66, 0.04);
  espSub.add(smdPowerLed, smdStatusLed);

  // Antena PCB Wi-Fi en meandro + chips CP2102, AMS1117 y botones EN / BOOT
  const icMat = crearMat3D({ color: 0x1e293b, roughness: 0.35 });
  const cp2102 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.05), icMat);
  cp2102.position.set(0, -0.36, 0.04);
  const ams1117 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.05), icMat);
  ams1117.position.set(-0.18, -0.15, 0.04);
  const btnEn = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.05), crearMat3D({ color: 0xe2e8f0 }));
  btnEn.position.set(-0.22, -0.58, 0.04);
  const btnBoot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.05), crearMat3D({ color: 0xe2e8f0 }));
  btnBoot.position.set(0.22, -0.58, 0.04);
  espSub.add(cp2102, ams1117, btnEn, btnBoot);

  // 30 Pines dorados (InstancedMesh, 15 por lado)
  const pinsInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.035, 0.035, 0.14),
    crearMat3D({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 }),
    30
  );
  espSub.add(pinsInst);
  let pinIdx = 0;
  [-0.36, 0.36].forEach(xSide => {
    for (let i = 0; i < 15; i++) {
      _dummyObj.position.set(xSide, 0.56 - i * 0.08, 0.04);
      _dummyObj.rotation.set(0, 0, 0);
      _dummyObj.scale.set(1, 1, 1);
      _dummyObj.updateMatrix();
      pinsInst.setMatrixAt(pinIdx++, _dummyObj.matrix);
    }
  });
  pinsInst.instanceMatrix.needsUpdate = true;

  // 2. Protoboard central con Divisor 1kΩ / 2kΩ (ECHO 5V -> 3.33V) y 2 resistencias de 220Ω
  const protoSub = new THREE.Group();
  protoSub.position.set(0.05, cabCenterY - 0.1, -0.18);
  group.add(protoSub);

  const breadboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.78, 1.25, 0.08),
    crearMat3D({ color: 0xf8fafc, roughness: 0.5 })
  );
  protoSub.add(breadboard);

  const resMat1k = crearMat3D({ color: 0xd97706 });
  const resMat2k = crearMat3D({ color: 0x0284c7 });
  const resMat220 = crearMat3D({ color: 0xb45309 });
  [
    { y:  0.35, mat: resMat1k },
    { y:  0.12, mat: resMat2k },
    { y: -0.18, mat: resMat220 },
    { y: -0.40, mat: resMat220 }
  ].forEach(r => {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.28, 12), r.mat);
    body.rotation.z = Math.PI / 2;
    body.position.set(0, r.y, 0.07);
    protoSub.add(body);
  });

  // 3. Módulo Relé 5V Optoacoplado (derecha interior: x = 0.98)
  const relaySub = new THREE.Group();
  relaySub.position.set(0.98, cabCenterY - 0.1, -0.18);
  group.add(relaySub);

  const relayPcb = new THREE.Mesh(
    new THREE.BoxGeometry(0.78, 1.15, 0.06),
    crearMat3D({ color: 0x1e40af })
  );
  relaySub.add(relayPcb);

  const songleBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.65, 0.42),
    crearMat3D({ color: 0x2563eb, roughness: 0.3 })
  );
  songleBox.position.set(0, 0.08, 0.22);
  songleBox.userData.dynamic = true;
  relaySub.add(songleBox);

  const termBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.24, 0.26),
    crearMat3D({ color: 0x16a34a })
  );
  termBlock.position.set(0, 0.5, 0.14);
  relaySub.add(termBlock);

  const relayLedMat = new THREE.MeshBasicMaterial({ color: 0x450a0a });
  const relayLed = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), relayLedMat);
  relayLed.position.set(-0.22, -0.42, 0.08);
  relaySub.add(relayLed);

  // Puerta abierta 110° a la izquierda con Pantalla OLED/LCD de Estado y Pilotos LED Verde (GPIO 19) y Rojo (GPIO 21)
  const doorGroup = new THREE.Group();
  doorGroup.position.set(-1.56, cabCenterY, 0.4);
  doorGroup.rotation.y = -Math.PI * 0.61; // abierta 110° hacia la izquierda
  group.add(doorGroup);

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.32, 0.06), cabinetBoxMatRef);
  doorPanel.position.set(0.82, 0, 0);
  doorGroup.add(doorPanel);

  // Pantalla de estado en la puerta (se redibuja cada 0.5 s)
  const lcdCanvasObj = makeCanvasTexture((ctx, w, h) => {
    ctx.fillStyle = "#042f2e";
    ctx.fillRect(0, 0, w, h);
  }, 256, 128);
  const lcdScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.25, 0.62),
    new THREE.MeshBasicMaterial({ map: lcdCanvasObj.tex })
  );
  lcdScreen.position.set(0.82, 0.48, 0.04);
  doorGroup.add(lcdScreen);

  // Pilotos LED grandes en la puerta (Verde GPIO 19 y Rojo GPIO 21) con halos aditivos (sin PointLights costosos)
  const ledGreenMat = crearMat3D({ color: 0x064e3b, emissive: 0x10b981, emissiveIntensity: 0.1 });
  const ledGreenPilot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), ledGreenMat);
  ledGreenPilot.position.set(0.52, -0.45, 0.06);
  doorGroup.add(ledGreenPilot);

  const greenHaloMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.0, depthWrite: false });
  const greenHalo = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 14), greenHaloMat);
  greenHalo.position.copy(ledGreenPilot.position);
  doorGroup.add(greenHalo);

  const ledRedMat = crearMat3D({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 0.1 });
  const ledRedPilot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), ledRedMat);
  ledRedPilot.position.set(1.12, -0.45, 0.06);
  doorGroup.add(ledRedPilot);

  const redHaloMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.0, depthWrite: false });
  const redHalo = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 14), redHaloMat);
  redHalo.position.copy(ledRedPilot.position);
  doorGroup.add(redHalo);

  makeMarker("⑦", "Gabinete ESP32 (×8)", "gabinete", new THREE.Vector3(LAYOUT.gabinete[0], 4.05, LAYOUT.gabinete[2]));

  let lcdTimer = 0.5;
  let lastLcdKey = "";
  let prevBombaClick = false;
  let clickAnim = 0;

  function update(s, dt, now) {
    // Clic visual del relé al conmutar
    if (prevBombaClick !== s.bomba_activa) {
      prevBombaClick = s.bomba_activa;
      clickAnim = 1.0;
    }
    if (clickAnim > 0) {
      clickAnim = Math.max(0, clickAnim - dt * 5.0);
      const sc = 1.0 + Math.sin(clickAnim * Math.PI) * 0.06;
      songleBox.scale.set(sc, sc, sc);
    }

    relayLedMat.color.setHex(s.bomba_activa ? 0x22c55e : 0x450a0a);
    smdStatusLed.material.color.setHex(s.bomba_activa ? 0x38bdf8 : 0x0f2a4a);

    // LED Verde GPIO 19 (Bomba activa)
    if (s.bomba_activa) {
      ledGreenMat.emissiveIntensity = 1.8;
      greenHaloMat.opacity = 0.38;
    } else {
      ledGreenMat.emissiveIntensity = 0.08;
      greenHaloMat.opacity = 0.0;
    }

    // LED Rojo GPIO 21 (Alerta tanque bajo, parpadeo a 2 Hz)
    if (s.alerta_nivel_critico) {
      const blink = 0.9 + Math.sin(now * 0.0125) * 0.85;
      ledRedMat.emissiveIntensity = blink;
      redHaloMat.opacity = blink * 0.32;
    } else {
      ledRedMat.emissiveIntensity = 0.08;
      redHaloMat.opacity = 0.0;
    }

    // Redibujar pantalla LCD cada 0.5 s solo si el texto cambió (evita gl.texSubImage2D innecesario)
    lcdTimer += dt;
    if (lcdTimer >= 0.5) {
      lcdTimer = 0;
      let fsmTxt = "EN ESPERA";
      if (s.tanque_bloqueado) fsmTxt = "BLOQUEO TANQUE";
      else if (s.bomba_activa && s.valvula_angulo >= 90) fsmTxt = "REGANDO 90°";
      else if (s.bomba_activa) fsmTxt = `REGANDO ${s.valvula_angulo}°`;

      const sFloor = s.humedad_suelo_pct.toFixed(0);
      const tFloor = s.nivel_tanque_pct.toFixed(0);
      const lcdKey = `${s.modo_operacion}|${fsmTxt}|${sFloor}|${tFloor}|${s.tanque_bloqueado ? 1 : 0}`;
      if (lcdKey !== lastLcdKey) {
        lastLcdKey = lcdKey;
        const ctx = lcdCanvasObj.ctx;
        ctx.fillStyle = "#062c2b";
        ctx.fillRect(0, 0, 256, 128);
        ctx.strokeStyle = "#10b981";
        ctx.lineWidth = 4;
        ctx.strokeRect(3, 3, 250, 122);

        ctx.fillStyle = "#34d399";
        ctx.font = "bold 20px 'JetBrains Mono', monospace";
        ctx.fillText(`MODO: ${s.modo_operacion}`, 14, 34);
        ctx.fillStyle = s.tanque_bloqueado ? "#fb7185" : "#38bdf8";
        ctx.font = "bold 22px 'JetBrains Mono', monospace";
        ctx.fillText(fsmTxt, 14, 68);
        ctx.fillStyle = "#e2e8f0";
        ctx.font = "18px 'JetBrains Mono', monospace";
        ctx.fillText(`Suelo:${sFloor}% Tanque:${tFloor}%`, 14, 104);
        lcdCanvasObj.tex.needsUpdate = true;
      }
    }
  }

  registrarComponente("gabinete", group, update, "gabinete");
  return { group, update };
}

// FASE 6: CABLEADO POR CANALETA Y PULSOS DE INFORMACIÓN (Sección 6.8)
let wiresGroupRef = null;
const wires = {};
function buildCableado() {
  const group = new THREE.Group();
  scene.add(group);
  wiresGroupRef = group;

  // Los puntos van SIEMPRE desde el componente hacia el Gabinete ESP32 (-5, 1.5, 6),
  // de modo que emit(false) = sensor -> ESP32 y emit(true) = ESP32 -> actuador.
  wires.suelo = makeWire([
    [3.1, 0.9, 1.8],
    [3.1, 0.12, 4.8],
    [-5.0, 0.12, 4.8],
    [-5.0, 0.12, 5.7],
    [-5.6, 1.8, 5.7]
  ], COLORS.suelo);

  wires.ldr = makeWire([
    [0.6, 3.9, 4.8],
    [0.6, 0.14, 4.8],
    [-5.0, 0.14, 4.8],
    [-5.4, 1.8, 5.7]
  ], COLORS.ldr);

  wires.dht = makeWire([
    [5.0, 2.8, 0.0],
    [5.0, 0.14, 0.0],
    [5.0, 0.14, 4.8],
    [-5.0, 0.14, 4.8],
    [-5.2, 1.8, 5.7]
  ], COLORS.dht);

  wires.trig = makeWire([
    [-13.0, 4.5, 0.0],
    [-13.0, 0.14, 0.0],
    [-13.0, 0.14, 4.8],
    [-5.0, 0.14, 4.8],
    [-5.8, 1.8, 5.7]
  ], COLORS.trig);

  wires.echo = makeWire([
    [-12.8, 4.5, 0.15],
    [-12.8, 0.16, 0.15],
    [-12.8, 0.16, 4.8],
    [-4.9, 0.16, 4.8],
    [-4.9, 1.8, 5.7]
  ], COLORS.echo);

  wires.servo = makeWire([
    [-5.0, 1.15, 0.0],
    [-5.0, 0.15, 0.0],
    [-5.0, 0.15, 5.7],
    [-4.7, 1.8, 5.7]
  ], COLORS.servo);

  wires.rele = makeWire([
    [-4.05, 2.2, 5.8],
    [-4.5, 2.2, 5.8],
    [-5.5, 2.2, 5.8]
  ], COLORS.rele);

  // Cable grueso de potencia desde el borne NO/COM del relé hasta la bomba
  wires.bombaPower = makeWire([
    [-8.5, 0.6, 0.0],
    [-8.5, 0.15, 0.0],
    [-8.5, 0.15, 4.8],
    [-4.1, 0.15, 4.8],
    [-4.1, 2.5, 5.7]
  ], 0xef4444, 0.052);

  const wireList = Object.values(wires);
  wireList.forEach(w => group.add(w.mesh));

  let readCycleTimer = 0;
  let echoDelayTimer = -1;
  let actPulseTimer = 0;

  function update(s, dt) {
    if (!s.mostrar_cables_3d) return;
    for (let i = 0; i < wireList.length; i++) {
      wireList[i].update(dt);
    }

    // Cada 2.0 s: lectura de todos los sensores hacia el ESP32 (sin crear setTimeout en el bucle)
    readCycleTimer += dt;
    if (readCycleTimer >= 2.0) {
      readCycleTimer = 0;
      wires.trig.emit(true); // ESP32 envía pulso TRIG al HC-SR04
      echoDelayTimer = 0.22;
    }

    if (echoDelayTimer > 0) {
      echoDelayTimer -= dt;
      if (echoDelayTimer <= 0) {
        echoDelayTimer = -1;
        wires.echo.emit(false);
        wires.suelo.emit(false);
        wires.ldr.emit(false);
        wires.dht.emit(false);
      }
    }

    // Mientras la bomba o el servo estén activos, pulso periódico de orden
    actPulseTimer += dt;
    if (actPulseTimer >= 1.1) {
      actPulseTimer = 0;
      if (s.bomba_activa) {
        wires.rele.emit(true);
        wires.bombaPower.emit(true);
      }
      if (s.valvula_angulo > 0) {
        wires.servo.emit(true);
      }
    }
  }

  return { group, update };
}

function detectarCambiosPulsos() {
  if (!wires.rele || !wires.servo) return;
  if (prevEstadoPulsos.bomba !== state.bomba_activa) {
    wires.rele.emit(true);
    if (state.bomba_activa) wires.bombaPower.emit(true);
  }
  if (prevEstadoPulsos.servo !== state.valvula_angulo) {
    wires.servo.emit(true);
  }
  prevEstadoPulsos.bomba = state.bomba_activa;
  prevEstadoPulsos.servo = state.valvula_angulo;
}

// Construir toda la escena
const entornoObj     = buildEntorno();
const estanqueObj    = buildEstanque();
const bombaObj       = buildBomba();
const valvulaObj     = buildValvula();
const tuberiasObj    = buildTuberias();
const invernaderoObj = buildInvernadero();
const sensoresObj    = buildSensores();
const gabineteObj    = buildGabinete();
const cableadoObj    = buildCableado();

// Congelar matrices de todos los objetos estáticos para ahorrar cálculo de Matrix4 por frame
(function congelarMatricesEstaticas() {
  scene.updateMatrixWorld(true);
  function hasDynamicAncestor(obj) {
    let p = obj;
    while (p) {
      if (p.userData && p.userData.dynamic) return true;
      p = p.parent;
    }
    return false;
  }
  scene.traverse(obj => {
    if (obj !== scene && !hasDynamicAncestor(obj)) {
      obj.matrixAutoUpdate = false;
    }
  });
})();

// =========================================================================
// 3.6 CÁMARAS CON EASING (Sección 8.5), INTERACCIÓN, RAYOS X Y RECORRIDO GUIADO
// =========================================================================
const cameraViews = {
  overview:    { pos: new THREE.Vector3(-2, 16, 26),    target: new THREE.Vector3(-2, 1.5, 1) },
  estanque:    { pos: new THREE.Vector3(-10, 5, 8.5),   target: new THREE.Vector3(-13, 2.5, 0) },
  tanque:      { pos: new THREE.Vector3(-10, 5, 8.5),   target: new THREE.Vector3(-13, 2.5, 0) },
  bomba:       { pos: new THREE.Vector3(-7, 3, 5.2),    target: new THREE.Vector3(-8.5, 0.8, 0) },
  valvula:     { pos: new THREE.Vector3(-4, 2.6, 3.8),  target: new THREE.Vector3(-5, 0.8, 0) },
  invernadero: { pos: new THREE.Vector3(5, 7, 12.5),    target: new THREE.Vector3(5, 1.2, 0) },
  suelo:       { pos: new THREE.Vector3(3.5, 2.2, 5.0), target: new THREE.Vector3(3.1, 0.6, 1.8) },
  clima:       { pos: new THREE.Vector3(2.8, 5.2, 9.2), target: new THREE.Vector3(2.8, 3.0, 2.4) },
  ldr:         { pos: new THREE.Vector3(2.8, 5.2, 9.2), target: new THREE.Vector3(2.8, 3.0, 2.4) },
  gabinete:    { pos: new THREE.Vector3(-5, 3.0, 10.5), target: new THREE.Vector3(-5, 2.4, 6) },
  esp32:       { pos: new THREE.Vector3(-5, 3.0, 10.5), target: new THREE.Vector3(-5, 2.4, 6) }
};

const camAnim = {
  active: false,
  t: 0,
  duration: 0.9,
  startPos: new THREE.Vector3(),
  startTarget: new THREE.Vector3(),
  endPos: new THREE.Vector3(),
  endTarget: new THREE.Vector3()
};

function setCameraView(viewKey, btnEl) {
  const normalized = viewKey === "tanque" ? "estanque" : (viewKey === "esp32" ? "gabinete" : viewKey);
  document.querySelectorAll("#nav-cameras-3d .cam-btn").forEach(b => {
    b.classList.toggle("active", b.getAttribute("data-cam") === normalized);
  });
  if (btnEl) btnEl.classList.add("active");

  const v = cameraViews[viewKey] || cameraViews[normalized];
  if (!v) return;
  camAnim.startPos.copy(camera.position);
  camAnim.startTarget.copy(controls.target);
  camAnim.endPos.copy(v.pos);
  camAnim.endTarget.copy(v.target);
  camAnim.t = 0;
  camAnim.active = true;

  if (normalized === "overview") {
    atenuarRestoComponentes(null);
  }
}

function atenuarRestoComponentes(activeIds) {
  const list = activeIds ? (Array.isArray(activeIds) ? activeIds : [activeIds]) : null;
  Object.values(COMPONENTES).forEach(comp => {
    const isFocus = !list || list.includes(comp.id);
    comp.materials.forEach(m => {
      if (isFocus) {
        m.opacity = m.userData.origOpacity;
        m.transparent = m.userData.origTransparent;
      } else {
        m.transparent = true;
        m.opacity = Math.min(m.userData.origOpacity, 0.32);
      }
    });
  });
}

let hoveredCompId = null;
function highlightComponentFromUI(compId) {
  if (hoveredCompId === compId) return;
  hoveredCompId = compId;
  Object.values(COMPONENTES).forEach(comp => {
    const match = compId && (comp.id === compId || (compId === "ldr" && comp.id === "clima"));
    comp.materials.forEach(m => {
      if (m.emissive && m !== tankWallMatRef) {
        if (match) m.emissive.setHex(0x1e3a5f);
        else if (m.userData.origEmissive !== null && m.userData.origEmissive !== undefined) m.emissive.setHex(m.userData.origEmissive);
      }
    });
  });
}

function toggleCalidadGrafica() {
  calidadUltra = !calidadUltra;
  document.body.classList.toggle("perf-fluid", !calidadUltra);
  const pr = calidadUltra ? Math.min(window.devicePixelRatio, 1.35) : 1.0;
  renderer.setPixelRatio(pr);
  renderer.shadowMap.enabled = calidadUltra;
  scene.traverse(obj => {
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach(m => { m.needsUpdate = true; });
      else obj.material.needsUpdate = true;
    }
  });
  if (calidadUltra && sunLightRef && sunLightRef.shadow) {
    sunLightRef.shadow.mapSize.set(1024, 1024);
    renderer.shadowMap.needsUpdate = true;
  }
  const btn = document.getElementById("btn-perf-mode");
  if (btn) {
    btn.classList.toggle("active", !calidadUltra);
    const fpsVal = document.getElementById("fps-counter")?.textContent || "60 FPS";
    btn.innerHTML = `<span>Calidad: ${calidadUltra ? "Ultra" : "Fluido"}</span><span id="fps-counter" style="font-family:'JetBrains Mono',monospace;font-size: 0.75rem;color:#34d399;">${fpsVal}</span>`;
  }
}

function focusComponente(idKey) {
  const ficha = FICHAS_TECNICAS[idKey];
  setCameraView(idKey);
  atenuarRestoComponentes(idKey === "ldr" ? ["clima"] : [idKey]);

  if (ficha) {
    document.getElementById("ficha-pin").textContent = ficha.pin;
    document.getElementById("ficha-titulo").textContent = ficha.titulo;
    document.getElementById("ficha-desc").textContent = ficha.desc;
    document.getElementById("ficha-vcc").textContent = ficha.vcc;
    document.getElementById("ficha-rango").textContent = ficha.rango;
    document.getElementById("ficha-interfaz").textContent = ficha.interfaz;
    document.getElementById("ficha-tecnica-3d").classList.add("open");
  }
}

function cerrarFichaTecnica() {
  document.getElementById("ficha-tecnica-3d").classList.remove("open");
  atenuarRestoComponentes(null);
  setCameraView("overview");
}

function toggleCables3D() {
  state.mostrar_cables_3d = !state.mostrar_cables_3d;
  if (wiresGroupRef) wiresGroupRef.visible = state.mostrar_cables_3d;
  const btn = document.getElementById("btn-cables");
  if (btn) {
    btn.classList.toggle("active", state.mostrar_cables_3d);
    const st = btn.querySelector("span:last-child");
    if (st) st.textContent = state.mostrar_cables_3d ? "ON" : "OFF";
  }
}

function toggleEtiquetas3D() {
  state.mostrar_labels_3d = !state.mostrar_labels_3d;
  document.getElementById("labels-layer").style.display = state.mostrar_labels_3d ? "block" : "none";
  const btn = document.getElementById("btn-etiquetas");
  if (btn) {
    btn.classList.toggle("active", state.mostrar_labels_3d);
    const st = btn.querySelector("span:last-child");
    if (st) st.textContent = state.mostrar_labels_3d ? "ON" : "OFF";
  }
  if (state.mostrar_labels_3d) updateMarkers2D(true);
}

function toggleRayosX() {
  state.rayos_x_3d = !state.rayos_x_3d;
  const btn = document.getElementById("btn-xray");
  if (btn) {
    btn.classList.toggle("active", state.rayos_x_3d);
    const st = btn.querySelector("span:last-child");
    if (st) st.textContent = state.rayos_x_3d ? "ON" : "OFF";
  }
  if (ghCoverMatRef) ghCoverMatRef.opacity = state.rayos_x_3d ? 0.03 : 0.13;
  if (tankWallMatRef) tankWallMatRef.opacity = state.rayos_x_3d ? 0.05 : 0.26;
  if (cabinetBoxMatRef) {
    cabinetBoxMatRef.transparent = state.rayos_x_3d;
    cabinetBoxMatRef.opacity = state.rayos_x_3d ? 0.15 : 1.0;
  }
}

// Raycaster para Hover y Clic en objetos 3D (Sección 8.3)
const raycaster = new THREE.Raycaster();
const mouseNDC = new THREE.Vector2();
const allHitMeshes = [];
Object.values(COMPONENTES).forEach(c => allHitMeshes.push(...c.hits));

const tooltipEl = document.getElementById("hover-tooltip-3d");
let pointerDownPos = { x: 0, y: 0 };

renderer.domElement.addEventListener("pointerdown", e => {
  pointerDownPos.x = e.clientX;
  pointerDownPos.y = e.clientY;
});

let lastRaycastMs = 0;
renderer.domElement.addEventListener("pointermove", e => {
  if (vistaActual !== "3d" || e.buttons !== 0) return;
  const nowMs = performance.now();
  if (nowMs - lastRaycastMs < 48) return;
  lastRaycastMs = nowMs;

  mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouseNDC, camera);
  const intersects = raycaster.intersectObjects(allHitMeshes, false);

  if (intersects.length > 0) {
    const hitObj = (intersects.find(h => h.object.userData.compId !== "invernadero") || intersects[0]).object;
    const compId = hitObj.userData.compId;
    const ficha = FICHAS_TECNICAS[compId];
    renderer.domElement.style.cursor = "pointer";
    highlightComponentFromUI(compId);
    if (ficha) {
      tooltipEl.style.display = "block";
      tooltipEl.style.left = `${e.clientX + 14}px`;
      tooltipEl.style.top = `${e.clientY + 14}px`;
      tooltipEl.innerHTML = `<div style="color:#38bdf8;font-family:'JetBrains Mono',monospace;font-size: 0.75rem;">${ficha.pin}</div><div style="font-weight:700;">${ficha.titulo}</div><div style="color:#34d399;font-size: 0.75rem;">Clic para enfocar y ver ficha técnica</div>`;
    }
  } else {
    renderer.domElement.style.cursor = "grab";
    tooltipEl.style.display = "none";
    highlightComponentFromUI(null);
  }
});

renderer.domElement.addEventListener("pointerup", e => {
  if (vistaActual !== "3d") return;
  const distMoved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (distMoved > 5) return; // Fue arrastre de cámara

  mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouseNDC, camera);
  const intersects = raycaster.intersectObjects(allHitMeshes, false);

  if (intersects.length > 0) {
    const hitObj = (intersects.find(h => h.object.userData.compId !== "invernadero") || intersects[0]).object;
    const compId = hitObj.userData.compId;
    focusComponente(compId);
  }
});

window.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    cerrarFichaTecnica();
    salirTourGuiado();
  }
});

// =========================================================================
// 3.7 RECORRIDO GUIADO DE 7 PASOS (Sección 8.4)
// =========================================================================
const TOUR_STEPS = [
  {
    cam: "overview",
    focus: null,
    escenario: null,
    titulo: "1. Flujo General de Izquierda a Derecha",
    texto: "Así viaja el agua: ① Estanque → ② Bomba → ③ Válvula SG90 → ④ Cultivo por goteo. El ESP32 lo controla todo desde el ⑦ Gabinete frontal."
  },
  {
    cam: "estanque",
    focus: ["estanque"],
    escenario: null,
    titulo: "2. Estanque de 200 cm y Ultrasonido HC-SR04",
    texto: "El HC-SR04 emite ultrasonido y mide el tiempo de eco (ToF). Más distancia = menos agua. El divisor 1 kΩ / 2 kΩ baja el pin ECHO de 5 V a 3.33 V."
  },
  {
    cam: "suelo",
    focus: ["suelo", "invernadero"],
    escenario: "seco",
    titulo: "3. Sonda Capacitiva de Humedad de Suelo (GPIO 34)",
    texto: "La sonda capacitiva (potenciómetro en Wokwi) entra al ADC1 del GPIO 34. Por debajo de 40 % el cultivo necesita agua y se activa el riego."
  },
  {
    cam: "clima",
    focus: ["clima"],
    escenario: null,
    titulo: "4. Variables Climáticas: DHT22 (GPIO 4) y LDR (GPIO 35)",
    texto: "El DHT22 mide temperatura y humedad del aire para calcular el VPD. La fotocelda LDR exterior estima la radiación solar PAR."
  },
  {
    cam: "gabinete",
    focus: ["gabinete"],
    escenario: null,
    titulo: "5. Gabinete de Control ESP32 (Escala Ampliada ×8)",
    texto: "El ESP32 lee los sensores, ejecuta el algoritmo con histéresis 40 % / 70 % y envía la telemetría por Wi-Fi a la App Móvil en Kodular."
  },
  {
    cam: "valvula",
    focus: ["valvula", "bomba", "gabinete"],
    escenario: "severo",
    titulo: "6. Actuación: Relé (GPIO 2) y Válvula SG90 (GPIO 13)",
    texto: "Orden en acción: GPIO 2 activa el relé que enciende la bomba centrífuga. GPIO 13 mueve el servomotor SG90 a 90° por estrés severo."
  },
  {
    cam: "estanque",
    focus: ["estanque", "gabinete"],
    escenario: "critico",
    titulo: "7. Enclavamiento de Seguridad por Tanque Vacío",
    texto: "Seguridad ante todo: si el nivel baja de 15 % (distancia ≥ 170 cm), la bomba se bloquea automáticamente aunque el suelo esté seco."
  }
];

let tourIndex = 0;
function renderPasoTour() {
  const step = TOUR_STEPS[tourIndex];
  document.getElementById("tour-step-badge").textContent = `PASO ${tourIndex + 1} DE ${TOUR_STEPS.length}`;
  document.getElementById("tour-step-title").textContent = step.titulo;
  document.getElementById("tour-step-text").textContent = step.texto;
  document.getElementById("btn-tour-prev").disabled = tourIndex === 0;
  document.getElementById("btn-tour-next").textContent = tourIndex === TOUR_STEPS.length - 1 ? "Finalizar ✔" : "Siguiente ▶";

  const dotsContainer = document.getElementById("tour-dots");
  dotsContainer.innerHTML = "";
  TOUR_STEPS.forEach((_, idx) => {
    const d = document.createElement("span");
    d.style.cssText = `width:8px;height:8px;border-radius:50%;background:${idx === tourIndex ? "#38bdf8" : "rgba(255,255,255,0.25)"};cursor:pointer;`;
    d.onclick = () => { tourIndex = idx; renderPasoTour(); };
    dotsContainer.appendChild(d);
  });

  if (step.escenario) aplicarEscenario(step.escenario);
  setCameraView(step.cam);
  atenuarRestoComponentes(step.focus);
}

function iniciarTourGuiado() {
  document.getElementById("ficha-tecnica-3d").classList.remove("open");
  tourIndex = 0;
  document.getElementById("tour-bar-3d").classList.add("open");
  renderPasoTour();
}

function cambiarPasoTour(delta) {
  if (tourIndex + delta >= TOUR_STEPS.length) {
    salirTourGuiado();
    return;
  }
  tourIndex = Math.max(0, Math.min(TOUR_STEPS.length - 1, tourIndex + delta));
  renderPasoTour();
}

function salirTourGuiado() {
  document.getElementById("tour-bar-3d").classList.remove("open");
  atenuarRestoComponentes(null);
  setCameraView("overview");
}

// =========================================================================
// 3.5 BUCLE PRINCIPAL Y FÍSICA CONTINUA SEPARADA (Sección 3.3 y 10)
// =========================================================================
let domSyncAccum = 0;
function simularFisica(dt) {
  if (!state.fisica_continua) return;
  dt *= state.velocidad_tiempo || 1;

  state.sim_seconds += dt;
  domSyncAccum += dt;

  let changed = false;
  if (state.bomba_activa && state.valvula_angulo > 0) {
    const caudal = state.valvula_angulo / 90.0;
    state.humedad_suelo_pct = Math.min(100.0, state.humedad_suelo_pct + caudal * 2.2 * dt);
    state.distancia_tanque_cm = Math.min(195.0, state.distancia_tanque_cm + caudal * 1.4 * dt);
    changed = true;
  } else {
    const evap = (state.radiacion_pct / 100.0) * 0.45 * dt;
    if (state.humedad_suelo_pct > 5.0) {
      state.humedad_suelo_pct = Math.max(0.0, state.humedad_suelo_pct - evap);
      changed = true;
    }
  }

  if (changed) {
    // Evaluar la máquina de estados en cada frame, pero actualizar textos/sliders continuos a ~2.2 Hz (cada 0.45 s)
    // salvo que ocurra un cambio discreto (encendido/apagado de bomba, ángulo o alerta)
    const shouldRefreshDOM = domSyncAccum >= 0.45;
    if (shouldRefreshDOM) {
      domSyncAccum = 0;
      if (vistaActual === "wokwi") {
        const mins = String(Math.floor(state.sim_seconds / 60)).padStart(2, "0");
        const secs = (state.sim_seconds % 60).toFixed(1).padStart(4, "0");
        setText("w-sim-clock", `${mins}:${secs}`);
      }
      const sldSuelo = getEl("sld-suelo");
      const sldDist = getEl("sld-distancia");
      if (sldSuelo && document.activeElement !== sldSuelo) sldSuelo.value = state.humedad_suelo_pct.toFixed(1);
      if (sldDist && document.activeElement !== sldDist) sldDist.value = Math.round(state.distancia_tanque_cm);
    }
    ejecutarAlgoritmoRiego(!shouldRefreshDOM);
  }
}

function updateScene(dt, now) {
  entornoObj.update(state, dt, now);
  estanqueObj.update(state, dt, now);
  bombaObj.update(state, dt, now);
  valvulaObj.update(state, dt, now);
  tuberiasObj.update(state, dt, now);
  invernaderoObj.update(state, dt, now);
  COMPONENTES.suelo.update(state, dt, now);
  COMPONENTES.clima.update(state, dt, now);
  gabineteObj.update(state, dt, now);
  cableadoObj.update(state, dt, now);

  updateMarkers2D(false);
}

let lastTime = performance.now();
let serialTimer = 0;
let fpsFrames = 0;
let fpsTimer = 0;
let adaptiveScaledDown = false;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;

  // Contador FPS en vivo + Gobernador Adaptativo de Resolución
  fpsFrames++;
  fpsTimer += dt;
  if (fpsTimer >= 1.0) {
    const fps = Math.min(60, Math.round(fpsFrames / fpsTimer));
    setText("fps-counter", `${fps} FPS`);
    if (!calidadUltra && fps < 42 && !adaptiveScaledDown) {
      adaptiveScaledDown = true;
      renderer.setPixelRatio(0.8);
    } else if (!calidadUltra && fps >= 57 && adaptiveScaledDown) {
      adaptiveScaledDown = false;
      renderer.setPixelRatio(1.0);
    }
    fpsFrames = 0;
    fpsTimer = 0;
  }

  // 1. Física y telemetría siguen corriendo siempre (sincronización 3D <-> Wokwi)
  if (domDirtyFromInput) {
    domDirtyFromInput = false;
    actualizarInterfazDOM();
  }
  simularFisica(dt);

  serialTimer += dt;
  if (serialTimer >= 3.0) {
    serialTimer = 0;
    logSerial(
      `[TELEMETRÍA] Suelo: ${state.humedad_suelo_pct.toFixed(1)}% | Clima: ${state.temperatura_c.toFixed(1)}°C, ${state.humedad_aire_pct.toFixed(0)}% HR, VPD: ${state.vpd_kpa} kPa | Tanque: ${state.nivel_tanque_pct.toFixed(1)}% (Dist: ${state.distancia_tanque_cm.toFixed(0)}cm) | Bomba: ${state.bomba_activa ? "ON" : "OFF"} | Servo: ${state.valvula_angulo}° | Modo: ${state.modo_operacion}`
    );
  }

  // Pausar render 3D cuando la pestaña Wokwi está activa (Sección 10)
  if (vistaActual === "wokwi") return;

  // 2. Transición de cámara con easeInOutCubic (0.9 s)
  if (camAnim.active) {
    camAnim.t += dt / camAnim.duration;
    if (camAnim.t >= 1.0) {
      camAnim.t = 1.0;
      camAnim.active = false;
    }
    const k = easeInOutCubic(camAnim.t);
    camera.position.lerpVectors(camAnim.startPos, camAnim.endPos, k);
    controls.target.lerpVectors(camAnim.startTarget, camAnim.endTarget, k);
  }
  controls.update();

  // 3. Actualizar mallas y animaciones de la escena 3D
  updateScene(dt, now);

  // 4. Render WebGL único (sin doble recorrido de escena CSS2DRenderer)
  renderer.render(scene, camera);
}

function checkAutoCollapseDocks() {
  const narrow = window.innerWidth < 1100;
  document.getElementById("dock-left-3d").classList.toggle("collapsed", narrow);
  document.getElementById("btn-collapse-left").classList.toggle("collapsed", narrow);
  document.getElementById("btn-collapse-left").textContent = narrow ? "›" : "‹";

  document.getElementById("dock-right-3d").classList.toggle("collapsed", narrow);
  document.getElementById("btn-collapse-right").classList.toggle("collapsed", narrow);
  document.getElementById("btn-collapse-right").textContent = narrow ? "‹" : "›";
  syncCleanViewState();
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateMarkers2D(true);
  checkAutoCollapseDocks();
});

checkAutoCollapseDocks();
logSerial("==================================================", "info");
logSerial(" ESTACIÓN AGROMETEOROLÓGICA Y RIEGO EN MICROPYTHON", "info");
logSerial("==================================================", "info");
logSerial("[WiFi]: Conectado exitosamente. IP: 10.0.1.15", "info");
logSerial("[HTTP]: Servidor REST API activo en puerto 80.", "info");
ejecutarAlgoritmoRiego();
updateMarkers2D(true);
requestAnimationFrame(animate);
