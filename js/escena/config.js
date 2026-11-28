// CONFIGURACIÓN DE LA MAQUETA
// Escala general: 1 unidad = 0,5 m. Eje X = sentido del agua (izquierda → derecha),
// Y = arriba, Z+ = hacia la cámara. Los componentes pequeños se muestran ampliados
// (cada ficha dice cuánto) y se modelan en milímetros reales.

export const LINEA_Y = 1.25;          // altura de la tubería principal
export const TUBO_R = 0.1065;         // tubo de PVC de ½" (21,3 mm) a escala ×5
export const TANQUE = { x: -13, radio: 1.2, alto: 4.0, base: 0.3 };

export const POS = {
  estanque:    [-13, 0, 0],
  bomba:       [-9, 0, 0],
  valvula:     [-5, LINEA_Y, 0],
  invernadero: [5, 0, 0],
  suelo:       [3.3, 0.55, 2.25],
  clima:       [5, 0, 0],          // mástil del DHT22 en el pasillo
  ldr:         [8.6, 0, 5.6],      // mástil exterior de la fotocelda
  gabinete:    [-2, 0, 6.6],       // delante del tramo libre de tubería: no tapa nada
};

export const ZANJA_Z = 4.6;           // canaleta de cables (corre a lo largo de X)

// Colores de cable = los de diagram.json (DHT y relé se separan para distinguirlos)
export const COLOR = {
  suelo: 0x22c55e, ldr: 0xeab308, dht: 0x3b82f6, trig: 0xf97316, echo: 0xa855f7,
  servo: 0xec4899, rele: 0x06b6d4, ledV: 0x22c55e, ledR: 0xef4444, agua: 0x38bdf8,
};

// Fichas técnicas (datos del PDF del proyecto). escala: cómo se muestra respecto a la realidad.
export const FICHAS = {
  estanque: {
    num: "①", titulo: "Estanque de 200 cm + sensor ultrasónico HC-SR04", pin: "GPIO 5 (TRIG), GPIO 18 (ECHO)",
    desc: "El HC-SR04 está en la tapa, mirando hacia abajo. Emite un pulso de ultrasonido y mide cuánto tarda el eco: más tiempo = más distancia = menos agua. El ECHO sale a 5 V, por eso pasa por un divisor 1 kΩ / 2 kΩ que lo baja a 3,3 V para el ESP32.",
    vcc: "5 V (VIN)", rango: "2–400 cm, alerta ≥150, bloqueo ≥170", interfaz: "Pulso TRIG 10 µs / tiempo de ECHO",
    escala: "Tanque a escala real, sensor ampliado ×12,5", detalle: "Ver el sensor por dentro",
  },
  bomba: {
    num: "②", titulo: "Bomba centrífuga", pin: "Encendida por el relé (GPIO 2)",
    desc: "Un motor hace girar el impulsor: sus aspas lanzan el agua hacia afuera por la fuerza centrífuga, y eso la empuja por la tubería. No tiene inteligencia: solo funciona cuando el relé le da corriente.",
    vcc: "Corriente vía relé (NO/COM)", rango: "Protegida: no arranca si el tanque está bajo 15 %", interfaz: "Encendido / apagado",
    escala: "Escala de la maqueta", detalle: "Cortar la carcasa",
  },
  valvula: {
    num: "③", titulo: "Válvula de bola ½\" + servomotor SG90", pin: "GPIO 13 (PWM 50 Hz)",
    desc: "El servo gira el eje de la válvula. Dentro hay una bola con un agujero: a 0° el agujero queda atravesado y el agua no pasa; a 60° pasa la mitad; a 90° el agujero queda alineado con el tubo y pasa todo.",
    vcc: "4,8–6 V (VIN)", rango: "0° cerrada, 60° media, 90° máxima", interfaz: "Pulso de 500–2400 µs cada 20 ms",
    escala: "Ampliada ×5 (válvula de 70 mm)", detalle: "Ver la bola y los engranajes",
  },
  invernadero: {
    num: "④", titulo: "Invernadero y riego por goteo", pin: "12 goteros, 2 camas",
    desc: "El agua llega por un colector y se reparte en dos cintas de goteo, una por cama. Cada planta tiene su gotero. Las plantas muestran cómo están: marchitas bajo 20 %, con estrés entre 20 y 40 %, sanas entre 40 y 85 %, y encharcadas por encima.",
    vcc: "—", rango: "Riego desde <40 % hasta 70 %", interfaz: "Hidráulica",
    escala: "Escala de la maqueta",
  },
  suelo: {
    num: "⑤", titulo: "Sonda capacitiva de humedad del suelo", pin: "GPIO 34 (ADC1_CH6)",
    desc: "Mide cuánta agua hay en la tierra por capacitancia: el agua cambia el campo eléctrico entre sus pistas internas. Entrega un voltaje de 0 a 3,3 V que el ESP32 convierte en un número de 0 a 4095. En Wokwi se simula con un potenciómetro.",
    vcc: "3,3 V", rango: "0–4095 → 0–100 %", interfaz: "Analógica (ADC de 12 bits)",
    escala: "Ampliada ×8 (sonda de 98 mm)", detalle: "Ver el campo eléctrico",
  },
  clima: {
    num: "⑥", titulo: "Sensor de clima DHT22", pin: "GPIO 4 (1-Wire)",
    desc: "Mide temperatura y humedad del aire dentro del invernadero. Va dentro de un abrigo de platos blancos para que el sol no lo caliente. Con sus datos se calcula el VPD (qué tan seco está el aire). No decide el riego: informa.",
    vcc: "3,3 V", rango: "−40 a 80 °C (±0,5), 0–100 % HR", interfaz: "Digital de un solo cable",
    escala: "Ampliado ×12,5", detalle: "Ver el sensor por dentro",
  },
  ldr: {
    num: "⑥", titulo: "Fotocelda LDR (luz del sol)", pin: "GPIO 35 (ADC1_CH7)",
    desc: "Es una resistencia que cambia con la luz: con más sol, conduce más. Está afuera, en un mástil sin sombras. Si la luz pasa de 75 % mientras se riega, el ESP32 abre la válvula al máximo para compensar la evaporación.",
    vcc: "3,3 V", rango: "0–100 % (≈0–10 000 lux)", interfaz: "Analógica (ADC de 12 bits)",
    escala: "Ampliada ×12,5", detalle: "Ver la pista de la fotocelda",
  },
  gabinete: {
    num: "⑦", titulo: "Gabinete de control", pin: "ESP32 + relé + LEDs",
    desc: "Aquí está el cerebro. El ESP32 lee los sensores, decide con main.py y da las órdenes. El relé es el interruptor que enciende la bomba. Arriba están los pilotos: verde = bomba encendida (GPIO 19), rojo = tanque bajo (GPIO 21), y una pantalla con el estado.",
    vcc: "5 V USB, lógica 3,3 V", rango: "—", interfaz: "Wi-Fi → app Kodular",
    escala: "Electrónica ampliada ×20",
  },
  esp32: {
    num: "⑦", titulo: "ESP32 DevKit V1 (51 × 28 mm)", pin: "30 pines, 3,3 V",
    desc: "Microcontrolador de dos núcleos a 240 MHz con Wi-Fi. Bajo el blindaje metálico del módulo WROOM-32 están el chip ESP32, la memoria flash y un cristal de 40 MHz. Los pines usados se encienden cuando pasa una señal, y en el chip se ilumina el bloque que está trabajando.",
    vcc: "5 V USB → 3,3 V (AMS1117)", rango: "ADC 12 bits, PWM, Wi-Fi 2,4 GHz", interfaz: "MicroPython (main.py)",
    escala: "Ampliado ×20", detalle: "Levantar el blindaje",
  },
  rele: {
    num: "⑦", titulo: "Módulo relé de 5 V", pin: "Entrada IN = GPIO 2",
    desc: "Un interruptor que se mueve con un imán. Cuando el GPIO 2 se enciende, la bobina se magnetiza, atrae una lámina de hierro y el contacto común (COM) pasa de NC a NO: la bomba recibe corriente. El optoacoplador separa la parte de potencia del ESP32.",
    vcc: "5 V (VIN)", rango: "Contactos 10 A, 250 V", interfaz: "Digital (alto = encendido)",
    escala: "Ampliado ×20", detalle: "Ver la bobina y los contactos",
  },
};
