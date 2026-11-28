// Prueba automática: la lógica del navegador (js/03_logica.js) debe decidir EXACTAMENTE
// lo mismo que ejecutar_algoritmo_riego() de main.py, paso a paso (incluida la histéresis).
// Uso:  node pruebas/probar_logica.mjs
import fs from "node:fs"; import vm from "node:vm"; import path from "node:path";
import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const dir = path.dirname(fileURLToPath(import.meta.url));

const el = () => ({ value: "", textContent: "", className: "", style: {}, disabled: false, children: [],
  classList: { contains: () => false, add() {}, remove() {}, toggle() {} },
  setAttribute() {}, removeAttribute() {}, appendChild() {}, removeChild() {} });
const ctx = vm.createContext({ console, Math, document: { getElementById: el, createElement: el, createDocumentFragment: el, activeElement: null } });
vm.runInContext('let vistaActual = "3d";', ctx);
vm.runInContext(fs.readFileSync(path.join(dir, "../js/03_logica.js"), "utf8"), ctx);
const S = vm.runInContext("state", ctx), correr = vm.runInContext("ejecutarAlgoritmoRiego", ctx);
const explicar = vm.runInContext("explicarDecision", ctx);

// Secuencia: escenarios fijos + recorridos lentos (para la histéresis) + pasos aleatorios
let semilla = 7; const rnd = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
const pasos = [];
const P = (h, r, d, modo = "AUTOMATICO", cmd) => pasos.push({ humedad_suelo_pct: h, radiacion_pct: r, distancia_tanque_cm: d, modo_operacion: modo, ...(cmd || {}) });
P(28, 55, 45); P(15, 90, 45); P(74, 65, 50); P(22, 65, 182);           // los 4 escenarios
for (let h = 10; h <= 90; h += 2) P(h, 50, 60);                           // sube: histéresis
for (let h = 90; h >= 10; h -= 2) P(h, 80, 60);                           // baja con sol fuerte
for (let d = 100; d <= 195; d += 5) P(30, 50, d);                         // se vacía el tanque
for (let i = 0; i < 3000; i++) {
  const manual = rnd() < 0.25;
  P(+(rnd() * 100).toFixed(1), +(rnd() * 100).toFixed(1), +(10 + rnd() * 185).toFixed(1),
    manual ? "MANUAL" : "AUTOMATICO",
    manual && rnd() < 0.5 ? { cmd_bomba: rnd() < 0.5, cmd_valvula: [0, 60, 90][Math.floor(rnd() * 3)] } : null);
}

const esperado = JSON.parse(execFileSync("python3", [path.join(dir, "referencia_main.py")], { input: JSON.stringify(pasos) }).toString());
Object.assign(S, { humedad_suelo_pct: 50, radiacion_pct: 65, distancia_tanque_cm: 50, bomba_activa: false, valvula_angulo: 0, modo_operacion: "AUTOMATICO" });

let fallos = 0, fallosFrase = 0;
pasos.forEach((p, i) => {
  Object.assign(S, { humedad_suelo_pct: p.humedad_suelo_pct, radiacion_pct: p.radiacion_pct, distancia_tanque_cm: p.distancia_tanque_cm, modo_operacion: p.modo_operacion });
  if (p.modo_operacion === "MANUAL" && "cmd_bomba" in p) { S.bomba_activa = p.cmd_bomba; S.valvula_angulo = p.cmd_valvula; }
  correr();
  const e = esperado[i];
  if (S.bomba_activa !== e.bomba || S.valvula_angulo !== e.valvula) {
    if (fallos++ < 10) console.log(`✗ paso ${i}`, p, "navegador:", S.bomba_activa, S.valvula_angulo, "main.py:", e);
  }
  // La frase "¿Por qué?" no puede afirmar algo falso sobre la humedad
  const f = explicar(S).frase, h = S.humedad_suelo_pct;
  if ((/< 40 %/.test(f) && !(h < 40)) || (/< 20 %/.test(f) && !(h < 20)) || (/≥ 70 %/.test(f) && !(h >= 70))) {
    if (fallosFrase++ < 5) console.log(`✗ frase falsa en paso ${i}: "${f}"`);
  }
});
console.log(`\n${pasos.length} pasos comparados con main.py → ${fallos === 0 ? "✔ idénticos" : "✗ " + fallos + " diferencias"}`);
console.log(`Frases "¿Por qué?" → ${fallosFrase === 0 ? "✔ todas correctas" : "✗ " + fallosFrase + " incorrectas"}`);
process.exit(fallos || fallosFrase ? 1 : 0);
