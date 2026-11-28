// INTERFAZ "MIDE / DECIDE / HACE" (Fase 1)
// Tarjetas de sensores plegables, estados en lenguaje simple, modo manual y ayudas flotantes.
// Parte de simulacion3d/ (ver LEEME.md). Lee `state`; nunca decide nada por su cuenta.

// ---- Tarjetas de sensores: solo una abierta a la vez; abrirla lleva la cámara al sensor ----
function abrirSensor(id) {
  const card = document.querySelector(`#dock-left-3d .sense-card[data-comp="${id}"]`);
  const abrir = !card.classList.contains("open");
  document.querySelectorAll("#dock-left-3d .sense-card").forEach(c => c.classList.remove("open"));
  card.classList.toggle("open", abrir);
  card.querySelector(".sense-head").setAttribute("aria-expanded", abrir);
  const camara = { suelo: "suelo", estanque: "estanque", ldr: "ldr", clima: "clima" }[id];
  if (abrir && camara && typeof setCameraView === "function") setCameraView(camara);
}

// ---- Estado en palabras (chips) y elementos que dependen del estado ----
function chip(id, texto, nivel) {
  setText(id, texto);
  setClass(id, "sense-chip " + nivel);
}

function actualizarUIExtra(dec) {
  const s = state;
  const h = s.humedad_suelo_pct;
  if (h < UMBRAL_RIEGO_INICIO) chip("st-suelo", "Seco, pide riego", "warn");
  else if (h >= UMBRAL_RIEGO_CORTE) chip("st-suelo", "Mojado, no hace falta regar", "info");
  else chip("st-suelo", s.bomba_activa ? "Subiendo con el riego" : "Bien", "ok");

  if (s.distancia_tanque_cm >= TANQUE_UMBRAL_CRITICO_CM) chip("st-tanque", "Casi vacío, bomba bloqueada", "err");
  else if (s.distancia_tanque_cm >= TANQUE_UMBRAL_ALERTA_CM) chip("st-tanque", "Bajo, aviso rojo encendido", "warn");
  else chip("st-tanque", "Con reserva", "ok");

  if (s.radiacion_pct > 75) chip("st-ldr", "Sol fuerte: si riega, abre a 90°", "warn");
  else if (s.radiacion_pct < 15) chip("st-ldr", "Poca luz", "info");
  else chip("st-ldr", "Normal", "ok");

  const vpdTxt = s.vpd_kpa > 1.5 ? "aire seco" : (s.vpd_kpa < 0.5 ? "aire muy húmedo" : "aire cómodo");
  chip("st-clima", `${vpdTxt[0].toUpperCase() + vpdTxt.slice(1)}; solo informa`, "neutral");

  // Aguja del mini dial de la válvula (0° = izquierda, 90° = arriba)
  const ang = Math.max(0, Math.min(180, s.valvula_angulo)) * Math.PI / 180;
  const needle = getEl("mini-dial-needle");
  if (needle) {
    needle.setAttribute("x2", (20 - 16 * Math.cos(ang)).toFixed(1));
    needle.setAttribute("y2", (22 - 16 * Math.sin(ang)).toFixed(1));
  }

  // Modo: explicación y controles manuales
  const manual = s.modo_operacion === "MANUAL";
  document.body.classList.toggle("modo-manual", manual);
  setText("modo-expl", manual
    ? "Tú das las órdenes, como desde la app del celular."
    : "El ESP32 decide solo, mirando los sensores.");
  setClass("quick-btn-auto", manual ? "" : "active");
  setClass("quick-btn-man", manual ? "active" : "");
  setClass("man-bomba-on", s.bomba_activa ? "active" : "");
  setClass("man-bomba-off", s.bomba_activa ? "" : "active");
  [0, 60, 90].forEach(a => setClass("man-v-" + a, s.valvula_angulo === a ? "active" : ""));
}

// ---- Resaltar en 3D al pasar el ratón por una tarjeta o una fila ----
document.querySelectorAll("[data-comp]").forEach(el => {
  el.addEventListener("mouseenter", () => { if (typeof highlightComponentFromUI === "function") highlightComponentFromUI(el.dataset.comp); });
  el.addEventListener("mouseleave", () => { if (typeof highlightComponentFromUI === "function") highlightComponentFromUI(null); });
});

// ---- Ayuda flotante: todo control con data-tip explica "qué pasa si lo toco" ----
(function () {
  const tip = document.getElementById("ui-tip");
  let actual = null;
  document.addEventListener("mouseover", e => {
    const t = e.target.closest ? e.target.closest("[data-tip]") : null;
    if (t === actual) return;
    actual = t;
    if (!t) { tip.classList.remove("show"); return; }
    tip.textContent = t.dataset.tip;
    const r = t.getBoundingClientRect();
    tip.classList.add("show");
    const w = tip.offsetWidth, hgt = tip.offsetHeight;
    let x = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8);
    let y = r.bottom + 8;
    if (y + hgt > window.innerHeight - 8) y = r.top - hgt - 8;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  });
  document.addEventListener("mousedown", () => { tip.classList.remove("show"); actual = null; });
})();
