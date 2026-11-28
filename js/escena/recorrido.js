// RECORRIDO GUIADO: 8 pasos que siguen las tres preguntas (mide → decide → hace).
// Cada paso mueve la cámara, puede abrir el detalle "por dentro" y aplicar una situación.
const PASOS = [
  { titulo: "El recorrido del agua", comp: null,
    texto: "El agua viaja de izquierda a derecha: sale del estanque (1), la empuja la bomba (2), pasa por la válvula (3) y gotea en el invernadero (4). El gabinete con el ESP32 (7) lo controla todo, y los cables de colores llevan la información." },
  { titulo: "Mide: el nivel del estanque", comp: "estanque", detalle: true,
    texto: "El HC-SR04 manda un pulso de ultrasonido (celeste) y espera el eco (violeta). Con el tiempo de ida y vuelta calcula la distancia hasta el agua: más centímetros = menos agua." },
  { titulo: "Mide: la humedad del suelo", comp: "suelo", detalle: true, escenario: "seco",
    texto: "La sonda capacitiva crea un campo eléctrico en la tierra; el agua lo cambia. El ESP32 lee ese voltaje por el GPIO 34. Pusimos el suelo en 28 %: está seco." },
  { titulo: "Decide: el cerebro ESP32", comp: "esp32", detalle: true,
    texto: "Levantamos el blindaje: debajo está el chip. Mira cómo se iluminan sus bloques: el ADC lee la sonda, el núcleo 1 ejecuta main.py y compara 28 % con 40 % y decide regar." },
  { titulo: "Hace: el relé enciende la bomba", comp: "rele", detalle: true,
    texto: "El GPIO 2 magnetiza la bobina del relé: la armadura baja y el contacto común pasa de NC a NO. Así un pin de 3,3 V enciende una bomba de mucha más potencia." },
  { titulo: "Hace: la válvula y el servo", comp: "valvula", detalle: true, escenario: "severo",
    texto: "Ahora hay calor extremo (suelo 15 %, sol 90 %). El GPIO 13 manda un pulso de 1450 µs (osciloscopio) y el SG90 gira la bola a 90°: el agujero queda alineado y pasa todo el caudal." },
  { titulo: "El resultado: riego por goteo", comp: "invernadero",
    texto: "El agua llega por el colector a las dos cintas y cae gota a gota junto a cada planta. Las manchas de humedad crecen y las plantas se recuperan. Al llegar a 70 % el riego se corta solo." },
  { titulo: "Seguridad: tanque vacío", comp: "estanque", escenario: "critico",
    texto: "Si el agua baja de 15 % (el sensor mide ≥ 170 cm), la bomba se bloquea aunque el suelo esté seco: así no trabaja en seco y no se quema. El LED rojo avisa." },
];

export function crearRecorrido(api) {
  let i = 0, abierto = false, timer = null;
  const $ = id => document.getElementById(id);

  function pintar() {
    const p = PASOS[i];
    $("tour-step-badge").textContent = `Paso ${i + 1} de ${PASOS.length}`;
    $("tour-step-title").textContent = p.titulo;
    $("tour-step-text").textContent = p.texto;
    $("btn-tour-prev").disabled = i === 0;
    $("btn-tour-next").textContent = i === PASOS.length - 1 ? "Terminar" : "Siguiente";
    const dots = $("tour-dots"); dots.innerHTML = "";
    PASOS.forEach((_, k) => { const d = document.createElement("span"); d.className = "tour-dot" + (k === i ? " on" : ""); d.onclick = () => { i = k; pintar(); }; dots.appendChild(d); });
    clearTimeout(timer);
    if (p.escenario) aplicarEscenario(p.escenario);
    if (!p.comp) api.setCameraView("overview");
    else {
      api.focusComponente(p.comp);
      if (p.detalle) timer = setTimeout(() => abierto && api.verPorDentro(), 1300);
    }
    $("ficha-tecnica-3d").classList.add("en-recorrido");
  }
  function iniciar() { abierto = true; i = 0; $("tour-bar-3d").classList.add("open"); pintar(); }
  function mover(d) { if (i + d >= PASOS.length) { salir(); return; } i = Math.max(0, i + d); pintar(); }
  function salir() {
    abierto = false; clearTimeout(timer);
    $("tour-bar-3d").classList.remove("open");
    $("ficha-tecnica-3d").classList.remove("en-recorrido");
    api.cerrarFichaTecnica();
  }
  return { iniciar, mover, salir, activo: () => abierto };
}
