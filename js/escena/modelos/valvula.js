// (C) VÁLVULA DE BOLA DE ½" + SERVOMOTOR SG90 — modelado en MILÍMETROS (1 unidad = 100 mm)
// Cómo funciona: el servo gira el eje; el eje gira una bola con un agujero.
//   0°  → agujero atravesado al tubo: el agua choca y no pasa.
//   60° → el agujero queda a medias: pasa la mitad (área ≈ 1 − cos 60° = 50 %).
//   90° → agujero alineado con el tubo: pasa todo.
// "Ver por dentro" corta la mitad delantera del cuerpo (plano de recorte) y vuelve
// transparente la carcasa del servo para ver sus engranajes.
import { THREE, dyn, mat, matU, M, caja, cilindro, grupoMM, canvasTex, placaTexto, etiqueta, suavizar } from "../util.js";
import { POS } from "../config.js";

/** Engranaje recto con dientes reales (extrusión de un perfil). */
function engranaje(r, dientes, grosor, material, rEje = 0.6) {
  const s = new THREE.Shape();
  const h = Math.max(0.5, r * 0.12);
  for (let i = 0; i < dientes; i++) {
    const a0 = (i / dientes) * Math.PI * 2, paso = (Math.PI * 2) / dientes;
    const pts = [[r - h, a0], [r + h * 0.4, a0 + paso * 0.18], [r + h * 0.4, a0 + paso * 0.42], [r - h, a0 + paso * 0.6]];
    pts.forEach(([rr, a], j) => (i === 0 && j === 0 ? s.moveTo : s.lineTo).call(s, Math.cos(a) * rr, Math.sin(a) * rr));
  }
  s.closePath();
  const agujero = new THREE.Path(); agujero.absarc(0, 0, rEje, 0, Math.PI * 2, true); s.holes.push(agujero);
  const geo = new THREE.ExtrudeGeometry(s, { depth: grosor, bevelEnabled: false, curveSegments: 6 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, -grosor / 2, 0);
  return new THREE.Mesh(geo, material);
}

export function construirValvula(ctx) {
  const { scene } = ctx;
  const mundo = new THREE.Group();
  mundo.position.set(...POS.valvula);
  scene.add(mundo);
  const g = grupoMM(100);
  mundo.add(g);

  // Plano de recorte (mitad delantera, z > 0) para "ver por dentro"
  const planoCorte = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  const cuerpoMat = matU({ color: 0x9aa3ad, roughness: 0.42, side: THREE.DoubleSide, clipShadows: true });
  const tuercaMat = matU({ color: 0x8b949e, roughness: 0.45, side: THREE.DoubleSide });

  // ---- Cuerpo de PVC (perfil de revolución alrededor del eje X) ----
  const perfil = [[10.65, -35], [14, -35], [14, -22], [15.5, -18], [18, -12], [19, -6], [19, 6], [18, 12], [15.5, 18], [14, 22], [14, 35], [10.65, 35],
    [10.65, 16], [13.6, 14], [13.6, -14], [10.65, -16], [10.65, -35]].map(([r, x]) => new THREE.Vector2(r, x));
  const cuerpoGeo = new THREE.LatheGeometry(perfil, 56);
  cuerpoGeo.rotateZ(-Math.PI / 2);
  const cuerpo = new THREE.Mesh(cuerpoGeo, cuerpoMat);
  cuerpo.castShadow = true;
  g.add(cuerpo);
  // Tuercas hexagonales de unión
  [-20, 20].forEach(x => { const t = cilindro(17.5, 17.5, 7, tuercaMat, 6, x, 0, 0); t.rotation.z = Math.PI / 2; g.add(t); });
  // Cuello (bonete) y tuerca prensaestopas
  g.add(cilindro(8, 9, 12, cuerpoMat, 28, 0, 22, 0));
  g.add(cilindro(9.5, 9.5, 5, tuercaMat, 6, 0, 30, 0));
  // Rótulo en el cuerpo
  const rot = placaTexto(["PVC ½\"", "PN16"], 16, 8, { color: "#1f2937", fuente: "bold 70px 'IBM Plex Sans', sans-serif", px: 256 });
  rot.position.set(0, -4, 19.2); g.add(rot);

  // ---- Bola con agujero pasante (exacta: superficie de revolución) ----
  const R = 13, rb = 6.5, hb = Math.sqrt(R * R - rb * rb);
  const pb = [];
  for (let i = 0; i <= 24; i++) { const y = hb - (2 * hb * i) / 24; pb.push(new THREE.Vector2(Math.sqrt(R * R - y * y), y)); }
  pb.push(new THREE.Vector2(rb, -hb), new THREE.Vector2(rb, hb), new THREE.Vector2(Math.sqrt(R * R - hb * hb), hb));
  const bolaGeo = new THREE.LatheGeometry(pb, 48);
  bolaGeo.rotateX(Math.PI / 2);                    // agujero a lo largo de Z (= cerrada a 0°)
  const rotor = new THREE.Group();                 // bola + eje + indicador: giran juntos
  g.add(dyn(rotor));
  const bola = new THREE.Mesh(bolaGeo, matU({ color: 0xe5e7eb, roughness: 0.12, metalness: 1, side: THREE.DoubleSide }));
  rotor.add(bola);
  // Agua dentro del agujero de la bola (solo si pasa agua)
  const aguaMat = matU({ color: 0x38bdf8, emissive: 0x0b4a6e, emissiveIntensity: 0.6, roughness: 0.1, transparent: true, opacity: 0.85 });
  const aguaBola = new THREE.Mesh(new THREE.CylinderGeometry(rb - 0.3, rb - 0.3, 2 * hb, 24), aguaMat);
  aguaBola.rotation.x = Math.PI / 2;
  rotor.add(aguaBola);
  // Eje con dos juntas tóricas
  rotor.add(cilindro(3, 3, 34, M.acero(), 20, 0, 23, 0));
  [21, 25].forEach(y => { const o = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.7, 8, 24), M.goma()); o.rotation.x = Math.PI / 2; o.position.y = y; rotor.add(o); });
  // Acople eje ↔ servo e indicador rojo (apunta en la dirección del agujero)
  rotor.add(cilindro(5.5, 5.5, 11, M.aluminio(), 24, 0, 39.5, 0));
  const indicador = caja(3, 2, 24, mat({ color: 0xdc2626, roughness: 0.4 }), 0, 35.2, 12, 0.8);
  rotor.add(indicador);

  // Asientos de teflón (blancos) a cada lado de la bola
  [-12.2, 12.2].forEach(x => { const a = new THREE.Mesh(new THREE.TorusGeometry(10.6, 1.9, 10, 40), mat({ color: 0xf8fafc, roughness: 0.6 })); a.rotation.y = Math.PI / 2; a.position.x = x; g.add(a); });

  // Agua a la entrada y a la salida de la válvula
  const aguaEntrada = cilindro(10.3, 10.3, 22, aguaMat, 24, -24, 0, 0); aguaEntrada.rotation.z = Math.PI / 2;
  const aguaSalida = cilindro(10.3, 10.3, 22, aguaMat, 24, 24, 0, 0); aguaSalida.rotation.z = Math.PI / 2;
  g.add(dyn(aguaEntrada), dyn(aguaSalida));
  // Partículas de flujo (se ven en el corte)
  const NP = 14;
  const particulas = new THREE.InstancedMesh(new THREE.SphereGeometry(1.4, 8, 6), matU({ color: 0xe0f2fe, emissive: 0x7dd3fc, emissiveIntensity: 1 }), NP);
  particulas.frustumCulled = false;
  g.add(particulas);

  // ---- Dial de ángulo bajo el indicador ----
  const dialTex = canvasTex(512, 512, (c, w, h) => {
    const cx = w / 2, cy = h / 2;
    c.clearRect(0, 0, w, h);
    c.fillStyle = "rgba(226,232,240,0.55)"; c.beginPath(); c.arc(cx, cy, 250, 0, 7); c.arc(cx, cy, 150, 0, 7, true); c.fill();
    // Ángulo 0° = hacia +Z (abajo en la textura), 90° = hacia +X (derecha)
    const zona = (a0, a1, col) => { c.fillStyle = col; c.beginPath(); c.arc(cx, cy, 245, Math.PI / 2 - a1, Math.PI / 2 - a0); c.arc(cx, cy, 160, Math.PI / 2 - a0, Math.PI / 2 - a1, true); c.fill(); };
    const rad = d => (d * Math.PI) / 180;
    zona(rad(-6), rad(6), "#64748b"); zona(rad(54), rad(66), "#3b82f6"); zona(rad(84), rad(96), "#22d3ee");
    c.font = "bold 34px 'IBM Plex Sans', sans-serif"; c.fillStyle = "#0f172a"; c.textAlign = "center"; c.textBaseline = "middle";
    [[0, "0°"], [60, "60°"], [90, "90°"]].forEach(([d, t]) => c.fillText(t, cx + Math.sin(rad(d)) * 200, cy + Math.cos(rad(d)) * 200));
  });
  const dial = new THREE.Mesh(new THREE.RingGeometry(16, 27, 48), new THREE.MeshBasicMaterial({ map: dialTex.tex, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  // Ajustar UV del anillo al cuadrado de la textura
  const uv = dial.geometry.attributes.uv, pos = dial.geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 54 + 0.5, pos.getY(i) / 54 + 0.5);
  dial.rotation.x = -Math.PI / 2; dial.position.y = 33.6;
  g.add(dial);

  // ---- Soporte (escuadra de aluminio) ----
  const alu = M.aluminio();
  [-17, 17].forEach(x => g.add(caja(3, 26, 3, alu, x, 30, -10)));
  g.add(caja(48, 3, 26, alu, 4, 44.5, 0, 0.6));

  // ---- Servomotor SG90 (montado boca abajo: su eje baja hasta el acople) ----
  const servo = new THREE.Group();
  servo.position.set(0, 46, 0);
  g.add(servo);
  const servoMat = matU({ color: 0x2563eb, roughness: 0.25, transparent: true, opacity: 0.88 }, "phys");
  // Caja principal 22,5 × 22,7 × 12,2 mm (el eje queda a 6,1 mm de un extremo)
  const cajaServo = caja(22.5, 22.7, 12.2, servoMat, 5.15, 4.5 + 22.7 / 2, 0, 0.8);
  servo.add(cajaServo);
  servo.add(cilindro(6, 6, 4.5, servoMat, 32, 0, 2.25, 0));                // torre del engranaje de salida
  servo.add(caja(32.2, 2.5, 12.2, servoMat, 5.15, 9, 0, 0.5));             // orejas de montaje
  [-11, 21.3].forEach(x => servo.add(cilindro(1, 1, 3, M.acero(), 12, x, 9, 0)));
  const etq = placaTexto(["SG90 · 9 g", "Micro Servo"], 18, 7, { color: "#e0f2fe", fuente: "bold 60px 'IBM Plex Sans', sans-serif", px: 256 });
  etq.position.set(5.15, 18, 6.2); servo.add(etq);
  // Eje estriado de salida y brazo (horn) blanco unido al acople
  servo.add(cilindro(2.4, 2.4, 6, M.plasticoB(), 16, 0, -1, 0));
  // Interior: motor, tren de engranajes y potenciómetro
  const interior = dyn(new THREE.Group()); servo.add(interior);
  const nylon = mat({ color: 0xf5f5f4, roughness: 0.5 });
  const salida = engranaje(7.2, 34, 2, nylon, 1.2); salida.position.set(0, 6.5, 0); interior.add(salida);
  const e3 = engranaje(5.6, 26, 1.6, nylon); e3.position.set(8.6, 8.8, -1.2); interior.add(e3);
  const e2 = engranaje(4.6, 22, 1.6, nylon); e2.position.set(3.4, 11, 2.4); interior.add(e2);
  const e1 = engranaje(3.8, 18, 1.4, nylon); e1.position.set(10.5, 12.8, 2); interior.add(e1);
  const pinon = engranaje(1.3, 8, 2.5, M.cobre(), 0.3); pinon.position.set(13.6, 9.6, 0); interior.add(pinon);
  interior.add(cilindro(5.8, 5.8, 13, M.aluminio(), 24, 13.6, 17.5, 0));   // motor DC
  interior.add(cilindro(4, 4, 5, mat({ color: 0x1e293b, roughness: 0.6 }), 20, 0, 13.5, 0)); // potenciómetro de realimentación
  interior.add(caja(16, 1, 10, mat({ color: 0x166534, roughness: 0.5 }), 5, 24, 0));            // placa de control
  interior.visible = false;
  // Cable de 3 hilos (marrón GND, rojo V+, naranja señal)
  ["#6b3e1f", "#dc2626", "#f97316"].forEach((col, i) => servo.add(caja(10, 1.2, 1.2, mat({ color: new THREE.Color(col) }), 21.5, 20, -1.4 + i * 1.4)));
  ctx.anclas.servo = new THREE.Vector3(POS.valvula[0] + 0.27, POS.valvula[1] + 0.66, 0);

  // ---- Dial grande en el suelo (se lee desde la vista general) ----
  const dialSuelo = canvasTex(512, 512, (c, w, h) => {
    const cx = w / 2, cy = h / 2, rad = d => (d * Math.PI) / 180;
    c.clearRect(0, 0, w, h);
    c.fillStyle = "rgba(15,23,42,0.78)"; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, 250, rad(-8), rad(98)); c.closePath(); c.fill();
    const zona = (a0, a1, col, txt) => {
      c.fillStyle = col; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, 240, Math.PI / 2 - rad(a1), Math.PI / 2 - rad(a0)); c.closePath(); c.fill();
      const m = (a0 + a1) / 2; c.save(); c.translate(cx + Math.sin(rad(m)) * 175, cy + Math.cos(rad(m)) * 175); c.rotate(-rad(m));
      c.fillStyle = "#fff"; c.font = "bold 28px 'IBM Plex Sans', sans-serif"; c.textAlign = "center"; c.fillText(txt, 0, 10); c.restore();
    };
    zona(-6, 8, "rgba(100,116,139,0.9)", "0° CERRADA");
    zona(52, 68, "rgba(59,130,246,0.9)", "60° MEDIA");
    zona(82, 96, "rgba(34,211,238,0.9)", "90° MÁX");
  });
  const piso = new THREE.Mesh(new THREE.CircleGeometry(1.05, 48), new THREE.MeshBasicMaterial({ map: dialSuelo.tex, transparent: true, depthWrite: false }));
  piso.rotation.x = -Math.PI / 2; piso.position.set(0, -POS.valvula[1] + 0.025, 0);
  mundo.add(piso);
  const agujaSuelo = dyn(new THREE.Group()); agujaSuelo.position.set(0, -POS.valvula[1] + 0.04, 0);
  const agujaMesh = caja(0.035, 0.02, 0.95, mat({ color: 0xf8fafc }), 0, 0, 0.47);
  agujaSuelo.add(agujaMesh, cilindro(0.05, 0.05, 0.03, mat({ color: 0xf8fafc }), 16));
  mundo.add(agujaSuelo);

  // ---- Osciloscopio: el pulso PWM que manda el GPIO 13 ----
  const osc = etiqueta("<canvas width='260' height='96'></canvas><div class='osc-txt'></div>", "lbl3d osc");
  osc.position.set(0.05, 1.05, 0.05);
  mundo.add(osc);
  const oscCanvas = osc.userData.div.querySelector("canvas"), oscTxt = osc.userData.div.querySelector(".osc-txt");
  let oscAng = -1;
  function dibujarOsc(ang) {
    const c = oscCanvas.getContext("2d"), w = 260, h = 96;
    const us = 500 + (ang / 180) * 1900;                       // misma fórmula que posicionar_servo() de main.py
    c.fillStyle = "#020617"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(148,163,184,0.18)"; c.lineWidth = 1;
    for (let x = 0; x < w; x += 26) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    c.strokeStyle = "#f472b6"; c.lineWidth = 2.5; c.beginPath();
    const periodoPx = 120, pulsoPx = periodoPx * (us / 20000) * 6; // pulso ampliado ×6 para que se vea
    let x = 6; c.moveTo(0, 74);
    for (let k = 0; k < 3; k++) { c.lineTo(x, 74); c.lineTo(x, 22); c.lineTo(x + pulsoPx, 22); c.lineTo(x + pulsoPx, 74); x += periodoPx; }
    c.lineTo(w, 74); c.stroke();
    c.fillStyle = "#94a3b8"; c.font = "11px 'JetBrains Mono', monospace"; c.fillText("GPIO 13 · 50 Hz (20 ms)", 8, 92);
    oscTxt.innerHTML = `pulso <b>${us.toFixed(0)} µs</b> → <b>${ang}°</b>`;
  }

  // ---- Aviso: bomba encendida con la válvula cerrada ----
  const aviso = etiqueta("Válvula cerrada: el agua no pasa", "lbl3d aviso");
  aviso.position.set(0, 0.95, 0);
  mundo.add(aviso);

  // ---- Estado ----
  let angVis = 0, angAnterior = 0, corte = false;
  const _o = new THREE.Object3D();
  function update(s, v, dt, t) {
    angVis = v.servoAng;
    const rad = (angVis * Math.PI) / 180;
    rotor.rotation.y = rad;
    agujaSuelo.rotation.y = rad;
    // Engranajes: la salida gira con el eje; cada etapa multiplica la velocidad hacia el motor
    const dAng = angVis - angAnterior; angAnterior = angVis;
    salida.rotation.y = rad;
    e3.rotation.y -= (dAng * Math.PI / 180) * 2.2;
    e2.rotation.y += (dAng * Math.PI / 180) * 5.1;
    e1.rotation.y -= (dAng * Math.PI / 180) * 11.8;
    pinon.rotation.y += (dAng * Math.PI / 180) * 41;
    // Agua
    const apertura = 1 - Math.cos(rad);
    aguaEntrada.visible = v.fillUp > 0.98;
    aguaBola.visible = v.fillUp > 0.98 && apertura > 0.02;
    aguaSalida.visible = v.fillDown > 0.01;
    particulas.visible = corte && v.caudal > 0.02;
    if (particulas.visible) {
      for (let i = 0; i < NP; i++) {
        const f = ((t * 0.0006 * (0.4 + v.caudal * 2)) + i / NP) % 1;
        const x = -34 + f * 68, dentro = Math.abs(x) < hb;
        const y = Math.sin(i * 2.3) * (dentro ? rb * 0.5 * apertura : 6);
        _o.position.set(x, y, Math.cos(i * 1.7) * (dentro ? rb * 0.5 : 6) * 0.6 - 2);
        _o.scale.setScalar(i / NP < apertura + 0.1 ? 1 : 0.001);
        _o.updateMatrix(); particulas.setMatrixAt(i, _o.matrix);
      }
      particulas.instanceMatrix.needsUpdate = true;
    }
    aviso.visible = v.omega > 0.5 && angVis < 3 && v.fillUp > 0.95;
    if (osc.visible && Math.round(angVis) !== oscAng) { oscAng = Math.round(angVis); dibujarOsc(s.valvula_angulo === oscAng ? oscAng : Math.round(angVis)); }
  }

  return {
    valvula: {
      grupo: mundo, update,
      hit: [[POS.valvula[0], POS.valvula[1] + 0.25, 0, 0.9, 0.95, 0.6]],
      vistas: { comp: [[-3.75, 2.2, 2.9], [-5, 1.5, 0]], detalle: [[-4.5, 1.62, 1.5], [-4.98, 1.4, 0]] },
      mmPorUnidad: 100, centroDetalle: new THREE.Vector3(POS.valvula[0], POS.valvula[1] + 0.2, 0),
      etiquetas: [osc],
      etiquetasNivel: 2,
      corte(on) {
        corte = on;
        cuerpoMat.clippingPlanes = tuercaMat.clippingPlanes = on ? [planoCorte] : null;
        cuerpoMat.needsUpdate = tuercaMat.needsUpdate = true;
        servoMat.opacity = on ? 0.16 : 0.88; servoMat.depthWrite = !on;
        interior.visible = on;
      },
    },
  };
}
