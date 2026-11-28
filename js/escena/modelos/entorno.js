// ENTORNO: cielo, sol, luces, césped, grava y canaleta de cables.
// El sol y el color del cielo dependen de la luz que mide la LDR (state.radiacion_pct):
// lo que ves arriba es exactamente lo que el sensor está midiendo.
import { THREE, dyn, canvasTex, mat, suavizar, sombras } from "../util.js";
import { ZANJA_Z } from "../config.js";

export function construirEntorno(ctx) {
  const { scene } = ctx;
  const g = new THREE.Group();
  scene.add(g);

  // ---- Cielo: domo con degradado (shader simple) ----
  const cieloMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { cArriba: { value: new THREE.Color(0x5aa9e6) }, cHorizonte: { value: new THREE.Color(0xdff1ff) } },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: "uniform vec3 cArriba; uniform vec3 cHorizonte; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6,0.0,1.0); gl_FragColor = vec4(mix(cHorizonte,cArriba,pow(h,0.7)),1.0); }",
  });
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 16), cieloMat);
  cielo.renderOrder = -10;
  g.add(cielo);

  // ---- Luces ----
  const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x5b7a2e, 0.9);
  g.add(hemi);
  const sol = new THREE.DirectionalLight(0xfff4e0, 2.4);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -22, right: 22, top: 16, bottom: -16, near: 5, far: 90 });
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  sol.target.position.set(-3, 0, 1);
  g.add(sol, sol.target);
  const discoSol = new THREE.Mesh(new THREE.SphereGeometry(3.2, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff7d6, toneMapped: false, fog: false }));
  g.add(dyn(discoSol));

  // ---- Césped (textura de ruido) ----
  const cesped = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = "#5f8f3a"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) {
      const v = Math.random();
      c.fillStyle = v < 0.5 ? "rgba(70,110,40,0.55)" : (v < 0.85 ? "rgba(120,160,70,0.5)" : "rgba(160,170,90,0.45)");
      c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 2 + Math.random() * 4);
    }
  }, { repetir: true });
  cesped.tex.repeat.set(40, 40);
  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), mat({ map: cesped.tex, roughness: 1 }));
  suelo.rotation.x = -Math.PI / 2;
  suelo.receiveShadow = true;
  g.add(suelo);

  // ---- Plataforma de grava donde está la instalación ----
  const grava = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = "#b9b2a6"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) {
      const v = 150 + Math.random() * 80;
      c.fillStyle = `rgb(${v},${v - 6},${v - 14})`;
      c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 0.6 + Math.random() * 1.6, 0, 7); c.fill();
    }
  }, { repetir: true });
  grava.tex.repeat.set(10, 5);
  const plataforma = new THREE.Mesh(new THREE.PlaneGeometry(34, 17), mat({ map: grava.tex, roughness: 1 }));
  plataforma.rotation.x = -Math.PI / 2;
  plataforma.position.set(-2.5, 0.012, 1.3);
  plataforma.receiveShadow = true;
  g.add(plataforma);

  // ---- Canaleta de cables (los cables viajan por aquí hasta el gabinete) ----
  const canaletaMat = mat({ color: 0x6b7280, roughness: 0.8 });
  const canaleta = new THREE.Mesh(new THREE.BoxGeometry(23.4, 0.05, 0.5), canaletaMat);
  canaleta.position.set(-2.2, 0.03, ZANJA_Z);
  canaleta.receiveShadow = true;
  g.add(canaleta);

  // ---- Colinas lejanas y algunos árboles para dar contexto (estáticos) ----
  const colinaMat = mat({ color: 0x6d8f4e, roughness: 1 });
  [[-60, -70, 30, 9], [10, -85, 42, 12], [70, -60, 28, 8], [-90, 10, 26, 7]].forEach(([x, z, r, h]) => {
    const c = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), colinaMat);
    c.scale.y = h / r; c.position.set(x, -0.2, z); g.add(c);
  });
  const troncoMat = mat({ color: 0x6b4f2a, roughness: 0.9 }), copaMat = mat({ color: 0x3f6f2a, roughness: 0.9 });
  [[-22, -9], [-19, -12], [16, -10], [19, -7], [-24, 8], [17, 10]].forEach(([x, z], i) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 2.4, 8), troncoMat); t.position.set(x, 1.2, z);
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 + (i % 3) * 0.3, 1), copaMat); c.position.set(x, 3.2, z);
    g.add(sombras(t), sombras(c));
  });

  // ---- Actualización: sol y cielo según la LDR ----
  let radVis = -1;
  const cA = new THREE.Color(), cH = new THREE.Color();
  const A_DIA = new THREE.Color(0x4b9de0), A_OSC = new THREE.Color(0x1b2440);
  const H_DIA = new THREE.Color(0xdff1ff), H_OSC = new THREE.Color(0xe7a76b);
  function update(s, v, dt) {
    const objetivo = s.radiacion_pct / 100;
    const r = radVis < 0 ? objetivo : suavizar(radVis, objetivo, 2.5, dt);
    if (Math.abs(r - radVis) < 0.0005) return;
    radVis = r;
    const elev = THREE.MathUtils.degToRad(6 + r * 66);
    const az = THREE.MathUtils.degToRad(-35 + r * 20);
    const d = 55;
    sol.position.set(-3 + Math.sin(az) * Math.cos(elev) * d, Math.sin(elev) * d, 1 + Math.cos(az) * Math.cos(elev) * d);
    discoSol.position.copy(sol.position).multiplyScalar(2.6);
    sol.intensity = 0.5 + r * 2.4;
    sol.color.setHSL(0.1, 0.9 - r * 0.6, 0.6 + r * 0.32);
    hemi.intensity = 0.45 + r * 0.6;
    cA.copy(A_OSC).lerp(A_DIA, r);
    cH.copy(H_OSC).lerp(H_DIA, Math.min(1, r * 1.3));
    cieloMat.uniforms.cArriba.value.copy(cA);
    cieloMat.uniforms.cHorizonte.value.copy(cH);
    if (scene.fog) scene.fog.color.copy(cH);
    ctx.renderer.toneMappingExposure = 0.85 + r * 0.25;
  }

  return { grupo: g, update, sol };
}
