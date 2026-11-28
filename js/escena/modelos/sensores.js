// SENSORES DE CAMPO, modelados en milímetros:
//   ⑤ Sonda capacitiva de suelo v1.2 (98 × 23 mm)   → GPIO 34
//   ⑥ DHT22 (15,1 × 25 × 7,7 mm) en abrigo de platos → GPIO 4
//   ⑥ Módulo LDR con fotocelda de 5 mm              → GPIO 35
import { THREE, dyn, mat, matU, M, caja, cilindro, grupoMM, canvasTex, placaTexto, etiqueta, suavizar, sombras } from "../util.js";
import { POS } from "../config.js";

// ------------------------------------------------------------------ Sonda capacitiva
function sondaSuelo() {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-11.5, 49); s.lineTo(11.5, 49); s.lineTo(11.5, -38); s.lineTo(0, -49); s.lineTo(-11.5, -38); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: false });
  geo.translate(0, 0, -0.8);
  const serig = canvasTex(256, 1024, (c, w, h) => {
    c.fillStyle = "#16181d"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(200,170,90,0.35)"; c.lineWidth = 6;      // pistas internas (cobre bajo la máscara)
    c.strokeRect(40, 330, 70, 600); c.strokeRect(146, 330, 70, 600);
    c.fillStyle = "#f1f5f9"; c.font = "bold 30px 'IBM Plex Sans', sans-serif"; c.textAlign = "center";
    c.save(); c.translate(w / 2, 640); c.rotate(-Math.PI / 2); c.fillText("Capacitive Soil Moisture Sensor v1.2", 0, 10); c.restore();
    c.fillRect(10, 300, w - 20, 5); c.font = "22px sans-serif"; c.fillText("▲ enterrar hasta aquí", w / 2, 290);
  });
  const mats = [mat({ map: serig.tex, roughness: 0.45 }), M.pcbNegra()];
  const pcb = new THREE.Mesh(geo, mats);
  // UV planas para la cara frontal
  const uv = geo.attributes.uv, pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + 11.5) / 23, (pos.getY(i) + 49) / 98);
  g.add(pcb);
  // Electrónica (arriba): temporizador 555, regulador, resistencias y conector JST de 3 pines
  g.add(caja(5, 4, 1.6, M.chip(), -3, 36, 1.6, 0.3));
  g.add(caja(3, 1.6, 1.2, M.chip(), 5, 40, 1.4, 0.2));
  [[-7, 28], [-3, 28], [3, 30], [7, 33]].forEach(([x, y]) => g.add(caja(2, 1.2, 0.6, M.ceramica(), x, y, 1.1)));
  g.add(caja(8, 4.5, 6, M.plasticoB(), 0, 46.5, 2.6, 0.4));
  ["#111827", "#dc2626", "#eab308"].forEach((col, i) => g.add(cilindro(0.6, 0.6, 18, mat({ color: new THREE.Color(col) }), 8, -2 + i * 2, 57, 3)));
  return g;
}

// ------------------------------------------------------------------ DHT22
function dht22() {
  const g = new THREE.Group();
  const rejilla = canvasTex(128, 256, (c, w, h) => {
    c.fillStyle = "#f8fafc"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#cbd5e1";
    for (let y = 20; y < 170; y += 14) for (let x = 14; x < w - 10; x += 26) c.fillRect(x, y, 18, 7);
    c.fillStyle = "#334155"; c.font = "bold 22px 'JetBrains Mono', monospace"; c.textAlign = "center"; c.fillText("DHT22", w / 2, 215); c.font = "16px sans-serif"; c.fillText("AM2302", w / 2, 240);
  });
  const frenteMat = matU({ map: rejilla.tex, roughness: 0.5, transparent: true, opacity: 1 });
  const cajaMat = matU({ color: 0xf8fafc, roughness: 0.5, transparent: true, opacity: 1 });
  const c = caja(15.1, 25, 7.7, [cajaMat, cajaMat, cajaMat, cajaMat, frenteMat, cajaMat], 0, 0, 0);
  g.add(c);
  // Interior: placa, sensor capacitivo de humedad y termistor
  const interior = dyn(new THREE.Group()); interior.visible = false; g.add(interior);
  interior.add(caja(13, 20, 0.8, mat({ color: 0x166534 }), 0, 0, -2.5));
  interior.add(caja(7, 6, 0.6, mat({ color: 0x1e3a8a, roughness: 0.3, metalness: 0.4 }), 0, 4, -1.8));
  interior.add(new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), M.plasticoN()).translateY(-5).translateZ(-1.5));
  for (let i = 0; i < 4; i++) g.add(caja(0.64, 9, 0.64, M.oro(), -3.81 + i * 2.54, -17, 0));
  return { g, cajaMat, frenteMat, interior };
}

// ------------------------------------------------------------------ Módulo LDR
function moduloLDR() {
  const g = new THREE.Group();
  g.add(caja(32, 1.6, 14, M.pcbNegra(), 0, 0, 0, 0.5));
  // Fotocelda: base cerámica con pista serpenteante de sulfuro de cadmio
  const pista = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = "#c2410c"; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill();
    c.strokeStyle = "#e5e7eb"; c.lineWidth = 9; c.beginPath();
    for (let i = 0; i < 7; i++) { const y = 22 + i * 14; c.moveTo(i % 2 ? 32 : 22, y); c.lineTo(i % 2 ? 106 : 96, y); }
    c.stroke(); c.lineWidth = 6; c.beginPath(); c.moveTo(22, 22); c.lineTo(22, 106); c.moveTo(106, 22); c.lineTo(106, 106); c.stroke();
  });
  const celdaMat = matU({ map: pista.tex, roughness: 0.4, emissive: 0xfff1b8, emissiveIntensity: 0 });
  const celda = cilindro(2.6, 2.6, 2, celdaMat, 32, -9, 3.5, 0);
  g.add(celda);
  g.add(cilindro(2.7, 2.7, 2.1, matU({ color: 0xffffff, transparent: true, opacity: 0.25, roughness: 0.05 }, "phys"), 32, -9, 3.6, 0));
  [-10.2, -7.8].forEach(x => g.add(cilindro(0.25, 0.25, 3, M.estano(), 6, x, 1.5, 0)));
  g.add(caja(6.5, 4, 6.5, mat({ color: 0x1d4ed8, roughness: 0.4 }), 3, 2.8, -2.5, 0.4));   // potenciómetro
  g.add(cilindro(1.4, 1.4, 1, M.latón || M.oro(), 12, 3, 5.2, -2.5));
  g.add(caja(5, 1.5, 4, M.chip(), 4, 1.6, 4, 0.2));                                        // comparador LM393
  for (let i = 0; i < 3; i++) g.add(caja(0.64, 0.64, 8, M.oro(), 15, 1.3, -2.54 + i * 2.54).rotateY(Math.PI / 2));
  return { g, celda: celdaMat };
}

export function construirSensores(ctx) {
  const { scene } = ctx;
  const comps = {};

  // ================================================== ⑤ SONDA DE SUELO
  const gS = new THREE.Group();
  gS.position.set(...POS.suelo);
  scene.add(gS);
  const sonda = grupoMM(60);
  sonda.add(sondaSuelo());
  sonda.position.set(0, 0.3, 0);   // la punta queda enterrada ~3 cm bajo la tierra
  gS.add(sonda);
  // Barra de humedad junto a la sonda (con marcas en 40 % y 70 %)
  const barraFondo = caja(0.08, 1.0, 0.03, mat({ color: 0x1e293b }), 0.38, 0.55, 0);
  const rellenoMat = matU({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.5 });
  const relleno = caja(0.06, 1, 0.02, rellenoMat, 0.38, 0.05, 0.015);
  gS.add(barraFondo, dyn(relleno));
  [[0.4, 0xf59e0b], [0.7, 0x38bdf8]].forEach(([f, col]) => gS.add(caja(0.14, 0.012, 0.035, mat({ color: col }), 0.38, 0.05 + f, 0.02)));
  // Campo eléctrico (solo en "ver por dentro")
  const campoMat = matU({ color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 1, transparent: true, opacity: 0.5, depthWrite: false });
  const campo = dyn(new THREE.Group()); campo.visible = false;
  for (let i = 0; i < 6; i++) {
    const a = new THREE.Mesh(new THREE.TorusGeometry(0.07 + i * 0.035, 0.006, 6, 24, Math.PI), campoMat);
    a.position.set(0, 0.1 + i * 0.085, 0.02); a.rotation.y = Math.PI / 2; campo.add(a);
    const b = a.clone(); b.rotation.y = -Math.PI / 2; campo.add(b);
  }
  gS.add(campo);
  ctx.anclas.suelo = new THREE.Vector3(POS.suelo[0], POS.suelo[1] + 1.25, POS.suelo[2] + 0.05);
  comps.suelo = {
    grupo: gS,
    update(s, v, dt, t) {
      const f = Math.max(0.03, s.humedad_suelo_pct / 100);
      relleno.scale.y = f; relleno.position.y = 0.05 + f / 2;
      rellenoMat.color.setHex(s.humedad_suelo_pct < 40 ? 0xf59e0b : 0x22c55e); rellenoMat.emissive.copy(rellenoMat.color);
      if (campo.visible) { campoMat.opacity = 0.15 + 0.5 * f; campo.scale.setScalar(1 + Math.sin(t * 0.01) * 0.04); }
    },
    hit: [[POS.suelo[0] + 0.1, 1.2, POS.suelo[2], 0.8, 1.6, 0.6]],
    vistas: { comp: [[4.4, 1.75, 4.6], [3.3, 0.95, 2.25]], detalle: [[4.2, 1.3, 3.45], [3.3, 0.85, 2.25]] },
    mmPorUnidad: 60, centroDetalle: new THREE.Vector3(POS.suelo[0], 1.2, POS.suelo[2]),
    corte(on) { campo.visible = on; },
  };

  // ================================================== ⑥ DHT22 en el pasillo
  const gC = new THREE.Group();
  gC.position.set(...POS.clima);
  scene.add(gC);
  gC.add(sombras(cilindro(0.04, 0.05, 2.9, mat({ color: 0x64748b, metalness: 0.7, roughness: 0.4 }), 10, 0, 1.45, 0)));
  // Abrigo meteorológico: platos blancos apilados
  const platoMat = matU({ color: 0xf8fafc, roughness: 0.45, transparent: true, opacity: 1, side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) gC.add(sombras(cilindro(0.16 - i * 0.008, 0.22 - i * 0.008, 0.05, platoMat, 24, 0, 2.75 + i * 0.075, 0)));
  const d = dht22();
  const gd = grupoMM(40); gd.add(d.g); gd.position.set(0, 2.6, 0.08);
  gC.add(gd);
  const lblClima = etiqueta("", "lbl3d dato");
  lblClima.position.set(0.45, 3.2, 0); gC.add(lblClima);
  ctx.anclas.dht = new THREE.Vector3(POS.clima[0], 2.35, 0.08);
  comps.clima = {
    grupo: gC,
    update(s) {
      const txt = `${s.temperatura_c.toFixed(1)} °C, ${s.humedad_aire_pct.toFixed(0)} % de humedad, VPD ${s.vpd_kpa.toFixed(2)} kPa`;
      if (lblClima.userData.txt !== txt) { lblClima.userData.txt = txt; lblClima.userData.div.textContent = txt; }
    },
    hit: [[POS.clima[0], 2.0, 0, 0.6, 4.0, 0.6]],
    vistas: { comp: [[6.9, 3.4, 3.2], [5, 2.75, 0]], detalle: [[5.55, 2.85, 1.25], [5.0, 2.62, 0.08]] },
    mmPorUnidad: 40, centroDetalle: new THREE.Vector3(POS.clima[0], 2.6, 0.08),
    etiquetas: [lblClima], etiquetasNivel: 2,
    corte(on) {
      platoMat.opacity = on ? 0.15 : 1; platoMat.depthWrite = !on;
      [d.cajaMat, d.frenteMat].forEach(m => { m.opacity = on ? 0.35 : 1; m.depthWrite = !on; });
      d.interior.visible = on;
    },
  };

  // ================================================== ⑥ LDR en mástil exterior
  const gL = new THREE.Group();
  gL.position.set(...POS.ldr);
  scene.add(gL);
  gL.add(sombras(cilindro(0.04, 0.05, 3.5, mat({ color: 0x64748b, metalness: 0.7, roughness: 0.4 }), 10, 0, 1.75, 0)));
  gL.add(cilindro(0.5, 0.5, 0.04, mat({ color: 0x334155, roughness: 0.5 }), 24, 0, 3.52, 0));
  const ldr = moduloLDR();
  const gl = grupoMM(40); gl.add(ldr.g); gl.position.set(0, 3.56, 0);
  gL.add(gl);
  const domoMat = matU({ color: 0xffffff, transparent: true, opacity: 0.18, roughness: 0.02, depthWrite: false }, "phys");
  gL.add(new THREE.Mesh(new THREE.SphereGeometry(0.48, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), domoMat).translateY(3.54));
  // Rayo de luz que baja hasta la fotocelda (su intensidad = la luz medida)
  const rayoMat = matU({ color: 0xfff3b0, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, emissive: 0xfff3b0, emissiveIntensity: 1 });
  const rayo = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.7, 4.5, 24, 1, true), rayoMat);
  rayo.position.set(-0.22, 5.8, 0); gL.add(rayo);
  const lblLdr = etiqueta("", "lbl3d dato");
  lblLdr.position.set(0.6, 3.9, 0); gL.add(lblLdr);
  ctx.anclas.ldr = new THREE.Vector3(POS.ldr[0], 3.3, POS.ldr[2] + 0.06);
  comps.ldr = {
    grupo: gL,
    update(s) {
      const r = s.radiacion_pct / 100;
      rayoMat.opacity = 0.03 + r * 0.25;
      ldr.celda.emissiveIntensity = r * 0.6;
      const txt = `Luz ${s.radiacion_pct.toFixed(0)} %, unos ${Math.round(r * 10000).toLocaleString("es")} lux`;
      if (lblLdr.userData.txt !== txt) { lblLdr.userData.txt = txt; lblLdr.userData.div.textContent = txt; }
    },
    hit: [[POS.ldr[0], 2.0, POS.ldr[2], 1.0, 4.2, 1.0]],
    vistas: { comp: [[POS.ldr[0] + 1.7, 4.6, POS.ldr[2] + 3.1], [POS.ldr[0], 3.4, POS.ldr[2]]], detalle: [[POS.ldr[0] + 0.08, 4.08, POS.ldr[2] + 0.42], [POS.ldr[0] - 0.2, 3.62, POS.ldr[2]]] },
    mmPorUnidad: 40, centroDetalle: new THREE.Vector3(POS.ldr[0] - 0.22, 3.62, POS.ldr[2]),
    etiquetas: [lblLdr], etiquetasNivel: 2,
    corte(on) { domoMat.opacity = on ? 0.02 : 0.18; },
  };

  return comps;
}
