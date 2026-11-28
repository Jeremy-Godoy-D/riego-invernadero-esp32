// ESCENA 3D PRINCIPAL (Three.js moderno, módulos ES)
// Une los modelos, la cadena causa→efecto, la cámara con 3 niveles de zoom y la interacción.
//   Nivel 1 · Sistema     → vista general con números ①–⑦
//   Nivel 2 · Componente  → la cámara vuela al componente y se abre su ficha
//   Nivel 3 · Detalle     → "🔍 Ver por dentro": corte interno + regla en milímetros
// Esta escena SOLO LEE `state` (global de 03_logica.js). Nunca decide nada.
import { THREE, easeInOutCubic, etiqueta, fusionarEstaticos } from "./util.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { FICHAS, POS } from "./config.js";
import { construirEntorno } from "./modelos/entorno.js";
import { construirHidraulica } from "./modelos/hidraulica.js";
import { construirValvula } from "./modelos/valvula.js";
import { construirInvernadero } from "./modelos/invernadero.js";
import { construirSensores } from "./modelos/sensores.js";
import { construirGabinete } from "./modelos/gabinete.js";
import { construirCableado } from "./modelos/cableado.js";
import { crearCadena } from "./cadena.js";
import { crearRecorrido } from "./recorrido.js";

const S = state;   // constante global de 03_logica.js (visible desde los módulos)
const $ = id => document.getElementById(id);

// ------------------------------------------------------------------ Renderizador
const contenedor = $("canvas-container");
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
} catch (e) {
  contenedor.innerHTML = "<div class='sin-webgl'>Este navegador no puede mostrar gráficos 3D (WebGL desactivado).<br>La simulación sigue funcionando en los paneles y en la pestaña Wokwi.</div>";
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;   // las sombras se recalculan ~6 veces por segundo (ver frame)
renderer.localClippingEnabled = true;
contenedor.appendChild(renderer.domElement);

const etiquetasRenderer = new CSS2DRenderer();
etiquetasRenderer.setSize(window.innerWidth, window.innerHeight);
etiquetasRenderer.domElement.className = "capa-css2d";
$("labels-layer").appendChild(etiquetasRenderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xdff1ff, 60, 170);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.02, 400);
const VISTA_GENERAL = [[-2.2, 21.5, 33], [-2.2, 0.4, 0.8]];
camera.position.set(...VISTA_GENERAL[0]);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(...VISTA_GENERAL[1]);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.minDistance = 0.25;
controls.maxDistance = 60;

// ------------------------------------------------------------------ Construcción
const ctx = { scene, renderer, camera, anclas: {}, seguirAccion: false };
const entorno = construirEntorno(ctx);
const hid = construirHidraulica(ctx);
const val = construirValvula(ctx);
const inv = construirInvernadero(ctx);
const sen = construirSensores(ctx);
const gab = construirGabinete(ctx);
const cab = construirCableado(ctx);
ctx.cables = cab.cables;
const cadena = crearCadena(ctx);
const fusion = fusionarEstaticos(scene);
console.info(`[3D] piezas quietas fusionadas: ${fusion.antes} → ${fusion.despues} mallas`);

const COMP = { ...hid.comps, ...val, ...inv, ...sen, ...gab };
// Proxies invisibles para elegir componentes con el ratón (rápidos y precisos)
const proxies = [];
Object.entries(COMP).forEach(([id, c]) => {
  c.id = id;
  (c.hit || []).forEach(([x, y, z, w, h, d]) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
    p.position.set(x, y, z); p.updateMatrixWorld(true);
    p.userData = { id, volumen: w * h * d, caja: [x, y, z, w, h, d] };
    proxies.push(p);
  });
  (c.etiquetas || []).forEach(e => (e.visible = false));
});
// Materiales que "Ver a través" vuelve transparentes
const rayosX = [...(COMP.invernadero.materialesRayosX || []), ...(COMP.gabinete.materialesRayosX || [])];

// ------------------------------------------------------------------ Marcadores ①–⑦
const num = c => "①②③④⑤⑥⑦".indexOf(c) + 1;
const MARCAS = [
  ["estanque", "Estanque", [-13, 5.6, 0]], ["bomba", "Bomba", [-8.9, 1.85, 0]], ["valvula", "Válvula", [-5, 2.45, 0]],
  ["invernadero", "Cultivo", [8, 4.6, 0]], ["suelo", "Suelo", [3.3, 2.25, 2.3]], ["clima", "Clima", [5, 3.55, 0]],
  ["gabinete", "ESP32", [POS.gabinete[0], 5.0, POS.gabinete[2]]], ["ldr", "Sol", [POS.ldr[0], 4.55, POS.ldr[2]]],
];
const marcadores = MARCAS.map(([id, nombre, pos]) => {
  const f = FICHAS[id];
  const m = etiqueta(`<span class="c2d-num">${num(f.num)}</span><span>${nombre}</span><span class="c2d-detail" id="c2d-det-${id}"></span>`, "c2d-marker");
  m.position.set(...pos);
  m.userData.id = id;
  m.userData.div.addEventListener("click", e => { e.stopPropagation(); focusComponente(id); });
  m.userData.div.addEventListener("mouseenter", () => resaltar(id));
  m.userData.div.addEventListener("mouseleave", () => resaltar(null));
  scene.add(m);
  return m;
});

// ------------------------------------------------------------------ Resaltado (caja de selección)
const seleccion = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9, depthTest: false }));
seleccion.renderOrder = 20; seleccion.visible = false;
scene.add(seleccion);
let resaltado = null;
function resaltar(id) {
  resaltado = id && COMP[id] ? id : null;
  if (!resaltado) { seleccion.visible = false; return; }
  const [x, y, z, w, h, d] = COMP[resaltado].hit[0];
  seleccion.position.set(x, y, z); seleccion.scale.set(w, h, d); seleccion.visible = true;
}

// ------------------------------------------------------------------ Cámara: vuelo suave
const vuelo = { activo: false, t: 0, dur: 1.1, p0: new THREE.Vector3(), t0: new THREE.Vector3(), p1: new THREE.Vector3(), t1: new THREE.Vector3() };
function volar(pos, objetivo, dur = 1.1) {
  vuelo.p0.copy(camera.position); vuelo.t0.copy(controls.target);
  vuelo.p1.set(...pos); vuelo.t1.set(...objetivo);
  vuelo.t = 0; vuelo.dur = dur; vuelo.activo = true;
}
ctx.volarA = id => { const c = COMP[id]; if (c && c.vistas) volar(...c.vistas.comp, 1.3); };

// ------------------------------------------------------------------ Niveles y ficha
let nivel = 1, actual = null;
const ficha = $("ficha-tecnica-3d");
function abrirFicha(id) {
  const f = FICHAS[id], c = COMP[id];
  $("ficha-pin").textContent = f.pin;
  $("ficha-titulo").textContent = f.titulo;
  $("ficha-desc").textContent = f.desc;
  $("ficha-vcc").textContent = f.vcc; $("ficha-rango").textContent = f.rango; $("ficha-interfaz").textContent = f.interfaz;
  $("ficha-escala").textContent = f.escala || "";
  const acc = $("ficha-acciones");
  acc.innerHTML = "";
  if (c.vistas.detalle) {
    const b = document.createElement("button");
    b.className = "btn-detalle"; b.id = "btn-detalle";
    b.textContent = nivel === 3 ? "Volver a la pieza completa" : (f.detalle || "Ver por dentro");
    b.onclick = () => (nivel === 3 ? subirNivel() : verPorDentro());
    acc.appendChild(b);
  }
  if (id === "gabinete") [["esp32", "Ver el ESP32"], ["rele", "Ver el relé"]].forEach(([sub, t]) => {
    const b = document.createElement("button"); b.className = "btn-detalle sec"; b.textContent = t; b.onclick = () => focusComponente(sub); acc.appendChild(b);
  });
  ficha.classList.add("open");
}
function aplicarEtiquetas() {
  marcadores.forEach(m => (m.visible = S.mostrar_labels_3d && nivel === 1));
  Object.values(COMP).forEach(c => (c.etiquetas || []).forEach(e => (e.visible = c.id === actual && nivel >= (c.etiquetasNivel || 2))));
  $("regla-mm").classList.toggle("on", nivel >= 2 && actual && COMP[actual].mmPorUnidad <= 100);
  document.body.dataset.nivel = nivel;
}
function salirCorte() { if (actual && COMP[actual].corte) COMP[actual].corte(false); }

function focusComponente(id) {
  if (id === "tanque") id = "estanque";
  const c = COMP[id]; if (!c) return;
  salirCorte();
  actual = id; nivel = 2;
  volar(...c.vistas.comp);
  abrirFicha(id); aplicarEtiquetas(); resaltar(null);
}
function verPorDentro() {
  const c = COMP[actual]; if (!c || !c.vistas.detalle) return;
  nivel = 3;
  volar(...c.vistas.detalle, 1.0);
  if (c.corte) c.corte(true);
  abrirFicha(actual); aplicarEtiquetas();
}
function subirNivel() {
  if (nivel === 3) { salirCorte(); nivel = 2; volar(...COMP[actual].vistas.comp, 0.9); abrirFicha(actual); aplicarEtiquetas(); }
  else if (nivel === 2) cerrarFichaTecnica();
}
function cerrarFichaTecnica() {
  salirCorte();
  ficha.classList.remove("open");
  nivel = 1; actual = null;
  volar(...VISTA_GENERAL);
  aplicarEtiquetas();
}
/** Solo mueve la cámara (lo usan las tarjetas de sensores y el botón 🏠). */
function setCameraView(clave) {
  if (clave === "overview") { if (nivel > 1) cerrarFichaTecnica(); else volar(...VISTA_GENERAL); return; }
  const c = COMP[clave === "tanque" ? "estanque" : clave];
  if (c) volar(...c.vistas.comp);
}

// ------------------------------------------------------------------ Ratón
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const tooltip = $("hover-tooltip-3d");
function elegir(e) {
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(proxies, false);
  if (!hits.length) return null;
  hits.sort((a, b) => a.object.userData.volumen - b.object.userData.volumen);
  return hits[0].object.userData.id;
}
let ultimoMov = 0, abajo = { x: 0, y: 0 };
renderer.domElement.addEventListener("pointerdown", e => { abajo = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener("pointermove", e => {
  if (e.buttons || performance.now() - ultimoMov < 45) return;
  ultimoMov = performance.now();
  const id = elegir(e);
  if (id !== resaltado) resaltar(id);
  renderer.domElement.style.cursor = id ? "pointer" : "grab";
  if (id) {
    const f = FICHAS[id];
    tooltip.style.display = "block";
    tooltip.style.left = e.clientX + 14 + "px"; tooltip.style.top = e.clientY + 14 + "px";
    tooltip.innerHTML = `<b>${f.titulo}</b><br>${f.pin}<br><span style="opacity:.7">Haz clic para acercarte</span>`;
  } else tooltip.style.display = "none";
});
renderer.domElement.addEventListener("pointerleave", () => { tooltip.style.display = "none"; resaltar(null); });
renderer.domElement.addEventListener("pointerup", e => {
  if (Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > 5) return;
  const id = elegir(e);
  if (id) focusComponente(id);
});
window.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (recorrido.activo()) { recorrido.salir(); return; }
  subirNivel();
});

// ------------------------------------------------------------------ Capas
function capaBtn(id, on) {
  const b = $(id); if (!b) return;
  b.classList.toggle("active", on);
  const st = b.querySelector(".layer-state"); if (st) st.textContent = on ? "ON" : "OFF";
}
function toggleCables3D() { S.mostrar_cables_3d = !S.mostrar_cables_3d; cab.grupo.visible = S.mostrar_cables_3d; capaBtn("btn-cables", S.mostrar_cables_3d); }
function toggleEtiquetas3D() { S.mostrar_labels_3d = !S.mostrar_labels_3d; aplicarEtiquetas(); capaBtn("btn-etiquetas", S.mostrar_labels_3d); }
function toggleRayosX() {
  S.rayos_x_3d = !S.rayos_x_3d;
  rayosX.forEach(m => { if (m.userData.op0 === undefined) m.userData.op0 = m.opacity; m.transparent = true; m.opacity = S.rayos_x_3d ? Math.min(m.userData.op0, 0.04) : m.userData.op0; m.depthWrite = !S.rayos_x_3d && m.userData.op0 >= 1; m.needsUpdate = true; });
  capaBtn("btn-xray", S.rayos_x_3d);
}
function toggleSeguirAccion() { ctx.seguirAccion = !ctx.seguirAccion; capaBtn("btn-seguir", ctx.seguirAccion); }

// ------------------------------------------------------------------ Regla en milímetros
const reglaBarra = $("regla-barra"), reglaTxt = $("regla-txt"), _v = new THREE.Vector3();
function actualizarRegla() {
  if (nivel < 2 || !actual) return;
  const c = COMP[actual];
  if (!(c.mmPorUnidad <= 100)) return;
  const centro = c.centroDetalle || _v.set(c.hit[0][0], c.hit[0][1], c.hit[0][2]);
  const dist = camera.position.distanceTo(centro);
  const pxPorUnidad = window.innerHeight / 2 / (dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  const pxPorMm = pxPorUnidad / c.mmPorUnidad;
  const paso = [1, 2, 5, 10, 20, 50, 100, 200].find(mm => mm * pxPorMm >= 60) || 200;
  reglaBarra.style.width = Math.round(paso * pxPorMm) + "px";
  reglaTxt.textContent = `${paso} mm`;
}

// ------------------------------------------------------------------ Calidad automática
let fpsN = 0, fpsT = 0, bajo = 0, calidad = 2;
function medirFPS(dt) {
  fpsN++; fpsT += dt;
  if (fpsT < 1) return;
  const fps = Math.round(fpsN / fpsT); fpsN = 0; fpsT = 0;
  const el = $("fps-counter"); if (el) el.textContent = fps + " FPS";
  if (fps < 45) bajo++; else if (fps > 57) bajo--;
  if (bajo >= 1 && calidad > 0) { calidad--; bajo = 0; aplicarCalidad(); }
  if (bajo <= -6 && calidad < 2) { calidad++; bajo = 0; aplicarCalidad(); }
}
function aplicarCalidad() {
  renderer.setPixelRatio(calidad === 2 ? Math.min(window.devicePixelRatio, 1.25) : calidad === 1 ? 0.9 : 0.7);
  renderer.shadowMap.enabled = calidad > 0;
  scene.traverse(o => { if (o.material && o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => (m.needsUpdate = true)); });
}

// ------------------------------------------------------------------ Recorrido guiado
const recorrido = crearRecorrido({ focusComponente, verPorDentro, cerrarFichaTecnica, setCameraView, nivel: () => nivel });

// ------------------------------------------------------------------ Bucle (lo llama 05_simulacion.js)
let tiempo = 0, sombraT = 0;
function frame(dt, now) {
  tiempo = now;
  sombraT += dt; if (sombraT > 0.5) { sombraT = 0; renderer.shadowMap.needsUpdate = true; }
  cadena.update(S, dt);
  const v = cadena.v;
  entorno.update(S, v, dt, now);
  for (const id in COMP) COMP[id].update(S, v, dt, now);
  hid.updateTuberias(S, v, dt, now);
  cab.update(dt);
  if (resaltado) seleccion.material.opacity = 0.55 + Math.sin(now * 0.008) * 0.35;

  if (vuelo.activo) {
    vuelo.t = Math.min(1, vuelo.t + dt / vuelo.dur);
    const k = easeInOutCubic(vuelo.t);
    camera.position.lerpVectors(vuelo.p0, vuelo.p1, k);
    controls.target.lerpVectors(vuelo.t0, vuelo.t1, k);
    if (vuelo.t >= 1) vuelo.activo = false;
  }
  controls.update();
  actualizarRegla();
  medirFPS(dt);
  renderer.render(scene, camera);
  etiquetasRenderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  etiquetasRenderer.setSize(window.innerWidth, window.innerHeight);
});

// ------------------------------------------------------------------ API para los botones de la página
Object.assign(window, {
  setCameraView, focusComponente, verPorDentro, cerrarFichaTecnica, subirNivel,
  highlightComponentFromUI: resaltar,
  toggleCables3D, toggleEtiquetas3D, toggleRayosX, toggleSeguirAccion,
  iniciarTourGuiado: recorrido.iniciar, cambiarPasoTour: recorrido.mover, salirTourGuiado: recorrido.salir,
  updateMarkers2D: () => {}, detectarCambiosPulsos: () => {},
});
aplicarEtiquetas();
actualizarInterfazDOM(true);
window.escena3d = { frame, scene, camera, renderer, COMP, cadena, ctx };
