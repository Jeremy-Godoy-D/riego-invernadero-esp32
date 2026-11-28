// SIMULACIÓN FÍSICA + BUCLE PRINCIPAL
// El suelo se seca con el sol, el riego lo moja y vacía el estanque. Corre siempre,
// aunque la vista 3D esté oculta o no cargue: así Wokwi y Kodular siguen sincronizados.
// Parte de simulacion3d/ (ver LEEME.md). La escena 3D (js/escena/main.js) se engancha
// a este bucle con window.escena3d.frame(dt, now).

let domSyncAccum = 0;

function simularFisica(dt) {
  if (!state.fisica_continua) return;
  dt *= state.velocidad_tiempo || 1;
  if (typeof avanzarDia === "function") avanzarDia(dt);   // modo "Simular un día" (js/06_dia.js)

  state.sim_seconds += dt;
  domSyncAccum += dt;

  // El suelo solo se moja cuando el agua REALMENTE llega a las plantas (goteo en la escena 3D),
  // y el tanque solo baja cuando la bomba de verdad está empujando agua. Sin escena 3D visible
  // (pestaña Wokwi), se usa directamente lo que ordenó el ESP32.
  const vis = vistaActual !== "wokwi" && window.escena3d ? window.escena3d.cadena.v : null;
  const ordenado = state.bomba_activa && state.valvula_angulo > 0 ? Math.min(1, state.valvula_angulo / 90.0) : 0;
  const goteo = vis ? vis.goteo : ordenado;
  const bombeo = vis ? vis.caudal : ordenado;

  let changed = false;
  if (bombeo > 0.01) {
    state.distancia_tanque_cm = Math.min(195.0, state.distancia_tanque_cm + bombeo * 1.4 * dt);
    changed = true;
  }
  if (goteo > 0.02) {
    state.humedad_suelo_pct = Math.min(100.0, state.humedad_suelo_pct + goteo * 2.2 * dt);
    changed = true;
  } else {
    const evap = (state.radiacion_pct / 100.0) * 0.45 * dt;
    if (state.humedad_suelo_pct > 5.0) {
      state.humedad_suelo_pct = Math.max(0.0, state.humedad_suelo_pct - evap);
      changed = true;
    }
  }

  if (changed) {
    // La máquina de estados se evalúa en cada paso; los textos se refrescan ~2 veces por segundo
    const refrescar = domSyncAccum >= 0.45;
    if (refrescar) {
      domSyncAccum = 0;
      if (vistaActual === "wokwi") {
        const mins = String(Math.floor(state.sim_seconds / 60)).padStart(2, "0");
        const secs = (state.sim_seconds % 60).toFixed(1).padStart(4, "0");
        setText("w-sim-clock", `${mins}:${secs}`);
      }
      const sS = getEl("sld-suelo"), sD = getEl("sld-distancia");
      if (sS && document.activeElement !== sS) sS.value = state.humedad_suelo_pct.toFixed(1);
      if (sD && document.activeElement !== sD) sD.value = Math.round(state.distancia_tanque_cm);
    }
    ejecutarAlgoritmoRiego(!refrescar);
  }
}

function checkAutoCollapseDocks() {
  const narrow = window.innerWidth < 1100;
  const pares = [["dock-left-3d", "btn-collapse-left", "›", "‹"], ["dock-right-3d", "btn-collapse-right", "‹", "›"]];
  pares.forEach(([d, b, abierto, cerrado]) => {
    document.getElementById(d).classList.toggle("collapsed", narrow);
    const btn = document.getElementById(b);
    btn.classList.toggle("collapsed", narrow);
    btn.textContent = narrow ? abierto : cerrado;
  });
  syncCleanViewState();
}
window.addEventListener("resize", checkAutoCollapseDocks);

// ---- Bucle principal único ----
let _ultimo = performance.now();
let _serialTimer = 0;

function bucle(now) {
  requestAnimationFrame(bucle);
  const dt = Math.min((now - _ultimo) / 1000, 0.1);
  _ultimo = now;

  if (domDirtyFromInput) {
    domDirtyFromInput = false;
    actualizarInterfazDOM();
  }
  simularFisica(dt);

  _serialTimer += dt;
  if (_serialTimer >= 3.0) {
    _serialTimer = 0;
    logSerial(`[TELEMETRÍA] Suelo: ${state.humedad_suelo_pct.toFixed(1)}% | Clima: ${state.temperatura_c.toFixed(1)}°C, ${state.humedad_aire_pct.toFixed(0)}% HR, VPD: ${state.vpd_kpa} kPa | Tanque: ${state.nivel_tanque_pct.toFixed(1)}% (Dist: ${state.distancia_tanque_cm.toFixed(0)}cm) | Bomba: ${state.bomba_activa ? "ON" : "OFF"} | Servo: ${state.valvula_angulo}° | Modo: ${state.modo_operacion}`);
  }

  // La escena 3D solo se dibuja con su pestaña visible (la lógica sigue corriendo)
  if (vistaActual !== "wokwi" && window.escena3d) window.escena3d.frame(dt, now);
}

checkAutoCollapseDocks();
logSerial("==================================================", "info");
logSerial(" ESTACIÓN AGROMETEOROLÓGICA Y RIEGO EN MICROPYTHON", "info");
logSerial("==================================================", "info");
logSerial("[WiFi]: Conectado exitosamente. IP: 10.0.1.15", "info");
logSerial("[HTTP]: Servidor REST API activo en puerto 80.", "info");
ejecutarAlgoritmoRiego();
requestAnimationFrame(bucle);
