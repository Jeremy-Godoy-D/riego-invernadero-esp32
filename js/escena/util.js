// UTILIDADES COMPARTIDAS DE LA ESCENA 3D
// Materiales, texturas dibujadas en canvas, tuberías con codos reales y etiquetas.
// Convención: los modelos detallados se construyen en MILÍMETROS reales dentro de un
// grupo escalado (grupoMM). Así "al milímetro" es literal: 51 en el código = 51 mm.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export { THREE };

// ---------------------------------------------------------------- Materiales
const _cache = new Map();
/** Material PBR cacheado. tipo: "std" | "phys". */
export function mat(opts = {}, tipo = "std") {
  const key = tipo + JSON.stringify(opts, (k, v) => (v && v.isTexture ? v.uuid : v));
  if (opts.noCache !== true && _cache.has(key)) return _cache.get(key);
  const o = { ...opts };
  delete o.noCache;
  const m = tipo === "phys" ? new THREE.MeshPhysicalMaterial(o) : new THREE.MeshStandardMaterial(o);
  if (opts.noCache !== true) _cache.set(key, m);
  return m;
}
/** Material propio (no compartido), para lo que se anima o cambia de color. */
export const matU = (opts = {}, tipo = "std") => mat({ ...opts, noCache: true }, tipo);

export const M = {
  pcbNegra:   () => mat({ color: 0x15171c, roughness: 0.45, metalness: 0.1 }, "std"),
  pcbAzul:    () => mat({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.05 }),
  oro:        () => mat({ color: 0xd9a93b, roughness: 0.22, metalness: 1.0 }),
  estano:     () => mat({ color: 0xc8cdd2, roughness: 0.3, metalness: 1.0 }),
  acero:      () => mat({ color: 0xb8c0c8, roughness: 0.28, metalness: 1.0 }),
  aluminio:   () => mat({ color: 0xd6dbe0, roughness: 0.35, metalness: 0.9 }),
  plasticoN:  () => mat({ color: 0x1b1d22, roughness: 0.6, metalness: 0 }),
  plasticoB:  () => mat({ color: 0xf1f3f5, roughness: 0.45, metalness: 0 }),
  cobre:      () => mat({ color: 0xb87333, roughness: 0.3, metalness: 1.0 }),
  pvcGris:    () => mat({ color: 0x9aa3ad, roughness: 0.42, metalness: 0 }),
  pvcBlanco:  () => mat({ color: 0xe9edf1, roughness: 0.38, metalness: 0 }),
  goma:       () => mat({ color: 0x111111, roughness: 0.9, metalness: 0 }),
  madera:     () => mat({ color: 0x8b5a2b, roughness: 0.85, metalness: 0 }),
  hormigon:   () => mat({ color: 0xa8a29e, roughness: 0.95, metalness: 0 }),
  chip:       () => mat({ color: 0x23252b, roughness: 0.55, metalness: 0.05 }),
  ceramica:   () => mat({ color: 0xc9a86a, roughness: 0.6, metalness: 0 }),
};

// ---------------------------------------------------------------- Geometría
export const rbox = (w, h, d, r = 0.1, seg = 2) =>
  new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));

export function caja(w, h, d, material, x = 0, y = 0, z = 0, r = 0) {
  const m = new THREE.Mesh(r > 0 ? rbox(w, h, d, r) : new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  return m;
}

export function cilindro(rTop, rBot, h, material, seg = 24, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), material);
  m.position.set(x, y, z);
  return m;
}

/** Grupo cuyos hijos se modelan en milímetros. mmPorUnidad = cuántos mm reales caben en 1 unidad de la escena. */
export function grupoMM(mmPorUnidad) {
  const g = new THREE.Group();
  g.scale.setScalar(1 / mmPorUnidad);
  g.userData.mmPorUnidad = mmPorUnidad;
  return g;
}

/**
 * Ruta de tubería con codos redondeados (como un tubo real), a partir de puntos de quiebre.
 * radioCodo: radio de curvatura de cada codo.
 */
export function rutaCodos(puntos, radioCodo = 0.25) {
  const P = puntos.map(p => (p.isVector3 ? p.clone() : new THREE.Vector3(...p)));
  const path = new THREE.CurvePath();
  let actual = P[0].clone();
  for (let i = 1; i < P.length; i++) {
    const a = P[i];
    if (i < P.length - 1) {
      const b = P[i + 1];
      const dIn = a.clone().sub(actual), dOut = b.clone().sub(a);
      const r = Math.min(radioCodo, dIn.length() * 0.45, dOut.length() * 0.45);
      const p1 = a.clone().sub(dIn.normalize().multiplyScalar(r));
      const p2 = a.clone().add(dOut.normalize().multiplyScalar(r));
      if (p1.distanceTo(actual) > 1e-4) path.add(new THREE.LineCurve3(actual, p1));
      path.add(new THREE.QuadraticBezierCurve3(p1, a.clone(), p2));
      actual = p2;
    } else {
      path.add(new THREE.LineCurve3(actual, a.clone()));
    }
  }
  return path;
}

/** Tubo a lo largo de una curva. Devuelve { mesh, curva, geo }. */
export function tubo(curva, radio, material, segLargo = 128, segRadio = 12) {
  const geo = new THREE.TubeGeometry(curva, segLargo, radio, segRadio, false);
  const mesh = new THREE.Mesh(geo, material);
  return { mesh, curva, geo };
}

/**
 * Agua que avanza dentro de un tubo: se dibuja solo hasta la fracción `p` (0..1).
 * Las caras de TubeGeometry están ordenadas a lo largo del tubo, así que basta con drawRange.
 */
export function aguaEnTubo(curva, radio, material, segLargo = 160) {
  const { mesh, geo } = tubo(curva, radio, material, segLargo, 10);
  const total = geo.index.count;
  const frente = new THREE.Mesh(new THREE.SphereGeometry(radio, 12, 8), material);
  mesh.add(frente);
  function set(p) {
    p = Math.max(0, Math.min(1, p));
    mesh.visible = p > 0.002;
    const n = Math.floor((total / 6) * p) * 6;
    geo.setDrawRange(0, n);
    frente.visible = p > 0.002 && p < 0.999;
    if (frente.visible) curva.getPointAt(p, frente.position);
  }
  set(0);
  return { mesh, set };
}

// ---------------------------------------------------------------- Texturas
export function canvasTex(w, h, dibujar, { srgb = true, repetir = false } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  dibujar(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repetir) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return { tex, canvas, ctx, redibujar(fn) { fn(ctx, w, h); tex.needsUpdate = true; } };
}

/** Texto plano sobre un plano (serigrafía, rótulos). anchoMM/altoMM en unidades del grupo. */
export function placaTexto(lineas, ancho, alto, { color = "#f1f5f9", fondo = null, fuente = "bold 64px 'JetBrains Mono', monospace", px = 512, alinear = "center" } = {}) {
  const pxH = Math.max(32, Math.round(px * alto / ancho));
  const t = canvasTex(px, pxH, (ctx, w, h) => {
    if (fondo) { ctx.fillStyle = fondo; ctx.fillRect(0, 0, w, h); } else ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color;
    ctx.font = fuente;
    ctx.textAlign = alinear;
    ctx.textBaseline = "middle";
    const L = Array.isArray(lineas) ? lineas : [lineas];
    L.forEach((l, i) => ctx.fillText(l, alinear === "center" ? w / 2 : 8, (h / (L.length + 1)) * (i + 1)));
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto),
    new THREE.MeshBasicMaterial({ map: t.tex, transparent: !fondo, depthWrite: !!fondo, toneMapped: false }));
  m.userData.textura = t;
  return m;
}

// ---------------------------------------------------------------- Etiquetas HTML en 3D
export function etiqueta(html, clase = "lbl3d") {
  const div = document.createElement("div");
  div.className = clase;
  div.innerHTML = html;
  const obj = new CSS2DObject(div);
  obj.userData.div = div;
  return obj;
}

// ---------------------------------------------------------------- Varios
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** Aproxima `actual` a `objetivo` de forma independiente de los FPS (k = rapidez por segundo). */
export const suavizar = (actual, objetivo, k, dt) => actual + (objetivo - actual) * (1 - Math.exp(-k * dt));
export const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Marca un objeto (y sus hijos) como sombra proyectada / recibida. */
export function sombras(obj, cast = true, recv = true) {
  obj.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = recv; } });
  return obj;
}

/** Marca un objeto como animado o con visibilidad variable: no se fusiona. */
export const dyn = o => { o.userData.dyn = true; return o; };

/**
 * OPTIMIZACIÓN: junta en una sola malla todas las piezas quietas que comparten material.
 * Cientos de piezas pequeñas (pines, tornillos, soportes…) pasan a dibujarse en pocas llamadas.
 * No toca lo animado (userData.dyn en el objeto o en un padre), lo que tiene hijos,
 * lo instanciado ni lo que tiene un orden de dibujo especial.
 */
export function fusionarEstaticos(scene) {
  scene.updateMatrixWorld(true);
  const grupos = new Map(), quitar = [];
  const esDinamico = o => { for (let p = o; p; p = p.parent) if (p.userData && p.userData.dyn) return true; return false; };
  scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.children.length || Array.isArray(o.material) || o.renderOrder !== 0 || !o.visible) return;
    if (esDinamico(o)) return;
    const g = o.geometry, attrs = Object.keys(g.attributes).sort().join(",");
    const k = [o.material.uuid, o.castShadow, o.receiveShadow, attrs, g.index ? "i" : "n"].join("|");
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(o);
  });
  let antes = 0, despues = 0;
  grupos.forEach(lista => {
    antes += lista.length;
    if (lista.length < 2) { despues += 1; return; }
    const geos = lista.map(o => { const c = o.geometry.clone(); c.clearGroups(); c.applyMatrix4(o.matrixWorld); return c; });
    const fusion = mergeGeometries(geos, false);
    geos.forEach(c => c.dispose());
    if (!fusion) { despues += lista.length; return; }
    const m = new THREE.Mesh(fusion, lista[0].material);
    m.castShadow = lista[0].castShadow; m.receiveShadow = lista[0].receiveShadow;
    m.matrixAutoUpdate = false;
    scene.add(m);
    lista.forEach(o => quitar.push(o));
    despues += 1;
  });
  quitar.forEach(o => o.parent && o.parent.remove(o));
  return { antes, despues };
}
