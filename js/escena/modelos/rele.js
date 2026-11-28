// MÓDULO RELÉ DE 5 V (un canal) — modelado en MILÍMETROS (placa de 50 × 26 mm).
// Por dentro del relé SRD-05VDC-SL-C: bobina de cobre con núcleo de hierro, armadura
// articulada y tres contactos. Sin corriente, el contacto común (COM) toca NC.
// Con el GPIO 2 en alto, la bobina se magnetiza, baja la armadura y COM pasa a NO.
import { THREE, dyn, mat, matU, M, caja, cilindro, canvasTex, placaTexto } from "../util.js";

export function construirRele() {
  const g = new THREE.Group();
  const serig = canvasTex(500, 260, (c, w, h) => {
    const s = 10;
    c.fillStyle = "#1d4ed8"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#e5e7eb"; c.lineWidth = 3; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = "#f8fafc"; c.font = "bold 20px 'IBM Plex Sans', sans-serif"; c.textAlign = "center";
    [["DC+", 2.54], ["DC−", 0], ["IN", -2.54]].forEach(([t, y]) => c.fillText(t, 4.5 * s, (13 - y) * s + 7));
    [["NO", 5.08], ["COM", 0], ["NC", -5.08]].forEach(([t, y]) => c.fillText(t, 41.5 * s, (13 - y) * s + 7));
    c.font = "16px 'IBM Plex Sans', sans-serif"; c.fillText("1 Relay Module", 17 * s, 24 * s);
  });
  g.add(caja(50, 26, 1.6, [M.pcbAzul(), M.pcbAzul(), M.pcbAzul(), M.pcbAzul(), mat({ map: serig.tex, roughness: 0.45 }), M.pcbAzul()], 0, 0, 0));

  // Conector de entrada (3 pines) y componentes de control
  [2.54, 0, -2.54].forEach(y => g.add(caja(0.64, 0.64, 9, M.oro(), -22.5, y, 3.5)));
  g.add(caja(2.5, 7.6, 2.5, M.plasticoN(), -22.5, 0, 2.05));
  g.add(caja(6.5, 4.6, 3.5, M.plasticoB(), -11, 5, 2.55, 0.3));                          // optoacoplador PC817
  const opto = placaTexto("817", 4, 1.8, { color: "#334155", fuente: "bold 100px 'JetBrains Mono', monospace" }); opto.position.set(-11, 5, 4.31); g.add(opto);
  g.add(caja(3, 1.4, 1.1, M.chip(), -11, -3, 1.35, 0.2));                                // transistor
  const diodo = cilindro(1.2, 1.2, 4, M.plasticoN(), 12, -5.5, -8, 2); diodo.rotation.z = Math.PI / 2; g.add(diodo);
  g.add(cilindro(1.22, 1.22, 0.7, M.aluminio(), 12, -4, -8, 2).rotateZ(Math.PI / 2));
  const ledPwr = matU({ color: 0x7f1d1d, emissive: 0xff2222, emissiveIntensity: 1.4 });
  const ledEst = matU({ color: 0x14532d, emissive: 0x22ff66, emissiveIntensity: 0 });
  g.add(caja(2, 1.25, 0.8, ledPwr, -17, -9, 1.2, 0.2), caja(2, 1.25, 0.8, ledEst, -17, -5.5, 1.2, 0.2));
  [[-15, 9], [-7, 9], [-7, -3]].forEach(([x, y]) => g.add(caja(2, 1.25, 0.5, M.ceramica(), x, y, 1.05)));

  // Bornera verde de 3 tornillos (NO · COM · NC)
  const bornes = {};
  g.add(caja(10, 15.2, 10, mat({ color: 0x15803d, roughness: 0.5 }), 20, 0, 5.8, 0.4));
  [["NO", 5.08], ["COM", 0], ["NC", -5.08]].forEach(([n, y]) => {
    g.add(cilindro(1.7, 1.7, 1, M.acero(), 16, 20, y, 11.2).rotateX(Math.PI / 2));
    g.add(caja(3.2, 0.5, 0.6, M.plasticoN(), 20, y, 11.75));
    bornes[n] = new THREE.Vector3(25.5, y, 5);
  });

  // ---- Relé SRD-05VDC-SL-C (carcasa azul semitransparente) ----
  const rele = new THREE.Group(); rele.position.set(3, 0, 0.8); g.add(rele);
  const carcasaMat = matU({ color: 0x2563eb, roughness: 0.2, transparent: true, opacity: 0.93 }, "phys");
  rele.add(caja(19, 15.5, 15.3, carcasaMat, 0, 0, 7.65, 0.6));
  const tapaTxt = placaTexto(["SRD-05VDC-SL-C", "10A 250VAC", "10A 30VDC"], 17, 11, { color: "#e0f2fe", fuente: "bold 46px 'IBM Plex Sans', sans-serif" });
  tapaTxt.position.set(0, 0, 15.36); rele.add(dyn(tapaTxt));
  const interior = dyn(new THREE.Group()); interior.visible = false; rele.add(interior);
  // Bobina (cobre) con núcleo de hierro
  const bobina = cilindro(4.6, 4.6, 9, M.cobre(), 32, -3.5, 0, 6); bobina.rotation.x = Math.PI / 2; interior.add(bobina);
  const nucleoMat = matU({ color: 0x6b7280, roughness: 0.4, metalness: 0.9, emissive: 0x2563eb, emissiveIntensity: 0 });
  const nucleo = cilindro(1.8, 1.8, 11, nucleoMat, 16, -3.5, 0, 7); nucleo.rotation.x = Math.PI / 2; interior.add(nucleo);
  interior.add(caja(1.5, 10, 12, M.acero(), -8.5, 0, 6.5));                // yugo
  // Armadura articulada en el yugo
  const pivote = new THREE.Group(); pivote.position.set(-8.5, 0, 12.9); interior.add(pivote);
  pivote.add(caja(12, 7, 1, M.acero(), 6, 0, 0));
  const lamina = caja(9, 2.5, 0.4, M.cobre(), 14, 0, 0.2); pivote.add(lamina);
  pivote.add(cilindro(0.9, 0.9, 1.2, M.estano(), 12, 17.5, 0, 0).rotateX(Math.PI / 2));    // contacto móvil (COM)
  // Contactos fijos: NC arriba, NO abajo
  const contacto = (z, nombre) => {
    const c = cilindro(0.9, 0.9, 1, M.estano(), 12, 9, 0, z); c.rotation.x = Math.PI / 2; interior.add(c);
    interior.add(caja(1.2, 2.5, z - 1, M.cobre(), 9, 2.2 * (nombre === "NO" ? 1 : -1), (z - 1) / 2));
  };
  contacto(14.6, "NC"); contacto(10.8, "NO");
  // Chispa al cerrar
  const chispa = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), matU({ color: 0xfff7ae, emissive: 0xffe066, emissiveIntensity: 3, transparent: true, opacity: 0 }));
  chispa.position.set(9, 0, 11.6); interior.add(chispa);

  let ang = -0.08, chispaT = 0, prev = false;
  return {
    grupo: g, bornes,
    corte(on) { carcasaMat.opacity = on ? 0.14 : 0.93; carcasaMat.depthWrite = !on; interior.visible = on; tapaTxt.visible = !on; },
    update(s, v, dt) {
      const objetivo = v.releOn ? 0.1 : -0.08;   // reposo: COM toca NC (arriba) · activo: toca NO
      ang += (objetivo - ang) * (1 - Math.exp(-25 * dt));
      pivote.rotation.y = ang;
      ledEst.emissiveIntensity = v.releOn ? 2 : 0;
      nucleoMat.emissiveIntensity = v.releOn ? 0.5 : 0;
      if (v.releOn && !prev) chispaT = 1;
      prev = v.releOn;
      chispaT = Math.max(0, chispaT - dt * 4);
      chispa.material.opacity = chispaT;
    },
  };
}
