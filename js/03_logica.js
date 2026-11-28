// ESTADO + ALGORITMO DE RIEGO + actualización de la interfaz. Debe coincidir con main.py.
// Parte de simulacion3d/ (ver LEEME.md). Son scripts clásicos que comparten variables globales.

// =========================================================================
// 1. ESTADO DEL SISTEMA (CONTRATO SECCIÓN 3 — SINCRONIZADO ENTRE 3D Y WOKWI)
// =========================================================================
const UMBRAL_RIEGO_INICIO      = 40.0;
const UMBRAL_RIEGO_CORTE       = 70.0;
const TANQUE_ALTURA_TOTAL_CM   = 200.0;
const TANQUE_UMBRAL_CRITICO_CM = 170.0;
const TANQUE_UMBRAL_ALERTA_CM  = 150.0;

const state = {
  humedad_suelo_pct: 50.0,
  radiacion_pct: 65.0,
  temperatura_c: 24.0,
  humedad_aire_pct: 60.0,
  distancia_tanque_cm: 50.0,
  nivel_tanque_pct: 75.0,
  vpd_kpa: 1.19,
  bomba_activa: false,
  valvula_angulo: 0,
  alerta_nivel_critico: false,
  tanque_bloqueado: false,
  modo_operacion: "AUTOMATICO",
  fisica_continua: true,
  velocidad_tiempo: 1,          // ×1 o ×10 (solo acelera la simulación física)
  mostrar_labels_3d: true,
  mostrar_cables_3d: true,
  rayos_x_3d: false,
  sim_seconds: 0
};

// 3.8 MOTOR DE EXPLICACIÓN PURA explicarDecision(state) (Sección 8.2)
function explicarDecision(s) {
  const h = s.humedad_suelo_pct.toFixed(1);
  const r = s.radiacion_pct.toFixed(0);
  let res = { titulo: "", frase: "", nivel: "ok", avisoTanque: "" };

  if (s.distancia_tanque_cm >= TANQUE_UMBRAL_CRITICO_CM) {
    res.titulo = "Bomba bloqueada por tanque vacío";
    res.frase = `El estanque está casi vacío (distancia ${s.distancia_tanque_cm.toFixed(0)} cm ≥ 170 cm). La bomba se apaga para no trabajar en seco.`;
    res.nivel = "err";
  } else if (s.modo_operacion === "MANUAL") {
    res.titulo = "Control manual";
    res.frase = "El usuario controla la bomba y la válvula desde la app. El bloqueo por tanque vacío sigue activo.";
    res.nivel = "info";
  } else if (s.bomba_activa && s.valvula_angulo > 0) {
    const maximo = s.valvula_angulo >= 90;
    res.titulo = maximo ? "Regando al máximo (90°)" : "Regando con la válvula a 60°";
    res.nivel = maximo ? "warn" : "ok";
    if (s.humedad_suelo_pct >= UMBRAL_RIEGO_INICIO) {
      // Banda de histéresis: el riego sigue aunque ya se superó el 40 %
      res.frase = `Regando: la humedad ya subió a ${h} %, pero el riego continúa hasta llegar al 70 % (histéresis). Válvula a ${s.valvula_angulo}°.`;
    } else if (maximo) {
      res.frase = s.humedad_suelo_pct < 20.0
        ? `Humedad ${h} % < 20 % (estrés severo): la válvula abre al 100 % (90°).`
        : `Humedad ${h} % < 40 % y radiación ${r} % > 75 %: la válvula abre al 100 % (90°).`;
    } else {
      res.frase = `Humedad ${h} % < 40 %: se activa el riego con la válvula a 60°.`;
    }
  } else if (!s.bomba_activa && s.humedad_suelo_pct >= UMBRAL_RIEGO_CORTE) {
    res.titulo = "Suelo suficientemente húmedo";
    res.frase = `Humedad ${h} % ≥ 70 %: se corta el riego.`;
    res.nivel = "ok";
  } else {
    res.titulo = "En espera";
    res.frase = `Humedad ${h} % entre 40 % y 70 %: se mantiene el estado anterior para evitar arranques continuos.`;
    res.nivel = "info";
  }

  if (s.distancia_tanque_cm >= TANQUE_UMBRAL_ALERTA_CM) {
    res.avisoTanque = "Queda poca agua en el estanque: el aviso rojo (GPIO 21) está encendido.";
  }
  return res;
}

const _serialBuffer = [];
function flushSerialBox(boxId) {
  const box = getEl(boxId);
  if (!box) return;
  box.textContent = "";
  const frag = document.createDocumentFragment();
  for (let i = 0; i < _serialBuffer.length; i++) {
    const item = _serialBuffer[i];
    const div = document.createElement("div");
    div.className = "serial-line " + item.type;
    div.textContent = item.msg;
    frag.appendChild(div);
  }
  box.appendChild(frag);
  box.scrollTop = box.scrollHeight;
}

function logSerial(msg, type = "") {
  _serialBuffer.push({ msg, type });
  if (_serialBuffer.length > 25) _serialBuffer.shift();

  const drawerEl = getEl("serial-drawer");
  if (drawerEl && drawerEl.classList.contains("open")) {
    const box = getEl("serial-console");
    if (box) {
      const div = document.createElement("div");
      div.className = "serial-line " + type;
      div.textContent = msg;
      box.appendChild(div);
      while (box.children.length > 25) box.removeChild(box.firstChild);
      box.scrollTop = box.scrollHeight;
    }
  }
  if (vistaActual === "wokwi") {
    const wbox = getEl("wokwi-serial-box");
    if (wbox) {
      const div = document.createElement("div");
      div.className = "serial-line " + type;
      div.textContent = msg;
      wbox.appendChild(div);
      while (wbox.children.length > 25) wbox.removeChild(wbox.firstChild);
      wbox.scrollTop = wbox.scrollHeight;
    }
  }
}

function calcularVPD(temp_c, hum_rel) {
  if (hum_rel <= 0) return 0.0;
  const vp_sat = 0.61078 * Math.exp((17.27 * temp_c) / (temp_c + 237.3));
  const vpd = vp_sat * (1.0 - (hum_rel / 100.0));
  return Math.max(0.0, Math.round(vpd * 100) / 100);
}

let prevEstadoPulsos = { bomba: false, servo: 0 };
const _domElCache = {};
const _domTextCache = {};
const _domClassCache = {};
const _domStyleCache = {};

function getEl(id) {
  return _domElCache[id] || (_domElCache[id] = document.getElementById(id));
}

function setText(id, val) {
  const el = getEl(id);
  if (!el || _domTextCache[id] === val) return;   // si el elemento aún no existe, no se memoriza
  _domTextCache[id] = val;
  el.textContent = val;
}

function setClass(id, cls) {
  const el = getEl(id);
  if (!el || _domClassCache[id] === cls) return;
  _domClassCache[id] = cls;
  el.className = cls;
}

function setStyle(id, prop, val) {
  const key = id + ":" + prop;
  const el = getEl(id);
  if (!el || _domStyleCache[key] === val) return;
  _domStyleCache[key] = val;
  el.style[prop] = val;
}

function ejecutarAlgoritmoRiego(skipDOM = false) {
  const prevBomba = state.bomba_activa;
  const prevAngulo = state.valvula_angulo;
  const prevAlerta = state.alerta_nivel_critico;
  const prevBloqueo = state.tanque_bloqueado;

  state.nivel_tanque_pct = Math.max(
    0.0,
    Math.min(100.0, Math.round(((TANQUE_ALTURA_TOTAL_CM - state.distancia_tanque_cm) / TANQUE_ALTURA_TOTAL_CM) * 1000) / 10)
  );

  state.alerta_nivel_critico = state.distancia_tanque_cm >= TANQUE_UMBRAL_ALERTA_CM;
  const tanque_vacio = state.distancia_tanque_cm >= TANQUE_UMBRAL_CRITICO_CM;
  state.tanque_bloqueado = tanque_vacio;

  if (state.modo_operacion === "AUTOMATICO") {
    if (tanque_vacio) {
      state.bomba_activa = false;
      state.valvula_angulo = 0;
    } else {
      if (state.humedad_suelo_pct < UMBRAL_RIEGO_INICIO) {
        state.bomba_activa = true;
        if (state.humedad_suelo_pct < 20.0 || state.radiacion_pct > 75.0) {
          state.valvula_angulo = 90;
        } else {
          state.valvula_angulo = 60;
        }
      } else if (state.humedad_suelo_pct >= UMBRAL_RIEGO_CORTE) {
        state.bomba_activa = false;
        state.valvula_angulo = 0;
      }
    }
  } else {
    if (tanque_vacio && state.bomba_activa) {
      state.bomba_activa = false;
      logSerial("[SEGURIDAD]: Bomba desactivada por estanque vacío!", "err");
    }
  }

  if (prevBomba !== state.bomba_activa) {
    logSerial(
      `[CONTROL]: Riego ${state.bomba_activa ? "ACTIVO" : "INACTIVO"} | Bomba: ${state.bomba_activa ? "ON" : "OFF"} | Servo: ${state.valvula_angulo}°`,
      state.bomba_activa ? "info" : "warn"
    );
  }

  if (!prevAlerta && state.alerta_nivel_critico) {
    logSerial(`[ALERTA]: Nivel crítico en estanque (${state.nivel_tanque_pct}%) -> LED Rojo GPIO21 ON`, "err");
  }

  if (typeof detectarCambiosPulsos === "function") {
    detectarCambiosPulsos();
  }

  const discreteChanged = (
    prevBomba !== state.bomba_activa ||
    prevAngulo !== state.valvula_angulo ||
    prevAlerta !== state.alerta_nivel_critico ||
    prevBloqueo !== state.tanque_bloqueado
  );

  if (!skipDOM || discreteChanged) {
    actualizarInterfazDOM();
  }
  return discreteChanged;
}

let domDirtyFromInput = false;

function syncFromWokwi(param, val) {
  const num = parseFloat(val);
  if (param === "suelo") {
    state.humedad_suelo_pct = num;
    getEl("sld-suelo").value = num;
  } else if (param === "dist") {
    state.distancia_tanque_cm = num;
    getEl("sld-distancia").value = num;
  } else if (param === "ldr") {
    state.radiacion_pct = num;
    getEl("sld-ldr").value = num;
  } else if (param === "temp") {
    state.temperatura_c = num;
    getEl("sld-temp").value = num;
  }
  state.vpd_kpa = calcularVPD(state.temperatura_c, state.humedad_aire_pct);
  domDirtyFromInput = true;
  ejecutarAlgoritmoRiego(true);
}

function onSensorChange() {
  state.humedad_suelo_pct   = parseFloat(getEl("sld-suelo").value);
  state.radiacion_pct       = parseFloat(getEl("sld-ldr").value);
  state.distancia_tanque_cm = parseFloat(getEl("sld-distancia").value);
  state.temperatura_c       = parseFloat(getEl("sld-temp").value);
  state.humedad_aire_pct    = parseFloat(getEl("sld-hr").value);
  state.vpd_kpa             = calcularVPD(state.temperatura_c, state.humedad_aire_pct);

  domDirtyFromInput = true;
  ejecutarAlgoritmoRiego(true);
}

function setSensorExacto(param, rawVal) {
  const num = parseFloat(rawVal);
  if (isNaN(num)) return;
  if (param === "suelo") {
    state.humedad_suelo_pct = Math.max(0, Math.min(100, num));
    getEl("sld-suelo").value = state.humedad_suelo_pct;
  } else if (param === "distancia" || param === "dist") {
    state.distancia_tanque_cm = Math.max(10, Math.min(195, num));
    getEl("sld-distancia").value = state.distancia_tanque_cm;
  } else if (param === "ldr") {
    state.radiacion_pct = Math.max(0, Math.min(100, num));
    getEl("sld-ldr").value = state.radiacion_pct;
  } else if (param === "temp") {
    state.temperatura_c = Math.max(10, Math.min(42, num));
    getEl("sld-temp").value = state.temperatura_c;
  } else if (param === "hr") {
    state.humedad_aire_pct = Math.max(20, Math.min(95, num));
    getEl("sld-hr").value = state.humedad_aire_pct;
  }
  state.vpd_kpa = calcularVPD(state.temperatura_c, state.humedad_aire_pct);
  domDirtyFromInput = true;
  ejecutarAlgoritmoRiego(true);
}

function reiniciarValoresDefault() {
  state.modo_operacion = "AUTOMATICO";
  state.humedad_suelo_pct = 50.0;
  state.radiacion_pct = 65.0;
  state.distancia_tanque_cm = 50.0;
  state.temperatura_c = 24.0;
  state.humedad_aire_pct = 60.0;
  state.vpd_kpa = calcularVPD(state.temperatura_c, state.humedad_aire_pct);
  getEl("sld-suelo").value = 50;
  getEl("sld-ldr").value = 65;
  getEl("sld-distancia").value = 50;
  getEl("sld-temp").value = 24;
  getEl("sld-hr").value = 60;
  ejecutarAlgoritmoRiego();
}

function ajustarServoDirecto(ang) {
  state.modo_operacion = "MANUAL";
  state.valvula_angulo = parseInt(ang, 10);
  state.bomba_activa = state.valvula_angulo > 0;
  ejecutarAlgoritmoRiego();
}

function setInputVal(id, val) {
  const el = getEl(id);
  if (el && document.activeElement !== el) {
    el.value = val;
  }
}

function actualizarInterfazDOM(forceAll = false) {
  // 1-3. Actualizar DOM/SVG de Wokwi solo cuando la vista Wokwi está activa o se fuerza sincronización
  if (forceAll || vistaActual === "wokwi") {
    document.getElementById("w-sld-suelo").value = state.humedad_suelo_pct;
    document.getElementById("w-sld-dist").value  = state.distancia_tanque_cm;
    document.getElementById("w-sld-ldr").value   = state.radiacion_pct;
    document.getElementById("w-sld-temp").value  = state.temperatura_c;

    setText("w-lbl-suelo", `${state.humedad_suelo_pct.toFixed(1)}%`);
    setText("w-lbl-dist",  `${state.distancia_tanque_cm.toFixed(0)} cm`);
    setText("w-lbl-ldr",   `${state.radiacion_pct.toFixed(0)}%`);
    setText("w-lbl-temp",  `${state.temperatura_c.toFixed(1)}°C`);

    const potAngle = -135 + (state.humedad_suelo_pct / 100.0) * 270;
    document.getElementById("w-pot-knob").setAttribute("transform", `rotate(${potAngle}, 35, 35)`);
    document.getElementById("w-servo-horn").setAttribute("transform", `rotate(${state.valvula_angulo}, 80, 42)`);
    setText("svg-servo-val", `${state.valvula_angulo}°`);
    setText("svg-dht-val",   `${state.temperatura_c.toFixed(0)}°C • ${state.humedad_aire_pct.toFixed(0)}%`);
    setText("svg-hc-val",    `${state.distancia_tanque_cm.toFixed(0)} cm`);

    const svgLedV = document.getElementById("svg-led-verde");
    const svgReleLed = document.getElementById("svg-rele-led");
    const svgReleVal = document.getElementById("svg-rele-val");
    if (state.bomba_activa) {
      svgLedV.setAttribute("fill", "#22c55e");
      svgLedV.setAttribute("filter", "url(#glow-green)");
      svgReleLed.setAttribute("fill", "#22c55e");
      svgReleLed.setAttribute("filter", "url(#glow-green)");
      svgReleVal.textContent = "ON (ACTIVO)";
      svgReleVal.setAttribute("fill", "#34d399");
    } else {
      svgLedV.setAttribute("fill", "#065f46");
      svgLedV.removeAttribute("filter");
      svgReleLed.setAttribute("fill", "#14532d");
      svgReleLed.removeAttribute("filter");
      svgReleVal.textContent = "OFF";
      svgReleVal.setAttribute("fill", "#94a3b8");
    }

    const svgLedR = document.getElementById("svg-led-rojo");
    if (state.alerta_nivel_critico) {
      svgLedR.setAttribute("fill", "#ef4444");
      svgLedR.setAttribute("filter", "url(#glow-red)");
    } else {
      svgLedR.setAttribute("fill", "#7f1d1d");
      svgLedR.removeAttribute("filter");
    }

    setText("emb-hs",  `${state.humedad_suelo_pct.toFixed(1)} %`);
    setText("emb-ta",  `${state.temperatura_c.toFixed(1)} °C`);
    setText("emb-ha",  `${state.humedad_aire_pct.toFixed(0)} %`);
    setText("emb-nt",  `${state.nivel_tanque_pct.toFixed(1)} %`);
    setText("emb-rs",  `${state.radiacion_pct.toFixed(0)} %`);
    setText("emb-vpd", `${state.vpd_kpa.toFixed(2)} kPa`);
    setText("emb-act", `Bomba: ${state.bomba_activa ? "ENCENDIDA" : "APAGADA"} | Válvula: ${state.valvula_angulo}° | Modo: ${state.modo_operacion}`);
  }

  // 4. Actualizar Panel Izquierdo 3D (Entradas + Cajas Numéricas) con dirty-check
  const adcSuelo = Math.round((state.humedad_suelo_pct / 100.0) * 4095);
  const voltSuelo = ((adcSuelo / 4095) * 3.3).toFixed(2);
  setText("val-suelo", `${state.humedad_suelo_pct.toFixed(1)}%`);
  setInputVal("num-suelo", state.humedad_suelo_pct.toFixed(1));
  setText("adc-suelo", `ADC: ${adcSuelo} (${voltSuelo}V)`);

  const lux = Math.round((state.radiacion_pct / 100.0) * 10000);
  setText("val-ldr", `${state.radiacion_pct.toFixed(0)}%`);
  setInputVal("num-ldr", Math.round(state.radiacion_pct));
  setText("adc-ldr", `~${lux.toLocaleString()} lux (PAR)`);

  const tofMs = (((2.0 * state.distancia_tanque_cm) / 100.0) / 343.0 * 1000.0).toFixed(2);
  setText("val-tanque", `${state.nivel_tanque_pct.toFixed(1)}%`);
  setInputVal("num-distancia", Math.round(state.distancia_tanque_cm));
  setText("dist-tanque", `Dist: ${state.distancia_tanque_cm.toFixed(0)} cm`);
  setText("ui-tof-ms", `${tofMs} ms`);

  setText("val-temp", `${state.temperatura_c.toFixed(1)} °C`);
  setInputVal("num-temp", state.temperatura_c.toFixed(1));
  setText("val-hr", `${state.humedad_aire_pct.toFixed(0)} %`);
  setInputVal("num-hr", Math.round(state.humedad_aire_pct));
  let vpdEstado = "Óptimo";
  if (state.vpd_kpa > 1.5) vpdEstado = "Estrés";
  else if (state.vpd_kpa < 0.5) vpdEstado = "Húmedo";
  setText("val-vpd", `VPD ${state.vpd_kpa.toFixed(2)} kPa (${vpdEstado})`);

  // Mini HUD superior (cuando los paneles están plegados en Vista Limpia)
  setText("mini-suelo", `${state.humedad_suelo_pct.toFixed(1)}%`);
  setText("mini-tanque", `${state.nivel_tanque_pct.toFixed(0)}%`);
  setText("mini-clima", `${state.temperatura_c.toFixed(1)}°C`);
  setText("mini-bomba", state.bomba_activa ? `ON (${state.valvula_angulo}°)` : "OFF");
  setStyle("mini-bomba", "color", state.bomba_activa ? "#34d399" : "#94a3b8");

  // 5. Actualizar Caja "¿Por qué?" en Panel Derecho 3D (Sección 8.2)
  const dec = explicarDecision(state);
  setClass("decision-card", "decision-box " + (dec.nivel === "ok" ? "" : dec.nivel));
  setText("dec-title", dec.titulo);
  setStyle("dec-title", "color", dec.nivel === "err" ? "#fb7185" : (dec.nivel === "warn" ? "#fbbf24" : (dec.nivel === "info" ? "#38bdf8" : "#34d399")));
  setText("dec-phrase", dec.frase);
  setStyle("dec-tank-warn", "display", dec.avisoTanque ? "block" : "none");
  if (dec.avisoTanque) setText("dec-tank-warn", dec.avisoTanque);
  setStyle("dec-valve-warn", "display", (state.bomba_activa && state.valvula_angulo === 0) ? "block" : "none");
  setText("fsm-mode-badge", state.modo_operacion);

  setClass("quick-btn-auto", state.modo_operacion === "AUTOMATICO" ? "cam-btn active" : "cam-btn");
  setClass("quick-btn-man", state.modo_operacion === "MANUAL" ? "cam-btn active" : "cam-btn");
  setInputVal("quick-servo-sld", state.valvula_angulo);

  // 6. Actualizar App Móvil Kodular solo cuando el modal está abierto o forceAll
  const kodularOpen = forceAll || (getEl("kodular-modal-backdrop") && getEl("kodular-modal-backdrop").classList.contains("open"));
  if (kodularOpen) {
    setText("k-suelo", `${state.humedad_suelo_pct.toFixed(1)} %`);
    if (state.humedad_suelo_pct < UMBRAL_RIEGO_INICIO) {
      setText("k-badge-suelo", "Suelo Seco (Riego)");
      setClass("k-badge-suelo", "k-badge k-err");
    } else if (state.humedad_suelo_pct >= UMBRAL_RIEGO_CORTE) {
      setText("k-badge-suelo", "Capacidad Campo");
      setClass("k-badge-suelo", "k-badge k-ok");
    } else {
      setText("k-badge-suelo", "Histeresis Estable");
      setClass("k-badge-suelo", "k-badge k-ok");
    }

    setText("k-clima", `${state.temperatura_c.toFixed(1)} °C`);
    setText("k-badge-vpd", `VPD ${state.vpd_kpa.toFixed(2)} kPa`);
    setClass("k-badge-vpd", state.vpd_kpa > 1.5 ? "k-badge k-warn" : "k-badge k-ok");

    setText("k-tanque", `${state.nivel_tanque_pct.toFixed(1)} %`);
    if (state.tanque_bloqueado) {
      setText("k-badge-tanque", "¡BLOQUEO <15%!");
      setClass("k-badge-tanque", "k-badge k-err");
    } else if (state.alerta_nivel_critico) {
      setText("k-badge-tanque", "Alerta Nivel Bajo");
      setClass("k-badge-tanque", "k-badge k-warn");
    } else {
      setText("k-badge-tanque", "Reserva Segura");
      setClass("k-badge-tanque", "k-badge k-ok");
    }

    setText("k-ldr", `${state.radiacion_pct.toFixed(0)} %`);

    const isAuto = state.modo_operacion === "AUTOMATICO";
    setText("k-modo-pill", state.modo_operacion);
    setText("btn-k-modo", isAuto ? "Cambiar a Modo MANUAL" : "Volver a Modo AUTOMÁTICO");
    setClass("btn-k-modo", isAuto ? "mode-switch-btn" : "mode-switch-btn manual");

    getEl("btn-k-on").disabled = isAuto;
    getEl("btn-k-off").disabled = isAuto;
    getEl("sld-k-servo").disabled = isAuto;
    getEl("sld-k-servo").value = state.valvula_angulo;
    setText("k-servo-lbl", `${state.valvula_angulo}°`);
  }

  // 7. Salidas y Cadena Causal
  setClass("hud-led-verde", state.bomba_activa ? "led-dot green-on" : "led-dot");
  setClass("hud-led-rojo", state.alerta_nivel_critico ? "led-dot red-on" : "led-dot");

  setText("hud-txt-bomba", state.bomba_activa ? "Encendida" : "Apagada");
  setStyle("hud-txt-bomba", "color", state.bomba_activa ? "#34d399" : "#94a3b8");

  setText("hud-txt-alerta", state.alerta_nivel_critico ? "Encendido" : "Apagado");
  setStyle("hud-txt-alerta", "color", state.alerta_nivel_critico ? "#fb7185" : "#34d399");

  setText("hud-txt-servo", state.valvula_angulo === 0 ? "Cerrada" : `${state.valvula_angulo}°`);
  setText("hud-txt-rele", state.bomba_activa ? "alta" : "baja");

  // Cadena causal inferior
  const flowComplete = state.bomba_activa && state.valvula_angulo > 0;
  setText("chain-ang-lbl", `${state.valvula_angulo}°`);
  setClass("chain-rele", state.bomba_activa ? "chain-step active" : (state.tanque_bloqueado ? "chain-step alert" : "chain-step"));
  setClass("chain-bomba", state.bomba_activa ? "chain-step active" : "chain-step");
  setClass("chain-valvula", state.valvula_angulo > 0 ? "chain-step active" : "chain-step");
  setClass("chain-cultivo", flowComplete ? "chain-step active" : "chain-step");
  setClass("arr-2", state.bomba_activa ? "chain-arrow active" : "chain-arrow");
  setClass("arr-3", state.bomba_activa ? "chain-arrow active" : "chain-arrow");
  setClass("arr-4", flowComplete ? "chain-arrow active" : "chain-arrow");
  setClass("arr-5", flowComplete ? "chain-arrow active" : "chain-arrow");

  // Etiquetas 3D compatibles + marcadores CSS2D
  if (state.mostrar_labels_3d) {
    setText("c2d-det-estanque", `${state.nivel_tanque_pct.toFixed(0)}% · d=${state.distancia_tanque_cm.toFixed(0)}cm · ToF=${tofMs}ms`);
    setText("c2d-det-bomba", `Relé GPIO 2 · ${state.bomba_activa ? "ON" : "OFF"}`);
    setText("c2d-det-valvula", `SG90 GPIO 13 · ${state.valvula_angulo}°`);
    setText("c2d-det-invernadero", flowComplete ? "Goteo Activo" : "En espera");
    setText("c2d-det-suelo", `GPIO 34 · ${state.humedad_suelo_pct.toFixed(1)}%`);
    setText("c2d-det-clima", `${state.temperatura_c.toFixed(1)}°C · ${state.humedad_aire_pct.toFixed(0)}% HR · VPD ${state.vpd_kpa}kPa`);
    setText("c2d-det-gabinete", `${state.modo_operacion} · ${dec.titulo}`);
  }

  // 8. Interfaz Mide / Decide / Hace (js/04_interfaz.js)
  if (typeof actualizarUIExtra === "function") actualizarUIExtra(dec);
}

function toggleModoOperacion() {
  state.modo_operacion = state.modo_operacion === "AUTOMATICO" ? "MANUAL" : "AUTOMATICO";
  logSerial(`[HTTP POST]: /api/control?modo=${state.modo_operacion}`, "info");
  ejecutarAlgoritmoRiego();
}

function setModoDirecto(m) {
  state.modo_operacion = m;
  logSerial(`[HTTP POST]: /api/control?modo=${m}`, "info");
  ejecutarAlgoritmoRiego();
}

function setModoYAccion(encender) {
  state.modo_operacion = "MANUAL";
  state.bomba_activa = encender;
  state.valvula_angulo = encender ? 90 : 0;
  logSerial(`[HTTP POST]: /api/control?modo=MANUAL&bomba=${encender ? 1 : 0}`, "info");
  ejecutarAlgoritmoRiego();
}

function controlManualBomba(encender) {
  if (state.modo_operacion !== "MANUAL") return;
  state.bomba_activa = encender;
  if (encender && state.valvula_angulo === 0) state.valvula_angulo = 90;
  logSerial(`[HTTP POST]: /api/control?bomba=${encender ? 1 : 0}`, "info");
  ejecutarAlgoritmoRiego();
}

function controlManualServo(angulo) {
  if (state.modo_operacion !== "MANUAL") return;
  state.valvula_angulo = parseInt(angulo, 10);
  ejecutarAlgoritmoRiego();
}

function rellenarEstanque() {
  state.distancia_tanque_cm = 25.0;
  document.getElementById("sld-distancia").value = 25;
  logSerial("[SISTEMA]: Estanque rellenado al 87.5% (Distancia: 25 cm)", "info");
  ejecutarAlgoritmoRiego();
}

function aplicarEscenario(tipo) {
  state.modo_operacion = "AUTOMATICO";
  if (tipo === "seco") {
    state.humedad_suelo_pct = 28.0;
    state.radiacion_pct = 55.0;
    state.distancia_tanque_cm = 45.0;
    logSerial("[ESCENARIO]: Suelo seco (28%) -> Inicio automático de riego (Válvula 60°)", "info");
  } else if (tipo === "severo") {
    state.humedad_suelo_pct = 15.0;
    state.radiacion_pct = 90.0;
    state.temperatura_c = 32.0;
    state.humedad_aire_pct = 42.0;
    state.distancia_tanque_cm = 45.0;
    logSerial("[ESCENARIO]: Estrés severo (15% suelo + 90% sol) -> Apertura total 90°", "warn");
  } else if (tipo === "capacidad") {
    state.humedad_suelo_pct = 74.0;
    state.distancia_tanque_cm = 50.0;
    logSerial("[ESCENARIO]: Capacidad de campo alcanzada (74%) -> Corte por histeresis", "info");
  } else if (tipo === "critico") {
    state.humedad_suelo_pct = 22.0;
    state.distancia_tanque_cm = 182.0;
    logSerial("[ESCENARIO]: Estanque vacío (182 cm / 9%) -> Enclavamiento de seguridad activo!", "err");
  }

  document.getElementById("sld-suelo").value = state.humedad_suelo_pct;
  document.getElementById("sld-ldr").value = state.radiacion_pct;
  document.getElementById("sld-distancia").value = state.distancia_tanque_cm;
  document.getElementById("sld-temp").value = state.temperatura_c;
  document.getElementById("sld-hr").value = state.humedad_aire_pct;
  state.vpd_kpa = calcularVPD(state.temperatura_c, state.humedad_aire_pct);
  ejecutarAlgoritmoRiego();
}

function toggleFisicaContinua() {
  state.fisica_continua = !state.fisica_continua;
  const btn = document.getElementById("btn-fisica");
  if (btn) {
    btn.textContent = state.fisica_continua ? "Pausa" : "Seguir";
    btn.classList.toggle("paused", !state.fisica_continua);
  }
  const w = document.getElementById("w-play-icon");
  if (w) w.textContent = state.fisica_continua ? "⏸" : "▶";
}

function cambiarVelocidadTiempo() {
  state.velocidad_tiempo = state.velocidad_tiempo === 1 ? 10 : 1;
  const btn = document.getElementById("btn-vel");
  if (btn) {
    btn.textContent = "×" + state.velocidad_tiempo;
    btn.classList.toggle("fast", state.velocidad_tiempo > 1);
  }
}

// Orden manual (equivale a POST /api/control desde la app Kodular).
// bomba: true/false/null (no cambiar) · angulo: 0/60/90/null (no cambiar)
function ordenManual(bomba, angulo) {
  state.modo_operacion = "MANUAL";
  if (bomba !== null) state.bomba_activa = bomba;
  if (angulo !== null) state.valvula_angulo = angulo;
  const q = [bomba !== null ? `bomba=${bomba ? 1 : 0}` : "", angulo !== null ? `valvula=${angulo}` : ""].filter(Boolean).join("&");
  logSerial(`[HTTP POST]: /api/control?modo=MANUAL&${q}`, "info");
  ejecutarAlgoritmoRiego();
}
