// HIDRÁULICA: estanque + HC-SR04, bomba centrífuga, tuberías, colector y goteo.
// El agua no "aparece": avanza por dentro de la tubería transparente (aguaEnTubo) a medida
// que la bomba empuja y la válvula deja pasar. Los niveles de llenado vienen de cadena.js (v).
import { THREE, dyn, mat, matU, M, caja, cilindro, grupoMM, rutaCodos, tubo, aguaEnTubo, canvasTex, placaTexto, etiqueta, suavizar, sombras, clamp } from "../util.js";
import { TANQUE, LINEA_Y, TUBO_R, COLOR } from "../config.js";

// ------------------------------------------------------------------ HC-SR04 (en mm)
// Placa de 45 × 20 mm, dos transductores de 16 mm mirando hacia abajo, cristal y conector.
export function construirHCSR04() {
  const g = new THREE.Group();
  const pcb = caja(45, 1.6, 20, M.pcbAzul(), 0, 0, 0, 0.6);
  g.add(pcb);
  // Serigrafía superior
  const serig = placaTexto(["HC-SR04", "Vcc  Trig  Echo  Gnd"], 40, 16, { color: "#e5e7eb", fuente: "bold 54px 'JetBrains Mono', monospace" });
  serig.rotation.x = -Math.PI / 2; serig.position.set(0, 0.82, 0.5);
  g.add(serig);
  // Malla de los transductores
  const malla = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = "#9aa0a6"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#3b3f45";
    for (let y = 4; y < h; y += 9) for (let x = (y / 9) % 2 ? 4 : 8.5; x < w; x += 9) { c.beginPath(); c.arc(x, y, 3.2, 0, 7); c.fill(); }
  });
  const cuerpoMat = M.aluminio();
  const mallaMat = mat({ map: malla.tex, roughness: 0.6, metalness: 0.6 });
  [-13, 13].forEach((x, i) => {
    const t = cilindro(8, 8, 12, cuerpoMat, 32, x, -6.8, 0);
    const tapa = new THREE.Mesh(new THREE.CircleGeometry(7.6, 32), mallaMat);
    tapa.rotation.x = Math.PI / 2; tapa.position.set(x, -12.85, 0);
    const letra = placaTexto(i ? "R" : "T", 5, 5, { color: "#111", fuente: "bold 110px sans-serif", px: 128 });
    letra.rotation.x = -Math.PI / 2; letra.position.set(x, 0.85, -7);
    g.add(t, tapa, letra);
  });
  // Cristal HC-49 entre los transductores y 3 chips en la cara superior
  g.add(caja(4.5, 3.5, 11, M.acero(), 0, -2.6, 0, 1.6));
  [[-6, 0.8 + 0.8, -3], [6, 0.8 + 0.8, -3], [0, 0.8 + 0.8, 5]].forEach(([x, y, z]) => g.add(caja(5, 1.6, 4, M.chip(), x, y, z, 0.3)));
  // Conector de 4 pines (hacia +Z, por donde sale el cable)
  g.add(caja(10.2, 2.5, 2.5, M.plasticoN(), 0, 2.1, 9.2));
  for (let i = 0; i < 4; i++) g.add(caja(0.64, 0.64, 8, M.oro(), -3.81 + i * 2.54, 2.1, 12));
  return g;
}

// ------------------------------------------------------------------ Construcción general
export function construirHidraulica(ctx) {
  const { scene } = ctx;
  const T = TANQUE;
  const comps = {};

  // ================================================================ (A) ESTANQUE
  const gT = new THREE.Group();
  gT.position.set(T.x, 0, 0);
  scene.add(gT);
  gT.add(sombras(cilindro(T.radio + 0.25, T.radio + 0.3, T.base, M.hormigon(), 40, 0, T.base / 2, 0)));
  const paredMat = matU({ color: 0xcfe7f5, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }, "phys");
  const pared = cilindro(T.radio, T.radio, T.alto + 0.08, paredMat, 48, 0, T.base + (T.alto + 0.08) / 2, 0);
  pared.geometry = new THREE.CylinderGeometry(T.radio, T.radio, T.alto + 0.08, 48, 1, true);
  pared.renderOrder = 2;
  gT.add(pared);
  const aroMat = mat({ color: 0xe2e8f0, roughness: 0.4 });
  [T.base + 0.02, T.base + T.alto + 0.06].forEach(y => {
    const aro = new THREE.Mesh(new THREE.TorusGeometry(T.radio, 0.045, 10, 48), aroMat);
    aro.rotation.x = Math.PI / 2; aro.position.y = y; gT.add(aro);
  });
  const tapaMat = matU({ color: 0xdbe3ea, roughness: 0.5, transparent: true, opacity: 1 });
  const tapa = cilindro(T.radio + 0.04, T.radio + 0.04, 0.05, tapaMat, 48, 0, T.base + T.alto + 0.11, 0);
  gT.add(sombras(tapa));
  // Agua
  const aguaMat = matU({ color: 0x38bdf8, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.72 }, "phys");
  const agua = new THREE.Mesh(new THREE.CylinderGeometry(T.radio - 0.04, T.radio - 0.04, 1, 48), aguaMat);
  gT.add(dyn(agua));
  const superficie = new THREE.Mesh(new THREE.CircleGeometry(T.radio - 0.04, 48), matU({ color: 0x7dd3fc, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.85 }, "phys"));
  superficie.rotation.x = -Math.PI / 2;
  gT.add(dyn(superficie));
  // Anillos de nivel 150 cm (alerta) y 170 cm (corte), medidos desde el sensor
  const yDeDist = d => T.base + T.alto * (200 - d) / 200;
  const anilloAlerta = new THREE.Mesh(new THREE.TorusGeometry(T.radio + 0.02, 0.028, 8, 48), matU({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.4 }));
  anilloAlerta.rotation.x = Math.PI / 2; anilloAlerta.position.y = yDeDist(150);
  const anilloCorteMat = matU({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.4 });
  const anilloCorte = new THREE.Mesh(new THREE.TorusGeometry(T.radio + 0.02, 0.028, 8, 48), anilloCorteMat);
  anilloCorte.rotation.x = Math.PI / 2; anilloCorte.position.y = yDeDist(170);
  gT.add(anilloAlerta, anilloCorte);
  // Regla graduada: mide DESDE EL SENSOR hacia abajo, igual que el HC-SR04
  const regla = canvasTex(128, 1024, (c, w, h) => {
    c.fillStyle = "rgba(15,23,42,0.82)"; c.fillRect(0, 0, w, h);
    const px = cm => 30 + (h - 60) * cm / 200;
    c.font = "bold 26px 'JetBrains Mono', monospace"; c.textBaseline = "middle";
    for (let cm = 0; cm <= 200; cm += 10) {
      const y = px(cm), mayor = cm % 50 === 0;
      c.fillStyle = cm >= 170 ? "#f87171" : cm >= 150 ? "#fbbf24" : "#e2e8f0";
      c.fillRect(0, y - 1.5, mayor ? 46 : 24, 3);
      if (mayor || cm === 150 || cm === 170) c.fillText(cm + " cm", 52, y);
    }
  });
  const reglaM = new THREE.Mesh(new THREE.PlaneGeometry(0.42, T.alto + 0.24), new THREE.MeshBasicMaterial({ map: regla.tex, transparent: true }));
  reglaM.position.set(-0.55, T.base + T.alto / 2, T.radio + 0.04);
  reglaM.rotation.y = -0.45;
  gT.add(reglaM);
  // Sensor HC-SR04 sobre la tapa, mirando hacia abajo por dos agujeros
  const sensor = grupoMM(40);
  sensor.add(construirHCSR04());
  const ySensor = T.base + T.alto + 0.48;
  sensor.position.set(0, ySensor, 0);
  gT.add(sensor);
  // Soportes del sensor
  [-0.5, 0.5].forEach(x => gT.add(caja(0.05, 0.3, 0.05, M.aluminio(), x, T.base + T.alto + 0.3, 0)));
  // Ondas de ultrasonido: ida (celeste) y eco (violeta)
  const ondaIdaMat = matU({ color: 0x7dd3fc, emissive: 0x7dd3fc, emissiveIntensity: 1, transparent: true, opacity: 0.8, depthWrite: false });
  const ondaEcoMat = matU({ color: 0xc084fc, emissive: 0xc084fc, emissiveIntensity: 1, transparent: true, opacity: 0.8, depthWrite: false });
  const ondaIda = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 8, 32), ondaIdaMat);
  const ondaEco = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 8, 32), ondaEcoMat);
  ondaIda.rotation.x = ondaEco.rotation.x = Math.PI / 2;
  ondaIda.position.x = -0.325; ondaEco.position.x = 0.325;
  gT.add(dyn(ondaIda), dyn(ondaEco));
  // Rótulo vivo del tiempo de vuelo
  const lblToF = etiqueta("", "lbl3d tof");
  lblToF.position.set(0.9, ySensor + 0.15, 0.5);
  gT.add(lblToF);
  // Salida al pie del tanque, hacia la bomba
  ctx.anclas.hcsr04 = new THREE.Vector3(T.x, ySensor + 0.05, 0.45);

  let nivelVis = -1;
  function updateTanque(s, v, dt, t) {
    const nivel = clamp((200 - s.distancia_tanque_cm) / 200, 0.01, 1);
    nivelVis = nivelVis < 0 ? nivel : suavizar(nivelVis, nivel, 4, dt);
    const h = T.alto * nivelVis;
    agua.scale.y = h; agua.position.y = T.base + h / 2;
    const ySup = T.base + h;
    superficie.position.y = ySup + 0.005;
    superficie.rotation.z = Math.sin(t * 0.0012) * 0.03;
    // Color: se tiñe en alerta/bloqueo (sin volverse "roja")
    const c = aguaMat.color.setHex(0x38bdf8);
    if (s.distancia_tanque_cm >= 170) c.lerp(_c.setHex(0xef4444), 0.3);
    else if (s.distancia_tanque_cm >= 150) c.lerp(_c.setHex(0xf59e0b), 0.3);
    anilloCorteMat.emissiveIntensity = s.distancia_tanque_cm >= 170 ? 0.8 + Math.sin(t * 0.012) * 0.7 : 0.35;
    // Tiempo de vuelo: ciclo de ida y vuelta (ralentizado para que se vea)
    const yTop = ySensor - 0.5;
    const ciclo = (t * 0.001) % 1.6;
    if (ciclo < 0.8) {
      const p = ciclo / 0.8;
      ondaIda.visible = true; ondaEco.visible = false;
      ondaIda.position.y = yTop - p * (yTop - ySup);
      ondaIda.scale.setScalar(1 + p * 2.2); ondaIdaMat.opacity = 0.85 * (1 - p * 0.5);
    } else {
      const p = (ciclo - 0.8) / 0.8;
      ondaIda.visible = false; ondaEco.visible = true;
      ondaEco.position.y = ySup + p * (yTop - ySup);
      ondaEco.scale.setScalar(3.2 - p * 2.2); ondaEcoMat.opacity = 0.85 * (1 - p * 0.4);
    }
    const tof = ((2 * s.distancia_tanque_cm / 100) / 343 * 1000).toFixed(2);
    const txt = `<b>${s.distancia_tanque_cm.toFixed(0)} cm hasta el agua</b>, el eco tardó ${tof} ms<br><small>distancia = 343 m/s × tiempo ÷ 2</small>`;
    if (lblToF.userData.txt !== txt) { lblToF.userData.txt = txt; lblToF.userData.div.innerHTML = txt; }
  }
  const _c = new THREE.Color();
  comps.estanque = {
    grupo: gT, update: updateTanque,
    hit: [[T.x, 2.5, 0, 3.0, 5.2, 3.0]],
    vistas: { comp: [[-9.4, 5.2, 8.2], [-13, 2.5, 0]], detalle: [[-11.9, 5.35, 1.75], [-13, 4.55, 0]] },
    mmPorUnidad: 40, centroDetalle: new THREE.Vector3(T.x, ySensor, 0),
    etiquetas: [lblToF],
    corte(on) { tapaMat.opacity = on ? 0.25 : 1; tapaMat.transparent = true; tapaMat.depthWrite = !on; },
  };

  // ================================================================ (B) BOMBA
  const gB = new THREE.Group();
  gB.position.set(-9, 0, 0);
  scene.add(gB);
  gB.add(sombras(caja(2.0, 0.16, 1.3, M.hormigon(), 0.2, 0.08, 0, 0.04)));
  const ejeY = 0.55;
  const bomba = new THREE.Group();
  bomba.position.y = ejeY;
  gB.add(dyn(bomba));
  const motorMat = mat({ color: 0x2f6f73, roughness: 0.35, metalness: 0.5 });
  const motor = cilindro(0.34, 0.34, 0.85, motorMat, 32, 0.72, 0, 0); motor.rotation.z = Math.PI / 2;
  bomba.add(sombras(motor));
  for (let i = 0; i < 10; i++) { // aletas de refrigeración
    const a = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.012, 6, 32), motorMat);
    a.rotation.y = Math.PI / 2; a.position.x = 0.4 + i * 0.07; bomba.add(a);
  }
  bomba.add(cilindro(0.3, 0.3, 0.12, mat({ color: 0x1f2937, roughness: 0.5 }), 32, 1.2, 0, 0).rotateZ(Math.PI / 2));
  bomba.add(caja(0.26, 0.16, 0.22, mat({ color: 0x334155, roughness: 0.5 }), 0.75, 0.42, 0, 0.03)); // bornera
  // Patas
  [[0.5, -0.38], [1.0, -0.38]].forEach(([x]) => bomba.add(caja(0.1, 0.38, 0.9, motorMat, x, -0.28, 0)));
  // Voluta (carcasa) y tapa transparente
  const volutaMat = matU({ color: 0x2f6f73, roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide });
  const voluta = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.26, 40, 1, true), volutaMat);
  voluta.rotation.z = Math.PI / 2; voluta.position.x = 0.05;
  const tapaVoluta = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), matU({ color: 0xbfe3ff, transparent: true, opacity: 0.25, roughness: 0.1, depthWrite: false }, "phys"));
  tapaVoluta.rotation.y = -Math.PI / 2; tapaVoluta.position.x = -0.08;
  const fondoVoluta = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), volutaMat);
  fondoVoluta.rotation.y = Math.PI / 2; fondoVoluta.position.x = 0.18;
  bomba.add(sombras(voluta), tapaVoluta, fondoVoluta);
  // Impulsor de 6 álabes curvos
  const impulsor = new THREE.Group();
  impulsor.position.x = 0.05;
  const alabeMat = matU({ color: 0xd1d5db, roughness: 0.3, metalness: 0.8, emissive: 0x0, emissiveIntensity: 0 });
  impulsor.add(cilindro(0.08, 0.08, 0.2, alabeMat, 16).rotateZ(Math.PI / 2));
  impulsor.add(cilindro(0.38, 0.38, 0.02, alabeMat, 40, 0.09, 0, 0).rotateZ(Math.PI / 2));
  for (let i = 0; i < 6; i++) {
    const al = caja(0.18, 0.3, 0.025, alabeMat, 0, 0.2, 0);
    const piv = new THREE.Group(); piv.rotation.x = (i / 6) * Math.PI * 2; al.rotation.x = 0.45; piv.add(al); impulsor.add(piv);
  }
  bomba.add(impulsor);
  // Flechas de flujo (visibles en el corte): entra por el centro, sale por la periferia
  const flechas = new THREE.Group();
  const flechaMat = matU({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 0.9, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 8), flechaMat);
    const piv = new THREE.Group(); piv.rotation.x = (i / 4) * Math.PI * 2;
    f.position.y = 0.3; f.rotation.x = Math.PI / 2; piv.add(f); flechas.add(piv);
  }
  flechas.position.x = -0.06; flechas.visible = false;
  bomba.add(flechas);
  // Manómetro en la descarga
  const manoCara = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = "#f8fafc"; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill();
    c.strokeStyle = "#0f172a"; c.lineWidth = 3;
    for (let i = 0; i <= 8; i++) { const a = Math.PI * 0.75 + i * (Math.PI * 1.5 / 8); c.beginPath(); c.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); c.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); c.stroke(); }
    c.fillStyle = "#0f172a"; c.font = "bold 20px sans-serif"; c.textAlign = "center"; c.fillText("bar", 64, 96);
  });
  const mano = new THREE.Group(); mano.position.set(-0.25, 0.74 - ejeY + 0.5, 0.0);
  mano.add(cilindro(0.11, 0.11, 0.05, M.acero(), 24).rotateX(Math.PI / 2));
  const cara = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), mat({ map: manoCara.tex })); cara.position.z = 0.03; mano.add(cara);
  const aguja = caja(0.012, 0.085, 0.005, mat({ color: 0xdc2626 }), 0, 0.035, 0.036);
  const pivAguja = new THREE.Group(); pivAguja.position.z = 0.001; pivAguja.add(aguja); mano.add(pivAguja);
  mano.position.set(-0.25, 0.62, 0.14);
  bomba.add(mano);
  ctx.anclas.bombaBornera = new THREE.Vector3(-9 + 0.75, ejeY + 0.5, 0.1);

  function updateBomba(s, v, dt, t) {
    impulsor.rotation.x += v.omega * 26 * dt;
    bomba.position.y = ejeY + (v.omega > 0.05 ? Math.sin(t * 0.19) * 0.006 * v.omega : 0);
    alabeMat.emissive.setHex(0x0c4a6e); alabeMat.emissiveIntensity = v.omega * 0.6;
    pivAguja.rotation.z = 2.2 - v.presion * 3.0;
    flechas.visible = cortes.bomba && v.omega > 0.2;
    flechas.rotation.x += v.omega * 8 * dt;
  }
  const cortes = { bomba: false };
  comps.bomba = {
    grupo: gB, update: updateBomba,
    hit: [[-8.6, 0.65, 0, 2.2, 1.4, 1.5]],
    vistas: { comp: [[-7.0, 2.3, 3.7], [-8.8, 0.7, 0]], detalle: [[-10.25, 1.0, 1.05], [-9.0, 0.55, 0]] },
    mmPorUnidad: 500, centroDetalle: new THREE.Vector3(-8.95, 0.55, 0),
    corte(on) { cortes.bomba = on; tapaVoluta.visible = !on; voluta.material.opacity = on ? 0.25 : 1; voluta.material.transparent = on; voluta.material.depthWrite = !on; },
  };

  // ================================================================ TUBERÍAS Y AGUA
  const gH = new THREE.Group();
  scene.add(gH);
  const pvcClaro = matU({ color: 0xdbeafe, roughness: 0.12, metalness: 0, transparent: true, opacity: 0.3, depthWrite: false }, "phys");
  const flujo = canvasTex(256, 16, (c, w, h) => {
    c.fillStyle = "#0ea5e9"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#7dd3fc"; for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 10, h);
  }, { repetir: true });
  flujo.tex.repeat.set(30, 1);
  const aguaTuboMat = matU({ color: 0x7dd3fc, map: flujo.tex, emissive: 0x0b4a6e, emissiveIntensity: 0.5, roughness: 0.2 });
  const xValIn = -5.35, xValOut = -4.65;
  const xT = T.x + T.radio + 0.02;
  // Aguas arriba: tanque → bomba → válvula
  const curvaU = rutaCodos([[xT, 0.55, 0], [-8.95, 0.55, 0], [-8.95, LINEA_Y, 0], [xValIn, LINEA_Y, 0]], 0.2);
  const succion = rutaCodos([[xT, 0.55, 0], [-9.06, 0.55, 0]], 0.2);
  const descarga = rutaCodos([[-8.95, 0.92, 0], [-8.95, LINEA_Y, 0], [xValIn, LINEA_Y, 0]], 0.22);
  gH.add(tubo(succion, TUBO_R, pvcClaro, 32).mesh, tubo(descarga, TUBO_R, pvcClaro, 96).mesh);
  const aguaU = aguaEnTubo(curvaU, TUBO_R * 0.78, aguaTuboMat, 200);
  gH.add(aguaU.mesh);
  // Aguas abajo: válvula → colector → dos cintas de goteo
  const yGoteo = 0.82, zLinea = 1.55, xCol = 0.4, xFin = 9.2;
  const curvaD = rutaCodos([[xValOut, LINEA_Y, 0], [xCol, LINEA_Y, 0], [xCol, yGoteo, 0]], 0.22);
  gH.add(tubo(curvaD, TUBO_R, pvcClaro, 128).mesh);
  const aguaD = aguaEnTubo(curvaD, TUBO_R * 0.78, aguaTuboMat, 200);
  gH.add(aguaD.mesh);
  const cintaMat = matU({ color: 0x1f2937, roughness: 0.6, transparent: true, opacity: 0.55, depthWrite: false });
  const ramas = [-1, 1].map(sgn => {
    const curva = rutaCodos([[xCol, yGoteo, 0], [xCol, yGoteo, sgn * zLinea], [xFin, yGoteo, sgn * zLinea]], 0.15);
    gH.add(tubo(curva, 0.06, cintaMat, 128).mesh);
    const a = aguaEnTubo(curva, 0.04, aguaTuboMat, 200);
    gH.add(a.mesh);
    return a;
  });
  // Te del colector y tapones
  gH.add(cilindro(TUBO_R * 1.25, TUBO_R * 1.25, 0.26, M.pvcGris(), 20, xCol, yGoteo, 0).rotateX(Math.PI / 2));
  [-1, 1].forEach(s => gH.add(cilindro(0.075, 0.075, 0.08, M.goma(), 12, xFin + 0.03, yGoteo, s * zLinea).rotateZ(Math.PI / 2)));
  // Soportes de la línea principal y estacas de las cintas
  const soporteMat = M.acero();
  [-7.6, -6.2, -3.4, -1.5, xCol - 0.5].forEach(x => {
    gH.add(sombras(cilindro(0.035, 0.035, LINEA_Y - TUBO_R, soporteMat, 8, x, (LINEA_Y - TUBO_R) / 2, 0)));
    const ab = new THREE.Mesh(new THREE.TorusGeometry(TUBO_R + 0.012, 0.014, 6, 20), soporteMat);
    ab.rotation.y = Math.PI / 2; ab.position.set(x, LINEA_Y, 0); gH.add(ab);
  });
  const xPlantas = [1.5, 2.9, 4.3, 5.7, 7.1, 8.5];
  [-1, 1].forEach(sgn => xPlantas.forEach(x => gH.add(cilindro(0.012, 0.012, 0.3, M.goma(), 6, x + 0.35, yGoteo - 0.14, sgn * zLinea))));
  // Goteros (uno por planta) y gotas
  const goteros = [];
  [-1, 1].forEach(sgn => xPlantas.forEach(x => goteros.push(new THREE.Vector3(x, yGoteo - 0.07, sgn * zLinea))));
  const goteroMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.025, 0.07, 10), mat({ color: 0x7c3aed, roughness: 0.5 }), goteros.length);
  const _o = new THREE.Object3D();
  goteros.forEach((p, i) => { _o.position.copy(p); _o.updateMatrix(); goteroMesh.setMatrixAt(i, _o.matrix); });
  gH.add(goteroMesh);
  const GOTAS = 3;
  const gotas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), matU({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 0.5, roughness: 0.1 }), goteros.length * GOTAS);
  gotas.frustumCulled = false;
  gH.add(gotas);
  ctx.goteros = goteros;

  function updateTuberias(s, v, dt, t) {
    aguaU.set(v.fillUp);
    aguaD.set(Math.min(1, v.fillDown * 2));
    ramas.forEach(r => r.set(Math.max(0, (v.fillDown - 0.5) * 2)));
    // Rayas que avanzan con el caudal; si el agua está detenida, apenas vibran
    flujo.tex.offset.x -= dt * (0.15 + 2.2 * v.caudal) * (v.omega > 0.1 ? 1 : 0);
    gotas.visible = v.goteo > 0.02;
    if (gotas.visible) {
      let k = 0;
      for (let i = 0; i < goteros.length; i++) {
        const g0 = goteros[i];
        for (let j = 0; j < GOTAS; j++) {
          const fase = ((t * 0.0011 * (0.6 + v.goteo)) + i * 0.137 + j / GOTAS) % 1;
          const visible = fase < v.goteo + 0.05;
          _o.position.set(g0.x, g0.y - 0.04 - fase * 0.2, g0.z);
          _o.scale.set(1, 1.3, 1).multiplyScalar(visible ? 1 - fase * 0.3 : 0.0001);
          _o.updateMatrix(); gotas.setMatrixAt(k++, _o.matrix);
        }
      }
      gotas.instanceMatrix.needsUpdate = true;
    }
  }

  return { comps, updateTuberias };
}
