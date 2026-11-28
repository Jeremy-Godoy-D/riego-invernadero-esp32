// CABLEADO + PULSOS DE INFORMACIÓN
// Cada cable va del componente al pin exacto del ESP32: baja, corre por la canaleta, entra
// al gabinete por un prensaestopas y llega a su conector Dupont. Por los cables viajan
// pulsos de luz: HACIA el ESP32 cuando lee un sensor, DESDE el ESP32 cuando da una orden.
import { THREE, mat, matU, rutaCodos, tubo } from "../util.js";
import { COLOR, ZANJA_Z } from "../config.js";

const _geoPulso = new THREE.SphereGeometry(0.075, 12, 8);

function cable(puntos, color, radio = 0.028, duracion = 0.9) {
  const curva = rutaCodos(puntos, 0.12);
  const largo = curva.getLength();
  const { mesh } = tubo(curva, radio, mat({ color, roughness: 0.55, emissive: color, emissiveIntensity: 0.08 }), Math.max(64, Math.round(largo * 10)), 6);
  const pMat = matU({ color: 0xffffff, emissive: color, emissiveIntensity: 2.5, toneMapped: false });
  const pulsos = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(_geoPulso, pMat);
    p.visible = false; p.userData = { t: 0, haciaESP: true, alLlegar: null };
    mesh.add(p); pulsos.push(p);
  }
  return {
    mesh, curva,
    /** haciaESP: true = lectura (componente → ESP32); false = orden (ESP32 → componente). */
    emit(haciaESP, alLlegar) {
      const p = pulsos.find(q => !q.visible);
      if (!p) { if (alLlegar) setTimeout(alLlegar, duracion * 1000); return; }
      Object.assign(p.userData, { t: 0, haciaESP, alLlegar: alLlegar || null });
      p.visible = true;
    },
    update(dt) {
      for (const p of pulsos) {
        if (!p.visible) continue;
        p.userData.t += dt / duracion;
        if (p.userData.t >= 1) {
          p.visible = false;
          const cb = p.userData.alLlegar; p.userData.alLlegar = null;
          if (cb) cb();
          continue;
        }
        const u = p.userData.haciaESP ? p.userData.t : 1 - p.userData.t;
        curva.getPointAt(u, p.position);
      }
    },
  };
}

export function construirCableado(ctx) {
  const { scene, anclas: A, gab } = ctx;
  const g = new THREE.Group();
  scene.add(g);
  const Z = ZANJA_Z, gl = gab.glandas;
  const yZ = i => 0.06 + i * 0.012;
  // Tramo final: del prensaestopas sube por el costado de la placa (sin cruzarla) y entra al pin
  const lado = destino => (destino.x < gab.espCentro.x ? gab.espCentro.x - 0.78 : gab.espCentro.x + 0.78);
  const entrada = (gland, destino, dz = 0) => {
    const zc = destino.z + 0.12, xl = lado(destino) + dz * 0.5;
    return [[gland.x, 0.07, Z + 0.25], [gland.x, 0.07, gland.z + dz], [gland.x, gland.y, gland.z + dz],
      [gland.x, gland.y + 0.25, zc], [xl, gland.y + 0.25, zc], [xl, destino.y, zc], [destino.x, destino.y, destino.z]];
  };
  const W = {};
  // --- Sensores (lectura) ---
  const h = A.hcsr04;
  W.trig = cable([[h.x - 0.08, h.y, h.z], [h.x - 0.08, h.y, 1.65], [h.x - 0.08, yZ(0), 1.65], [h.x - 0.08, yZ(0), Z - 0.1], [gl[0].x - 0.06, yZ(0), Z - 0.1], ...entrada({ ...gl[0], x: gl[0].x - 0.06 }, gab.pin("D5"), -0.06)], COLOR.trig);
  W.echo = cable([[h.x + 0.08, h.y, h.z], [h.x + 0.08, h.y, 1.65], [h.x + 0.08, yZ(1), 1.65], [h.x + 0.08, yZ(1), Z + 0.02], [gl[0].x + 0.06, yZ(1), Z + 0.02],
    [gl[0].x + 0.06, 0.07, Z + 0.25], [gl[0].x + 0.06, 0.07, gl[0].z], [gl[0].x + 0.06, gl[0].y, gl[0].z], [gl[0].x + 0.06, gl[0].y + 0.3, gl[0].z + 0.25],
    [gab.proto.x, gab.proto.y - 0.2, gl[0].z + 0.25], [gab.proto.x, gab.proto.y, gab.proto.z + 0.05], [gab.proto.x - 0.25, gab.proto.y + 0.2, gab.pin("D18").z + 0.12],
    [gab.espCentro.x + 0.84, gab.proto.y + 0.2, gab.pin("D18").z + 0.12], [gab.espCentro.x + 0.84, gab.pin("D18").y, gab.pin("D18").z + 0.12], gab.pin("D18").toArray()], COLOR.echo);
  const s = A.suelo;
  W.suelo = cable([[s.x, s.y, s.z], [s.x, s.y + 0.1, 2.85], [s.x, yZ(2), 2.85], [s.x, yZ(2), Z + 0.12], [gl[1].x - 0.08, yZ(2), Z + 0.12], ...entrada({ ...gl[1], x: gl[1].x - 0.08 }, gab.pin("D34"), -0.08)], COLOR.suelo);
  const d = A.dht;
  W.dht = cable([[d.x, d.y, d.z], [d.x, yZ(3), d.z], [0.15, yZ(3), d.z], [0.15, yZ(3), Z - 0.12], [gl[1].x, yZ(3), Z - 0.12], ...entrada(gl[1], gab.pin("D4"))], COLOR.dht);
  const l = A.ldr;
  W.ldr = cable([[l.x, l.y, l.z], [l.x, yZ(4), l.z], [l.x, yZ(4), Z], [gl[1].x + 0.08, yZ(4), Z], ...entrada({ ...gl[1], x: gl[1].x + 0.08 }, gab.pin("D35"), 0.08)], COLOR.ldr);
  // --- Actuadores (órdenes) ---
  const sv = A.servo;
  W.servo = cable([[sv.x, sv.y, sv.z], [sv.x + 0.25, sv.y, sv.z - 0.25], [sv.x + 0.25, yZ(5), sv.z - 0.25], [sv.x + 0.25, yZ(5), Z + 0.06], [gl[2].x, yZ(5), Z + 0.06], ...entrada(gl[2], gab.pin("D13"))], COLOR.servo);
  const pD2 = gab.pin("D2"), xd = gab.espCentro.x + 0.7;
  W.rele = cable([gab.releIn.toArray(), [gab.releIn.x - 0.2, gab.releIn.y, gab.releIn.z + 0.1], [xd, gab.releIn.y, pD2.z + 0.12], [xd, pD2.y, pD2.z + 0.12], pD2.toArray()], COLOR.rele);
  const led = (desde, pin, dx) => { const p = gab.pin(pin), xs = gab.espCentro.x + dx, yTop = desde.y - 0.32;
    return [desde.toArray(), [desde.x, yTop, desde.z - 0.15], [xs, yTop, p.z + 0.14], [xs, p.y, p.z + 0.14], p.toArray()]; };
  W.ledV = cable(led(gab.ledV, "D19", 0.92), COLOR.ledV, 0.02);
  W.ledR = cable(led(gab.ledR, "D21", 0.98), COLOR.ledR, 0.02);
  // --- Potencia de la bomba: del relé (COM/NO) a la bomba, cable grueso rojo y negro ---
  const b = A.bombaBornera;
  [[gab.bornes.NO, 0xdc2626, -0.07], [gab.bornes.COM, 0x111827, 0.07]].forEach(([borne, col, dx], i) => {
    const pts = [borne.toArray(), [borne.x + 0.3, borne.y, borne.z + 0.2], [gl[3].x + dx, gl[3].y + 0.3, gl[3].z + 0.25], [gl[3].x + dx, gl[3].y, gl[3].z],
      [gl[3].x + dx, 0.07, gl[3].z], [gl[3].x + dx, yZ(6 + i), Z + 0.18], [b.x + dx, yZ(6 + i), Z + 0.18], [b.x + dx, yZ(6 + i), -0.5], [b.x + dx, b.y, -0.5], [b.x + dx, b.y, b.z]];
    W[i ? "potenciaN" : "potencia"] = cable(pts.reverse(), col, 0.045, 1.1);
  });
  Object.values(W).forEach(w => g.add(w.mesh));
  return {
    grupo: g, cables: W,
    update(dt) { for (const k in W) W[k].update(dt); },
  };
}
