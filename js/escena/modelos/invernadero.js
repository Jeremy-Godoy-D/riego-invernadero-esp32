// (D) INVERNADERO TIPO TÚNEL Y CULTIVO DE TOMATE
// El lateral delantero está enrollado (como se hace para ventilar), así la cámara ve dentro.
// Las plantas reflejan la humedad del suelo; las manchas de humedad crecen bajo cada gotero
// mientras gotea, y se secan despacio cuando el riego para.
import { THREE, mat, matU, M, caja, cilindro, canvasTex, suavizar, sombras } from "../util.js";

export function construirInvernadero(ctx) {
  const { scene } = ctx;
  const g = new THREE.Group();
  g.position.set(5, 0, 0);
  scene.add(g);
  const RA = 4.2, LARGO = 10;

  // ---- Estructura: arcos cada 2 u + correas ----
  const acero = mat({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.85 });
  for (let i = 0; i <= 5; i++) {
    const arco = new THREE.Mesh(new THREE.TorusGeometry(RA, 0.05, 8, 48, Math.PI), acero);
    arco.rotation.y = Math.PI / 2; arco.position.x = -LARGO / 2 + i * 2;
    g.add(sombras(arco, true, false));
  }
  [Math.PI / 2, Math.PI / 4, (3 * Math.PI) / 4].forEach(a => {
    const c = cilindro(0.035, 0.035, LARGO, acero, 8, 0, Math.sin(a) * RA, -Math.cos(a) * RA);
    c.rotation.z = Math.PI / 2; g.add(c);
  });
  // ---- Cubierta de plástico (de atrás hasta pasado el techo) y paredes de los extremos ----
  const plasticoMat = matU({ color: 0xf1f5f9, roughness: 0.3, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false });
  const cubierta = new THREE.Mesh(new THREE.CylinderGeometry(RA, RA, LARGO, 48, 1, true, Math.PI * 0.28, Math.PI * 0.72), plasticoMat);
  cubierta.rotation.z = Math.PI / 2;
  cubierta.renderOrder = 3;
  g.add(cubierta);
  // Rollo del lateral enrollado
  const ang = Math.PI * 1.72;
  const rollo = cilindro(0.09, 0.09, LARGO, mat({ color: 0xe2e8f0, roughness: 0.5 }), 12, 0, Math.sin(ang - Math.PI) * -RA, 0);
  rollo.rotation.z = Math.PI / 2;
  rollo.position.set(0, -Math.cos(Math.PI * 0.22 + Math.PI / 2) * 0 + RA * Math.sin(Math.PI * 0.28), RA * Math.cos(Math.PI * 0.28));
  g.add(rollo);
  [-LARGO / 2, LARGO / 2].forEach(x => {
    const pared = new THREE.Mesh(new THREE.CircleGeometry(RA, 48, 0, Math.PI), plasticoMat);
    pared.rotation.y = Math.PI / 2; pared.position.x = x; pared.renderOrder = 3; g.add(pared);
  });

  // ---- Camas elevadas con borde de madera ----
  const tierraTex = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = "#7a5230"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { const v = Math.random(); c.fillStyle = v < 0.5 ? "rgba(60,40,22,0.5)" : "rgba(150,110,70,0.35)"; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  }, { repetir: true });
  tierraTex.tex.repeat.set(4, 1);
  const tierraMat = matU({ color: 0xffffff, map: tierraTex.tex, roughness: 0.95 });
  const maderaMat = M.madera();
  const zCamas = [-1.8, 1.8];
  zCamas.forEach(z => {
    g.add(sombras(caja(8, 0.48, 1.6, tierraMat, 0, 0.27, z)));
    g.add(sombras(caja(8.12, 0.52, 0.06, maderaMat, 0, 0.27, z - 0.83)), sombras(caja(8.12, 0.52, 0.06, maderaMat, 0, 0.27, z + 0.83)));
    g.add(sombras(caja(0.06, 0.52, 1.72, maderaMat, -4.03, 0.27, z)), sombras(caja(0.06, 0.52, 1.72, maderaMat, 4.03, 0.27, z)));
  });
  const yTierra = 0.515;

  // ---- Manchas de humedad bajo cada gotero ----
  const goteros = ctx.goteros.map(p => new THREE.Vector3(p.x - 5, yTierra + 0.004, p.z));
  const manchaMat = matU({ color: 0x2a1a0e, transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.4 });
  const manchas = new THREE.InstancedMesh(new THREE.CircleGeometry(0.32, 24).rotateX(-Math.PI / 2), manchaMat, goteros.length);
  g.add(manchas);
  const charcoMat = matU({ color: 0x7dd3fc, transparent: true, opacity: 0, roughness: 0.05, metalness: 0.2 }, "phys");
  zCamas.forEach(z => { const ch = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 1.3), charcoMat); ch.rotation.x = -Math.PI / 2; ch.position.set(0, yTierra + 0.008, z); g.add(ch); });

  // ---- Plantas de tomate (6 por cama), con tutor, tallo, hojas compuestas y frutos ----
  const xs = [1.5, 2.9, 4.3, 5.7, 7.1, 8.5].map(x => x - 5);
  const plantas = [];
  zCamas.forEach(z => xs.forEach(x => plantas.push(new THREE.Vector3(x, yTierra, z))));
  const N = plantas.length, HOJAS = 8, FRUTOS = 3;
  const tutorMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.025, 1.5, 6), maderaMat, N);
  const talloMat = matU({ color: 0x4d7c0f, roughness: 0.7 });
  const talloMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.032, 1.15, 6), talloMat, N);
  // Hoja: forma con lóbulos (ShapeGeometry), ligeramente curvada
  const hs = new THREE.Shape();
  hs.moveTo(0, 0); hs.bezierCurveTo(0.08, 0.05, 0.12, 0.18, 0.06, 0.32); hs.bezierCurveTo(0.03, 0.36, -0.03, 0.36, -0.06, 0.32); hs.bezierCurveTo(-0.12, 0.18, -0.08, 0.05, 0, 0);
  const hojaGeo = new THREE.ShapeGeometry(hs, 6);
  hojaGeo.rotateX(-Math.PI / 2); // la hoja crece hacia -Z local; luego se orienta
  const p = hojaGeo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.25 * p.getZ(i) * p.getZ(i));
  hojaGeo.computeVertexNormals();
  const hojaMat = matU({ color: 0x2f9e44, roughness: 0.65, side: THREE.DoubleSide });
  const hojasMesh = new THREE.InstancedMesh(hojaGeo, hojaMat, N * HOJAS);
  const frutoMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 14, 10), mat({ color: 0xffffff, roughness: 0.35 }), N * FRUTOS);
  const _o = new THREE.Object3D(), _c = new THREE.Color();
  plantas.forEach((pl, i) => {
    _o.position.set(pl.x + 0.12, pl.y + 0.75, pl.z); _o.rotation.set(0, 0, 0); _o.scale.set(1, 1, 1); _o.updateMatrix(); tutorMesh.setMatrixAt(i, _o.matrix);
    _o.position.set(pl.x, pl.y + 0.575, pl.z); _o.updateMatrix(); talloMesh.setMatrixAt(i, _o.matrix);
    for (let k = 0; k < FRUTOS; k++) {
      _o.position.set(pl.x + Math.cos(k * 2.1 + i) * 0.13, pl.y + 0.5 + k * 0.16, pl.z + Math.sin(k * 2.1 + i) * 0.13);
      _o.scale.setScalar(0.8 + ((i + k) % 3) * 0.15); _o.updateMatrix(); frutoMesh.setMatrixAt(i * FRUTOS + k, _o.matrix);
      frutoMesh.setColorAt(i * FRUTOS + k, _c.setHex((i + k) % 4 === 0 ? 0x65a30d : 0xdc2626));
    }
  });
  [tutorMesh, talloMesh, hojasMesh, frutoMesh].forEach(m => { m.castShadow = true; g.add(m); });

  // ---- Estado ----
  let caida = -1, mojado = new Float32Array(goteros.length).fill(0.3), colorHoja = new THREE.Color(0x2f9e44), t0 = 0, tHojas = 1;
  const cSeco = new THREE.Color(0xb07a4a), cHumedo = new THREE.Color(0x4a3220);
  function update(s, v, dt, t) {
    const h = s.humedad_suelo_pct;
    // Tierra: de seca (clara) a húmeda (oscura)
    tierraMat.color.copy(cSeco).lerp(cHumedo, Math.min(1, h / 80)).multiplyScalar(1.9);
    // Aspecto de las plantas (tabla de la guía)
    let objetivo, col;
    if (h < 20) { objetivo = 0.75; col = 0x9ca34a; }
    else if (h < 40) { objetivo = 0.35; col = 0x65a30d; }
    else if (h <= 85) { objetivo = 0.0; col = 0x2f9e44; }
    else { objetivo = 0.2; col = 0xa3b18a; }
    caida = caida < 0 ? objetivo : suavizar(caida, objetivo, 1.2, dt);
    colorHoja.lerp(_c.setHex(col), 1 - Math.exp(-1.5 * dt));
    hojaMat.color.copy(colorHoja);
    talloMat.color.copy(colorHoja).multiplyScalar(0.75);
    charcoMat.opacity = suavizar(charcoMat.opacity, h > 85 ? Math.min(0.5, (h - 85) / 20) : 0, 1.5, dt);
    // Hojas: inclinación + leve brisa (se recalcula ~15 veces por segundo)
    t0 += dt; tHojas += dt;
    if (tHojas >= 0.066) { tHojas = 0;
    plantas.forEach((pl, i) => {
      const brisa = Math.sin(t0 * 1.3 + i * 0.7) * 0.05 * (1 - caida);
      for (let k = 0; k < HOJAS; k++) {
        const nivel = Math.floor(k / 2), yaw = k * 2.4 + i;
        _o.position.set(pl.x + Math.cos(yaw) * 0.03, pl.y + 0.35 + nivel * 0.21, pl.z + Math.sin(yaw) * 0.03);
        _o.rotation.set(0, -yaw, 0);
        _o.rotateX(-0.55 + caida * 1.4 + brisa);
        _o.scale.setScalar(1.25 - nivel * 0.12);
        _o.updateMatrix(); hojasMesh.setMatrixAt(i * HOJAS + k, _o.matrix);
      }
    });
    hojasMesh.instanceMatrix.needsUpdate = true;
    }
    // Manchas de humedad: crecen con el goteo, se secan con el sol
    for (let i = 0; i < goteros.length; i++) {
      const obj = v.goteo > 0.05 ? 1.0 : 0.25 + (h / 100) * 0.5;
      mojado[i] = suavizar(mojado[i], obj, v.goteo > 0.05 ? 0.35 : 0.08, dt);
      _o.position.copy(goteros[i]); _o.rotation.set(0, 0, 0); _o.scale.setScalar(mojado[i]); _o.updateMatrix();
      manchas.setMatrixAt(i, _o.matrix);
    }
    manchas.instanceMatrix.needsUpdate = true;
  }

  return {
    invernadero: {
      grupo: g, update,
      hit: [[5, 2.1, 0, 10.2, 4.4, 8.6]],
      vistas: { comp: [[5, 6.6, 12.4], [5, 1.0, 0]] },
      mmPorUnidad: 500,
      materialesRayosX: [plasticoMat],
    },
  };
}
