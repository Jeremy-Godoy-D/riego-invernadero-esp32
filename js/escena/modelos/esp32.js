// ESP32 DevKit V1 (DOIT, 30 pines) — modelado en MILÍMETROS.
// Ejes de la placa: X = ancho (28 mm), Y = largo (51,4 mm, antena arriba), Z = hacia afuera.
// Detalles reales: módulo ESP32-WROOM-32 (18 × 25,5 mm) con blindaje y antena impresa,
// regulador AMS1117, conversor USB CP2102, botones EN/BOOT, micro-USB, LED rojo de
// alimentación y LED azul conectado al GPIO 2 (por eso se enciende junto con el relé).
import { THREE, dyn, mat, matU, M, caja, cilindro, canvasTex, placaTexto, etiqueta } from "../util.js";

// Orden real de los pines (de la antena hacia el USB)
const IZQ = ["EN", "VP", "VN", "D34", "D35", "D32", "D33", "D25", "D26", "D27", "D14", "D12", "D13", "GND", "VIN"];
const DER = ["D23", "D22", "TX0", "RX0", "D21", "D19", "D18", "D5", "TX2", "RX2", "D4", "D2", "D15", "GND", "3V3"];
const PASO = 2.54, X_FILA = 12.7, Y0 = 17.78;
const W = 28, L = 51.4;

export function construirESP32(coloresPin) {
  const g = new THREE.Group();
  const pinPos = {};
  IZQ.forEach((n, i) => { if (!pinPos[n]) pinPos[n] = new THREE.Vector3(-X_FILA, Y0 - i * PASO, 0); });
  DER.forEach((n, i) => { const k = n === "GND" ? "GND2" : n; pinPos[k] = new THREE.Vector3(X_FILA, Y0 - i * PASO, 0); });

  // ---- PCB con serigrafía ----
  const serig = canvasTex(560, 1028, (c, w, h) => {
    const s = w / W; // px por mm
    c.fillStyle = "#121418"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#e5e7eb"; c.lineWidth = 3; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = "#e5e7eb"; c.font = `bold ${1.5 * s}px 'JetBrains Mono', monospace`; c.textBaseline = "middle";
    const yPx = y => (L / 2 - y) * s;
    IZQ.forEach((n, i) => { c.textAlign = "left"; c.fillText(n, (W / 2 - X_FILA + 1.6) * s, yPx(Y0 - i * PASO)); });
    DER.forEach((n, i) => { c.textAlign = "right"; c.fillText(n, (W / 2 + X_FILA - 1.6) * s, yPx(Y0 - i * PASO)); });
    // Anillos de cobre de cada agujero
    c.fillStyle = "#b9965a";
    [-X_FILA, X_FILA].forEach(x => { for (let i = 0; i < 15; i++) { c.beginPath(); c.arc((W / 2 + x) * s, yPx(Y0 - i * PASO), 0.95 * s, 0, 7); c.fill(); } });
    c.textAlign = "center"; c.fillStyle = "#f8fafc"; c.font = `bold ${2.1 * s}px 'IBM Plex Sans', sans-serif`;
    c.fillText("ESP32 DEVKIT V1", w / 2, yPx(-15.2));
    c.font = `${1.4 * s}px 'IBM Plex Sans', sans-serif`;
    c.fillText("EN", (W / 2 - 9.5) * s, yPx(-20)); c.fillText("BOOT", (W / 2 + 9.5) * s, yPx(-20));
    c.fillText("PWR", (W / 2 - 7) * s, yPx(-12.2)); c.fillText("IO2", (W / 2 + 7) * s, yPx(-12.2));
  });
  const pcbMat = [M.pcbNegra(), M.pcbNegra(), M.pcbNegra(), M.pcbNegra(), mat({ map: serig.tex, roughness: 0.42, metalness: 0.08 }), M.pcbNegra()];
  g.add(caja(W, L, 1.6, pcbMat, 0, 0, 0));

  // ---- Pines dorados, soldaduras y regletas ----
  const nombres = Object.keys(pinPos);
  const pines = new THREE.InstancedMesh(new THREE.BoxGeometry(0.64, 0.64, 11.5), M.oro(), 30);
  const sold = new THREE.InstancedMesh(new THREE.ConeGeometry(0.85, 1.1, 10).rotateX(Math.PI / 2), M.estano(), 30);
  const _o = new THREE.Object3D();
  let k = 0;
  [-X_FILA, X_FILA].forEach(x => { for (let i = 0; i < 15; i++, k++) {
    _o.position.set(x, Y0 - i * PASO, -3.0); _o.updateMatrix(); pines.setMatrixAt(k, _o.matrix);
    _o.position.set(x, Y0 - i * PASO, 1.35); _o.updateMatrix(); sold.setMatrixAt(k, _o.matrix);
  } });
  g.add(pines, sold);
  [-X_FILA, X_FILA].forEach(x => g.add(caja(2.5, 38.1, 2.5, M.plasticoN(), x, 0, -2.05)));

  // ---- Módulo ESP32-WROOM-32 ----
  const modulo = new THREE.Group(); modulo.position.set(0, 12.95, 1.2); g.add(modulo);
  const antena = canvasTex(180, 70, (c, w, h) => {
    c.fillStyle = "#1e2a3a"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#d4a537"; c.lineWidth = 5; c.beginPath(); c.moveTo(14, h - 6);
    for (let i = 0; i < 7; i++) { const x = 18 + i * 22; c.lineTo(x, 12); c.lineTo(x + 11, 12); c.lineTo(x + 11, h - 14); c.lineTo(x + 22, h - 14); }
    c.stroke();
  });
  modulo.add(caja(18, 25.5, 0.8, [M.pcbNegra(), M.pcbNegra(), M.pcbNegra(), M.pcbNegra(), mat({ color: 0x1e2a3a, roughness: 0.5 }), M.pcbNegra()], 0, 0, 0));
  const antM = new THREE.Mesh(new THREE.PlaneGeometry(17, 6.2), mat({ map: antena.tex, roughness: 0.4, metalness: 0.3 }));
  antM.position.set(0, 9.4, 0.41); modulo.add(antM);
  // Componentes bajo el blindaje
  const chip = caja(6, 6, 0.9, M.chip(), -2, -2, 0.85, 0.2); modulo.add(chip);
  const chipTxt = placaTexto(["ESP32", "D0WDQ6"], 5, 3, { color: "#9ca3af", fuente: "bold 90px 'JetBrains Mono', monospace" });
  chipTxt.position.set(-2, -2, 1.31); modulo.add(chipTxt);
  const flash = caja(5, 6, 1, M.chip(), 4.6, -6, 0.9, 0.2); modulo.add(flash);
  const flashTxt = placaTexto(["FLASH", "4 MB"], 4.4, 2.6, { color: "#9ca3af", fuente: "bold 80px 'JetBrains Mono', monospace" }); flashTxt.position.set(4.6, -6, 1.41); modulo.add(flashTxt);
  modulo.add(caja(3.2, 2.5, 0.8, M.acero(), 4.6, 1.2, 0.8, 0.2));
  const xtal = placaTexto("40.000", 3, 1.2, { color: "#475569", fuente: "bold 90px 'JetBrains Mono', monospace" }); xtal.position.set(4.6, 1.2, 1.21); modulo.add(xtal);
  for (let i = 0; i < 10; i++) modulo.add(caja(1, 0.5, 0.5, M.ceramica(), -6.5 + (i % 5) * 1.6, i < 5 ? 4 : -7.8, 0.65));
  // Blindaje metálico (se levanta en "ver por dentro")
  const escudoTex = canvasTex(320, 356, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, w, h); grad.addColorStop(0, "#c9ced3"); grad.addColorStop(1, "#9ea5ad");
    c.fillStyle = grad; c.fillRect(0, 0, w, h);
    c.fillStyle = "#5b6470"; c.textAlign = "center"; c.font = "bold 28px 'IBM Plex Sans', sans-serif";
    c.fillText("ESP32-WROOM-32", w / 2, 120); c.font = "20px 'IBM Plex Sans', sans-serif";
    c.fillText("Wi-Fi + Bluetooth", w / 2, 160); c.fillText("240 MHz · 2 núcleos", w / 2, 192); c.fillText("4 MB flash", w / 2, 224);
    c.strokeStyle = "#5b6470"; c.lineWidth = 3; c.strokeRect(20, 20, w - 40, h - 40);
  });
  const escudo = dyn(new THREE.Group()); modulo.add(escudo);
  const escudoMat = [M.aluminio(), M.aluminio(), M.aluminio(), M.aluminio(), mat({ map: escudoTex.tex, roughness: 0.32, metalness: 0.9 }), M.aluminio()];
  escudo.add(caja(15.8, 17.6, 2.4, escudoMat, 0, -3.15, 1.6));

  // ---- Resto de la placa ----
  g.add(caja(7.5, 5.6, 2.6, M.acero(), 0, -L / 2 + 2.6, 2.1, 0.6));                   // micro-USB
  g.add(caja(6.5, 3.5, 1.6, M.chip(), -6, -9.5, 1.6, 0.2));                            // AMS1117
  g.add(caja(6.5, 1.2, 0.3, M.estano(), -6, -7.3, 0.95));
  const reg = placaTexto("AMS1117", 6, 1.6, { color: "#9ca3af", fuente: "bold 100px 'JetBrains Mono', monospace" }); reg.position.set(-6, -9.5, 2.41); g.add(reg);
  g.add(caja(5, 5, 0.9, M.chip(), 6, -10.5, 1.25, 0.2));                               // CP2102
  const cp = placaTexto(["CP2102", "USB-UART"], 4.6, 2.6, { color: "#9ca3af", fuente: "bold 80px 'JetBrains Mono', monospace" }); cp.position.set(6, -10.5, 1.71); g.add(cp);
  [[-9.5, "EN"], [9.5, "BOOT"]].forEach(([x]) => {
    g.add(caja(3.5, 6, 2, M.acero(), x, -22.5, 1.8, 0.3));
    g.add(caja(1.6, 3, 1.2, M.plasticoN(), x, -22.5, 3.3, 0.3));
  });
  const ledRojo = matU({ color: 0x7f1d1d, emissive: 0xff2222, emissiveIntensity: 1.6 });
  const ledAzulMat = matU({ color: 0x1e3a8a, emissive: 0x3b82f6, emissiveIntensity: 0 });
  g.add(caja(2, 1.25, 0.8, ledRojo, -7, -14.2, 1.2, 0.2));
  g.add(caja(2, 1.25, 0.8, ledAzulMat, 7, -14.2, 1.2, 0.2));
  for (let i = 0; i < 12; i++) g.add(caja(1, 0.5, 0.5, M.ceramica(), -4 + (i % 4) * 2.6, -4 - Math.floor(i / 4) * 1.6, 1.05));

  // ---- Conectores Dupont de colores en los pines usados (brillan al pasar señal) ----
  const brillo = {};
  Object.entries(coloresPin).forEach(([n, col]) => {
    const p = pinPos[n]; if (!p) return;
    const m = matU({ color: col, emissive: col, emissiveIntensity: 0.15, roughness: 0.5 });
    const d = caja(2.5, 2.5, 8, m, p.x, p.y, 6.2, 0.2);
    g.add(d);
    brillo[n] = { m, v: 0 };
  });
  const punta = n => { const p = pinPos[n]; return new THREE.Vector3(p.x, p.y, 10.2); };

  // ---- Panel del chip: qué bloque está trabajando ----
  // Recuadro fijo en pantalla (no lo tapan los paneles laterales)
  const panelDiv = document.createElement("div");
  panelDiv.className = "lbl3d die die-fijo";
  panelDiv.innerHTML = "<div class='die-t'>Dentro del chip ESP32: qué parte trabaja ahora</div><canvas width='300' height='236'></canvas><div class='die-pie'>Se ilumina el bloque que está trabajando</div>";
  document.body.appendChild(panelDiv);
  const panel = { set visible(on) { panelDiv.classList.toggle("on", on); }, get visible() { return panelDiv.classList.contains("on"); } };
  const lienzo = panelDiv.querySelector("canvas");
  const BLOQUES = [
    ["cpu0", "Núcleo 0", "Wi-Fi y red"], ["cpu1", "Núcleo 1", "ejecuta main.py"],
    ["adc", "ADC1", "GPIO 34 y 35"], ["ledc", "PWM (LEDC)", "GPIO 13, al servo"],
    ["gpio", "GPIO", "2, 5, 18, 19 y 21"], ["rmt", "1-Wire", "GPIO 4, al DHT22"],
    ["ram", "RAM 520 KB", "variables"], ["rf", "Radio 2,4 GHz", "hacia la app"],
  ];
  let tPanel = 0;
  function dibujarPanel(act) {
    const c = lienzo.getContext("2d");
    c.fillStyle = "#0b1220"; c.fillRect(0, 0, 300, 236);
    BLOQUES.forEach(([id, t1, t2], i) => {
      const x = 6 + (i % 2) * 147, y = 6 + Math.floor(i / 2) * 57, a = Math.min(1, act[id] || 0);
      c.fillStyle = `rgba(56,189,248,${0.08 + a * 0.55})`; c.strokeStyle = `rgba(125,211,252,${0.25 + a * 0.75})`; c.lineWidth = 1.5;
      c.fillRect(x, y, 141, 51); c.strokeRect(x + 0.5, y + 0.5, 140, 50);
      c.fillStyle = a > 0.3 ? "#ffffff" : "#cbd5e1"; c.font = "bold 13px 'IBM Plex Sans', sans-serif"; c.fillText(t1, x + 8, y + 21);
      c.fillStyle = "#94a3b8"; c.font = "11px 'IBM Plex Sans', sans-serif"; c.fillText(t2, x + 8, y + 39);
    });
  }

  let levantado = 0, objetivoLev = 0;
  return {
    grupo: g, punta, chipLocal: new THREE.Vector3(-2, 10.95, 3),
    levantar(on) { objetivoLev = on ? 1 : 0; panel.visible = on; },
    pulsoPin(n, fuerza = 1) { if (brillo[n]) brillo[n].v = Math.max(brillo[n].v, fuerza); },
    update(s, v, dt) {
      Object.values(brillo).forEach(b => { b.v = Math.max(0, b.v - dt * 1.6); b.m.emissiveIntensity = 0.15 + b.v * 1.6; });
      ledAzulMat.emissiveIntensity = v.releOn ? 2.2 : 0;
      levantado += (objetivoLev - levantado) * (1 - Math.exp(-5 * dt));
      // El blindaje se levanta y se aparta hacia un costado: deja ver el chip
      escudo.position.set(levantado * 21, levantado * 2, levantado * 9);
      escudo.rotation.y = levantado * 0.5;
      tPanel += dt;
      if (panel.visible && tPanel > 0.1) { tPanel = 0; dibujarPanel(v.act); }
    },
  };
}
