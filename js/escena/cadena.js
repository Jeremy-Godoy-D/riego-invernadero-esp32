// CADENA CAUSA → EFECTO
// La lógica (03_logica.js) cambia `state` al instante. La escena lo cuenta en orden, para que
// cada efecto aparezca DESPUÉS de su causa:
//   1. el pulso del sensor viaja al ESP32
//   2. el chip muestra la comparación ("32 % < 40 %")
//   3. sale la orden por GPIO 2 → el relé hace clic → la corriente llega a la bomba
//   4. la bomba acelera y el agua avanza por la tubería hasta la válvula
//   5. sale la orden por GPIO 13 → el servo gira la válvula → el agua sigue hasta los goteros
// Todo lo que se ve en 3D sale de este objeto `v` (estado visual).
import { suavizar, clamp, etiqueta } from "./util.js";
import { POS } from "./config.js";

export function crearCadena(ctx) {
  const v = {
    releOn: false, motorOn: false, ledV: false, omega: 0, presion: 0,
    fillUp: 0, fillDown: 0, caudal: 0, goteo: 0,
    servoAng: 0, servoObjetivo: 0,
    act: { cpu0: 0.2, cpu1: 0.2, adc: 0, ledc: 0, gpio: 0, rmt: 0, ram: 0.15, rf: 0 },
  };
  const W = () => ctx.cables;
  const esp = () => ctx.gab.esp;

  // Burbuja de decisión sobre el gabinete
  const burbuja = etiqueta("", "lbl3d burbuja");
  burbuja.position.set(POS.gabinete[0], 5.25, POS.gabinete[2]);
  burbuja.visible = false;
  ctx.scene.add(burbuja);
  let burbujaT = 0;

  function textoDecision(s) {
    const h = s.humedad_suelo_pct.toFixed(0), r = s.radiacion_pct.toFixed(0);
    if (s.tanque_bloqueado) return [`Tanque a ${s.distancia_tanque_cm.toFixed(0)} cm ≥ 170 cm`, "Bloquear la bomba", "err"];
    if (s.modo_operacion === "MANUAL") return ["Orden manual", s.bomba_activa ? `Bomba encendida, válvula a ${s.valvula_angulo}°` : "Bomba apagada", "info"];
    if (s.bomba_activa && s.valvula_angulo >= 90)
      return [s.humedad_suelo_pct < 20 ? `Suelo ${h} % < 20 %` : `Suelo ${h} % < 40 % y sol ${r} % > 75 %`, "Regar al máximo (90°)", "warn"];
    if (s.bomba_activa) return [`Suelo ${h} % < 40 %`, `Regar con la válvula a ${s.valvula_angulo}°`, "ok"];
    if (s.humedad_suelo_pct >= 70) return [`Suelo ${h} % ≥ 70 %`, "Cortar el riego", "info"];
    return [`Suelo ${h} % entre 40 y 70 %`, "Seguir como está", "info"];
  }
  function mostrarBurbuja(s) {
    const [cond, accion, nivel] = textoDecision(s);
    burbuja.userData.div.className = "lbl3d burbuja " + nivel;
    burbuja.userData.div.innerHTML = `<small>El ESP32 compara</small><b>${cond}</b><span>${accion}</span>`;
    burbuja.visible = true; burbujaT = 3.8;
    v.act.cpu1 = 1; v.act.ram = 0.8;
  }

  // ---- Secuencia de una decisión ----
  let prev = null, enCurso = 0;
  function iniciarCadena(s, objetivo) {
    enCurso++;
    const id = enCurso;
    const sensor = s.tanque_bloqueado ? "echo" : "suelo";
    const pinSensor = sensor === "echo" ? "D18" : "D34";
    if (ctx.seguirAccion) ctx.volarA("gabinete");
    W()[sensor].emit(true, () => {
      if (id !== enCurso) return;
      esp().pulsoPin(pinSensor); v.act[sensor === "echo" ? "gpio" : "adc"] = 1;
      mostrarBurbuja(s);
      setTimeout(() => {
        if (id !== enCurso) return;
        // Orden al relé (GPIO 2) y al piloto verde (GPIO 19)
        esp().pulsoPin("D2"); esp().pulsoPin("D19"); v.act.gpio = 1;
        W().ledV.emit(false, () => { v.ledV = objetivo.bomba; });
        W().rele.emit(false, () => {
          v.releOn = objetivo.bomba;
          if (ctx.seguirAccion) ctx.volarA("bomba");
          W().potencia.emit(false, () => { v.motorOn = objetivo.bomba; });
          W().potenciaN.emit(false);
        });
        // Orden al servo (GPIO 13), un poco después
        setTimeout(() => {
          if (id !== enCurso) return;
          esp().pulsoPin("D13"); v.act.ledc = 1;
          W().servo.emit(false, () => {
            v.servoObjetivo = objetivo.angulo;
            if (ctx.seguirAccion) { ctx.volarA("valvula"); setTimeout(() => ctx.seguirAccion && ctx.volarA("invernadero"), 2600); }
          });
        }, 450);
      }, 700);
    });
  }

  // ---- Lecturas periódicas (cada 2 s, como main.py) ----
  let lecturaT = 0, ecoT = -1;
  function lecturas(dt) {
    lecturaT += dt;
    if (lecturaT >= 2) {
      lecturaT = 0;
      esp().pulsoPin("D5", 0.7); v.act.gpio = Math.max(v.act.gpio, 0.6);
      W().trig.emit(false, () => { ecoT = 0.15; });
      W().suelo.emit(true, () => { esp().pulsoPin("D34", 0.7); v.act.adc = 1; });
      W().ldr.emit(true, () => { esp().pulsoPin("D35", 0.7); v.act.adc = 1; });
      W().dht.emit(true, () => { esp().pulsoPin("D4", 0.7); v.act.rmt = 1; });
      setTimeout(() => { v.act.rf = 1; v.act.cpu0 = 1; }, 1200);   // telemetría Wi-Fi a la app
    }
    if (ecoT > 0) { ecoT -= dt; if (ecoT <= 0) W().echo.emit(true, () => { esp().pulsoPin("D18", 0.7); v.act.gpio = Math.max(v.act.gpio, 0.7); }); }
  }

  function update(s, dt) {
    const objetivo = { bomba: s.bomba_activa, angulo: s.valvula_angulo, bloqueo: s.tanque_bloqueado, modo: s.modo_operacion };
    if (!prev) {                       // primer cuadro: sin animación
      Object.assign(v, { releOn: objetivo.bomba, motorOn: objetivo.bomba, ledV: objetivo.bomba, servoAng: objetivo.angulo, servoObjetivo: objetivo.angulo,
        omega: objetivo.bomba ? 1 : 0, fillUp: objetivo.bomba ? 1 : 0, fillDown: objetivo.bomba && objetivo.angulo > 0 ? 1 : 0 });
    } else if (prev.bomba !== objetivo.bomba || prev.angulo !== objetivo.angulo || prev.bloqueo !== objetivo.bloqueo || prev.modo !== objetivo.modo) {
      iniciarCadena(s, objetivo);
    }
    prev = objetivo;
    if (ctx.cables) lecturas(dt);

    // Servo SG90: ~60° cada 0,1 s
    const paso = 600 * dt, dif = v.servoObjetivo - v.servoAng;
    v.servoAng = Math.abs(dif) <= paso ? v.servoObjetivo : v.servoAng + Math.sign(dif) * paso;
    const apertura = 1 - Math.cos((clamp(v.servoAng, 0, 90) * Math.PI) / 180);
    // Bomba: arranca y frena con inercia
    v.omega = suavizar(v.omega, v.motorOn ? 1 : 0, v.motorOn ? 2.2 : 1.4, dt);
    const empuja = v.omega > 0.4;
    // El agua avanza (o retrocede al detenerse)
    v.fillUp = clamp(v.fillUp + (empuja ? dt * 0.8 * v.omega : -dt * 0.35), 0, 1);
    const pasa = empuja && v.fillUp > 0.98 && apertura > 0.03;
    v.fillDown = clamp(v.fillDown + (pasa ? dt * (0.25 + 0.45 * apertura) : -dt * 0.3), 0, 1);
    v.caudal = suavizar(v.caudal, pasa ? apertura * v.omega : 0, 3, dt);
    v.goteo = suavizar(v.goteo, v.fillDown > 0.98 ? v.caudal : 0, 2, dt);
    v.presion = v.omega * v.fillUp * (1.15 - 0.45 * apertura);
    // Actividad del chip: se apaga sola
    for (const k in v.act) v.act[k] = Math.max(k === "cpu0" || k === "cpu1" ? 0.2 : (k === "ram" ? 0.15 : 0), v.act[k] - dt * 0.9);
    // Burbuja
    if (burbujaT > 0) { burbujaT -= dt; if (burbujaT <= 0) burbuja.visible = false; }
  }

  return { v, update, burbuja };
}
