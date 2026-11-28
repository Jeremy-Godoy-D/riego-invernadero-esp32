// "SIMULAR UN DÍA": 24 horas en ~2 minutos.
// El sol sale a las 6:00 y se pone a las 18:00; la LDR, la temperatura y la humedad del aire
// lo siguen. Con el sol el suelo se seca, y en algún momento de la tarde el ESP32 decide
// regar solo. Es la mejor demostración para una exposición: no hay que tocar nada.
// Parte de simulacion3d/ (ver LEEME.md).

const dia = { activo: false, hora: 6 };
const HORAS_POR_SEGUNDO = 24 / 120;

function toggleSimularDia() {
  dia.activo = !dia.activo;
  const btn = document.getElementById("btn-dia");
  if (btn) btn.classList.toggle("on", dia.activo);
  document.body.classList.toggle("modo-dia", dia.activo);
  if (dia.activo) {
    dia.hora = 6;
    state.modo_operacion = "AUTOMATICO";
    state.humedad_suelo_pct = 58;
    state.distancia_tanque_cm = 40;
    if (!state.fisica_continua) toggleFisicaContinua();
    logSerial("[DÍA SIMULADO]: 06:00 — amanece. El ESP32 vigila el suelo durante todo el día.", "info");
    avanzarDia(0);
    ejecutarAlgoritmoRiego();
  }
}

function avanzarDia(dt) {
  if (!dia.activo) return;
  dia.hora += dt * HORAS_POR_SEGUNDO;
  if (dia.hora >= 30) {                         // 6:00 del día siguiente → fin
    toggleSimularDia();
    logSerial("[DÍA SIMULADO]: terminó el ciclo de 24 h.", "info");
    return;
  }
  const h = dia.hora % 24;
  const sol = h > 6 && h < 18 ? Math.sin(((h - 6) / 12) * Math.PI) : 0;
  state.radiacion_pct = Math.max(1, Math.round(sol * 96));
  state.temperatura_c = Math.round((15 + 16 * sol) * 10) / 10;
  state.humedad_aire_pct = Math.round(88 - 46 * sol);
  state.vpd_kpa = calcularVPD(state.temperatura_c, state.humedad_aire_pct);
  setInputVal("sld-ldr", state.radiacion_pct);
  setInputVal("sld-temp", state.temperatura_c);
  setInputVal("sld-hr", state.humedad_aire_pct);
  const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
  setText("reloj-dia", `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`);
}
