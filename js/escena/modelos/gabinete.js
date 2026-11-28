// (E) GABINETE DE CONTROL — caja con tapa transparente, electrónica ampliada ×20.
// Dentro: ESP32 DevKit V1, módulo relé y una mini protoboard con el divisor 1 kΩ / 2 kΩ del
// ECHO y las resistencias de 220 Ω de los LEDs. Arriba: pilotos verde (GPIO 19) y rojo
// (GPIO 21) y una pantalla con el estado de main.py.
import { THREE, mat, matU, M, caja, cilindro, grupoMM, canvasTex, placaTexto, sombras } from "../util.js";
import { POS, COLOR } from "../config.js";
import { construirESP32 } from "./esp32.js";
import { construirRele } from "./rele.js";

export function construirGabinete(ctx) {
  const { scene } = ctx;
  const g = new THREE.Group();
  g.position.set(...POS.gabinete);
  scene.add(g);
  const W = 5.4, H = 3.6, D = 1.0, Y0 = 1.0, YC = Y0 + H / 2;

  // ---- Postes, caja y tapa transparente ----
  const gris = mat({ color: 0xd1d5db, roughness: 0.55, metalness: 0.2 });
  [-1.8, 1.8].forEach(x => g.add(sombras(caja(0.16, Y0, 0.16, M.acero(), x, Y0 / 2, -0.3))));
  const cajaMat = matU({ color: 0xd1d5db, roughness: 0.55, metalness: 0.2, transparent: true, opacity: 1 });
  g.add(sombras(caja(W, H, 0.06, cajaMat, 0, YC, -D / 2)));
  g.add(sombras(caja(W, 0.06, D, cajaMat, 0, Y0 + H, 0)), sombras(caja(W, 0.06, D, cajaMat, 0, Y0, 0)));
  g.add(sombras(caja(0.06, H, D, cajaMat, -W / 2, YC, 0)), sombras(caja(0.06, H, D, cajaMat, W / 2, YC, 0)));
  const placaMontaje = caja(W - 0.3, H - 0.3, 0.03, mat({ color: 0xc2a46b, roughness: 0.6, metalness: 0.4 }), 0, YC, -D / 2 + 0.05);
  g.add(placaMontaje);
  const tapaMat = matU({ color: 0xffffff, roughness: 0.04, transparent: true, opacity: 0.1, depthWrite: false }, "phys");
  const tapa = caja(W - 0.1, H - 0.7, 0.03, tapaMat, 0, Y0 + (H - 0.6) / 2, D / 2); tapa.renderOrder = 4;
  g.add(tapa);
  // Franja superior con pilotos y pantalla
  g.add(caja(W, 0.6, 0.06, gris, 0, Y0 + H - 0.3, D / 2));
  const piloto = (x, color) => {
    const m = matU({ color, emissive: color, emissiveIntensity: 0.05, roughness: 0.2 });
    const domo = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), m);
    domo.rotation.x = Math.PI / 2; domo.position.set(x, Y0 + H - 0.28, D / 2 + 0.03);
    g.add(domo, cilindro(0.15, 0.15, 0.04, M.acero(), 24, x, Y0 + H - 0.28, D / 2 + 0.02).rotateX(Math.PI / 2));
    // Halo falso (sin luz real: es mucho más barato)
    const halo = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
    halo.position.set(x, Y0 + H - 0.28, D / 2 + 0.06); halo.renderOrder = 6; g.add(halo);
    return { m, luz: { set intensity(v) { halo.material.opacity = Math.min(0.55, v * 0.35); } } };
  };
  const pV = piloto(-2.2, 0x22c55e), pR = piloto(-1.55, 0xef4444);
  const rotP = placaTexto(["BOMBA    TANQUE BAJO"], 1.5, 0.12, { color: "#1f2937", fuente: "bold 60px 'IBM Plex Sans', sans-serif", px: 1024 });
  rotP.position.set(-1.86, Y0 + H - 0.08, D / 2 + 0.035); g.add(rotP);
  const lcd = canvasTex(512, 104, () => {});
  const lcdM = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.46), new THREE.MeshBasicMaterial({ map: lcd.tex, toneMapped: false }));
  lcdM.position.set(1.1, Y0 + H - 0.3, D / 2 + 0.035); g.add(lcdM);

  // Prensaestopas por donde entran los cables (cara inferior)
  const glandas = [-1.2, -0.4, 0.4, 1.2].map(x => {
    g.add(cilindro(0.1, 0.12, 0.12, M.plasticoN(), 16, x, Y0 - 0.06, 0.1));
    return new THREE.Vector3(POS.gabinete[0] + x, Y0 - 0.1, POS.gabinete[2] + 0.1);
  });
  // Luz interior suave para que se vea la electrónica

  // ---- Electrónica en milímetros (1 unidad = 25 mm → ampliada ×20) ----
  const elec = grupoMM(25);
  elec.position.set(0, 0, -D / 2 + 0.07);
  g.add(elec);
  const coloresPin = { D34: COLOR.suelo, D35: COLOR.ldr, D4: COLOR.dht, D5: COLOR.trig, D18: COLOR.echo, D13: COLOR.servo, D2: COLOR.rele, D19: COLOR.ledV, D21: COLOR.ledR, VIN: 0xdc2626, "3V3": 0xf87171, GND: 0x111827, GND2: 0x111827 };
  const esp = construirESP32(coloresPin);
  esp.grupo.position.set(-1.35 * 25, (YC - 0.15) * 25, 4);   // sobre separadores de 4 mm
  elec.add(esp.grupo);
  [[-12, 24], [12, 24], [-12, -24], [12, -24]].forEach(([x, y]) => elec.add(cilindro(1.4, 1.4, 4, M.cobre(), 8, -1.35 * 25 + x, (YC - 0.15) * 25 + y, 2).rotateX(Math.PI / 2)));
  const rele = construirRele();
  rele.grupo.position.set(1.05 * 25, (YC + 0.45) * 25, 4);
  elec.add(rele.grupo);
  // Mini protoboard con el divisor del ECHO y las resistencias de los LEDs
  const proto = new THREE.Group(); proto.position.set(1.05 * 25, (YC - 0.85) * 25, 4); elec.add(proto);
  const agujeros = canvasTex(470, 350, (c, w, h) => {
    c.fillStyle = "#f5f5f4"; c.fillRect(0, 0, w, h);
    c.fillStyle = "#57534e"; for (let y = 30; y < h - 20; y += 25.4) for (let x = 22; x < w - 10; x += 25.4) { if (Math.abs(y - h / 2) < 18) continue; c.fillRect(x - 4, y - 4, 8, 8); }
    c.fillStyle = "#dc2626"; c.fillRect(10, 8, w - 20, 3); c.fillStyle = "#2563eb"; c.fillRect(10, h - 11, w - 20, 3);
  });
  proto.add(caja(47, 35, 8.5, [M.plasticoB(), M.plasticoB(), M.plasticoB(), M.plasticoB(), mat({ map: agujeros.tex, roughness: 0.6 }), M.plasticoB()], 0, 0, 4.25, 0.8));
  const resistencia = (x, y, bandas, etiquetaTxt) => {
    const r = new THREE.Group(); r.position.set(x, y, 10);
    const cuerpo = canvasTex(128, 32, (c, w, h) => { c.fillStyle = "#d6c29a"; c.fillRect(0, 0, w, h); bandas.forEach((b, i) => { c.fillStyle = b; c.fillRect(30 + i * 18, 0, 9, h); }); c.fillStyle = "#c9a227"; c.fillRect(100, 0, 8, h); });
    const cu = cilindro(1.25, 1.25, 6.3, mat({ map: cuerpo.tex, roughness: 0.6 }), 16); cu.rotation.z = Math.PI / 2; r.add(cu);
    const pata = cilindro(0.25, 0.25, 15, M.estano(), 6); pata.rotation.z = Math.PI / 2; r.add(pata);
    const t = placaTexto(etiquetaTxt, 9, 2.6, { color: "#0f172a", fuente: "bold 80px 'IBM Plex Sans', sans-serif", px: 256 }); t.position.set(0, -3.2, -0.5); r.add(t);
    proto.add(r);
  };
  resistencia(-10, 9, ["#78350f", "#111827", "#dc2626"], "1 kΩ");
  resistencia(-10, 0, ["#dc2626", "#111827", "#dc2626"], "2 kΩ");
  resistencia(10, 9, ["#dc2626", "#dc2626", "#78350f"], "220 Ω");
  resistencia(10, 0, ["#dc2626", "#dc2626", "#78350f"], "220 Ω");
  // Distintivo de escala
  const sello = placaTexto(["ELECTRÓNICA", "AMPLIADA ×20"], 1.1, 0.42, { color: "#0f172a", fondo: "#fde047", fuente: "bold 72px 'IBM Plex Sans', sans-serif" });
  sello.position.set(-2.0, Y0 + 0.35, -D / 2 + 0.08); g.add(sello);

  g.updateMatrixWorld(true);
  const aMundo = (obj, local) => obj.localToWorld(local.clone());
  ctx.gab = {
    pin: n => aMundo(esp.grupo, esp.punta(n)),
    releIn: aMundo(rele.grupo, new THREE.Vector3(-22.5, -2.54, 8)),
    bornes: { NO: aMundo(rele.grupo, rele.bornes.NO), COM: aMundo(rele.grupo, rele.bornes.COM) },
    ledV: new THREE.Vector3(POS.gabinete[0] - 2.2, Y0 + H - 0.28, POS.gabinete[2] + D / 2 - 0.05),
    ledR: new THREE.Vector3(POS.gabinete[0] - 1.55, Y0 + H - 0.28, POS.gabinete[2] + D / 2 - 0.05),
    proto: aMundo(proto, new THREE.Vector3(-10, 4, 12)),
    glandas, esp, espCentro: aMundo(esp.grupo, new THREE.Vector3(0, 0, 0)),
  };

  // ---- Pantalla ----
  let ultimo = "";
  function pintarLCD(s) {
    let fsm = "EN ESPERA";
    if (s.tanque_bloqueado) fsm = "BLOQUEO TANQUE";
    else if (s.bomba_activa) fsm = `REGANDO ${s.valvula_angulo}°`;
    const clave = `${s.modo_operacion}|${fsm}|${s.humedad_suelo_pct.toFixed(0)}|${s.nivel_tanque_pct.toFixed(0)}`;
    if (clave === ultimo) return;
    ultimo = clave;
    lcd.redibujar((c, w, h) => {
      c.fillStyle = "#0b3b2e"; c.fillRect(0, 0, w, h);
      c.fillStyle = s.tanque_bloqueado ? "#fca5a5" : "#86efac"; c.font = "bold 34px 'JetBrains Mono', monospace";
      c.fillText(fsm, 14, 40);
      c.fillStyle = "#d1fae5"; c.font = "24px 'JetBrains Mono', monospace";
      c.fillText(`${s.modo_operacion === "AUTOMATICO" ? "AUTO" : "MANUAL"} · suelo ${s.humedad_suelo_pct.toFixed(0)}% · tanque ${s.nivel_tanque_pct.toFixed(0)}%`, 14, 82);
    });
  }

  let tLcd = 0;
  function update(s, v, dt, t) {
    esp.update(s, v, dt);
    rele.update(s, v, dt);
    pV.m.emissiveIntensity = v.ledV ? 2.6 : 0.05; pV.luz.intensity = v.ledV ? 1.5 : 0;
    const parpadeo = s.alerta_nivel_critico ? (Math.sin(t * 0.0126) > 0 ? 1 : 0.15) : 0;
    pR.m.emissiveIntensity = 0.05 + parpadeo * 2.6; pR.luz.intensity = parpadeo * 1.5;
    tLcd += dt; if (tLcd > 0.25) { tLcd = 0; pintarLCD(s); }
  }

  const xE = POS.gabinete[0] - 1.35, yE = YC - 0.15, zE = POS.gabinete[2] - D / 2 + 0.3;
  const xR = POS.gabinete[0] + 1.05, yR = YC + 0.45;
  return {
    gabinete: {
      grupo: g, update,
      hit: [[POS.gabinete[0], YC, POS.gabinete[2], W + 0.2, H + 0.2, D + 0.2]],
      vistas: { comp: [[POS.gabinete[0] + 0.6, 3.6, 14.6], [POS.gabinete[0], YC - 0.35, POS.gabinete[2]]] },
      mmPorUnidad: 25,
      materialesRayosX: [cajaMat],
    },
    esp32: {
      grupo: esp.grupo, update: () => {},
      hit: [[xE, yE, zE, 1.3, 2.25, 0.5]],
      vistas: { comp: [[xE + 0.6, yE + 0.3, zE + 2.3], [xE, yE, zE]], detalle: [[xE + 0.9, yE + 0.95, zE + 2.0], [xE + 0.2, yE + 0.45, zE]] },
      mmPorUnidad: 25, centroDetalle: new THREE.Vector3(xE, yE + 0.5, zE),
      corte(on) { esp.levantar(on); },
    },
    rele: {
      grupo: rele.grupo, update: () => {},
      hit: [[xR, yR, zE, 2.2, 1.15, 0.7]],
      vistas: { comp: [[xR + 0.2, yR + 0.3, zE + 2.4], [xR, yR, zE]], detalle: [[xR + 0.75, yR + 0.75, zE + 1.85], [xR + 0.12, yR, zE + 0.25]] },
      mmPorUnidad: 25, centroDetalle: new THREE.Vector3(xR + 0.1, yR, zE),
      corte(on) { rele.corte(on); },
    },
  };
}
