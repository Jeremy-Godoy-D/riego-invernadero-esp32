// Código mostrado en la pestaña Wokwi (main.py y diagram.json) y pestañas de código.
// Parte de simulacion3d/ (ver LEEME.md). Son scripts clásicos que comparten variables globales.

// =========================================================================
// 0. CÓDIGO EXACTO DE main.py Y diagram.json ENTREGADOS EN EL PDF
// =========================================================================
const RAW_MAIN_PY = `import network
import socket
import time
import math
import json
from machine import Pin, ADC, PWM, time_pulse_us
import dht

# ---------------------------------------------------------------------------
# 1. ASIGNACIÓN DE PINES
# ---------------------------------------------------------------------------
# Sensores (ADC1 para compatibilidad total con WiFi)
PIN_POT_SUELO  = 34   # ADC1_CH6 (Potenciómetro simula humedad suelo capacitivo)
PIN_LDR_SOLAR  = 35   # ADC1_CH7 (LDR radiación solar)
PIN_DHT        = 4    # GPIO 4 (DHT22 temperatura y humedad ambiental)
PIN_TRIG       = 5    # GPIO 5 (HC-SR04 Trigger)
PIN_ECHO       = 18   # GPIO 18 (HC-SR04 Echo con divisor de tensión 5V->3.3V)

# Actuadores e Indicadores
PIN_SERVO      = 13   # GPIO 13 (PWM para Servomotor SG90 - Válvula)
PIN_RELE       = 2    # GPIO 2 (Relé 5V para Bomba de Riego)
PIN_LED_BOMBA  = 19   # GPIO 19 (LED Verde - Estado Bomba)
PIN_LED_ALERTA = 21   # GPIO 21 (LED Rojo - Alerta Estanque Crítico)

# ---------------------------------------------------------------------------
# 2. PARÁMETROS OPERATIVOS
# ---------------------------------------------------------------------------
UMBRAL_RIEGO_INICIO      = 40.0 # Humedad < 40%: Iniciar riego
UMBRAL_RIEGO_CORTE       = 70.0 # Humedad >= 70%: Capacidad de campo (detener)
TANQUE_ALTURA_TOTAL_CM   = 200.0
TANQUE_UMBRAL_CRITICO_CM = 170.0 # Nivel < 15%: Bloqueo preventivo
TANQUE_UMBRAL_ALERTA_CM  = 150.0 # Nivel < 25%: Alerta LED Rojo

# Inicialización de Hardware
pot_suelo = ADC(Pin(PIN_POT_SUELO))
pot_suelo.atten(ADC.ATTN_11DB) # Rango 0 - 3.3V
pot_suelo.width(ADC.WIDTH_12BIT)

ldr_solar = ADC(Pin(PIN_LDR_SOLAR))
ldr_solar.atten(ADC.ATTN_11DB)
ldr_solar.width(ADC.WIDTH_12BIT)

sensor_dht = dht.DHT22(Pin(PIN_DHT))

pin_trig = Pin(PIN_TRIG, Pin.OUT)
pin_echo = Pin(PIN_ECHO, Pin.IN)

rele_bomba = Pin(PIN_RELE, Pin.OUT)
led_bomba  = Pin(PIN_LED_BOMBA, Pin.OUT)
led_alerta = Pin(PIN_LED_ALERTA, Pin.OUT)

# Servomotor SG90 (50 Hz)
servo = PWM(Pin(PIN_SERVO), freq=50)

def posicionar_servo(angulo):
angulo = max(0, min(180, angulo))
# SG90: 500 us (0°) a 2400 us (180°) sobre periodo de 20000 us (50Hz)
pulso_us = 500 + (angulo / 180.0) * 1900
duty_u16 = int((pulso_us / 20000.0) * 65535)
servo.duty_u16(duty_u16)

# Estado inicial
rele_bomba.value(0)
led_bomba.value(0)
led_alerta.value(0)
posicionar_servo(0)

# Variables de estado
telemetria = {
"humedad_suelo_pct": 50.0,
"radiacion_pct": 50.0,
"temperatura_c": 24.0,
"humedad_aire_pct": 60.0,
"distancia_tanque_cm": 50.0,
"nivel_tanque_pct": 75.0,
"vpd_kpa": 1.20,
"bomba_activa": False,
"valvula_angulo": 0,
"alerta_nivel_critico": False,
"modo_operacion": "AUTOMATICO",
"tiempo_activo_s": 0
}

# ---------------------------------------------------------------------------
# 3. FUNCIONES DE CÁLCULO Y SENSADO
# ---------------------------------------------------------------------------
def calcular_vpd(temp_c, hum_rel):
if hum_rel <= 0: return 0.0
vp_sat = 0.61078 * math.exp((17.27 * temp_c) / (temp_c + 237.3))
vpd = vp_sat * (1.0 - (hum_rel / 100.0))
return max(0.0, round(vpd, 2))

def medir_distancia():
pin_trig.value(0)
time.sleep_us(2)
pin_trig.value(1)
time.sleep_us(10)
pin_trig.value(0)
try:
    duracion = time_pulse_us(pin_echo, 1, 30000)
    if duracion > 0:
        return round((duracion * 0.0343) / 2.0, 1)
    return -1.0
except OSError:
    return -1.0

def actualizar_sensores():
raw_s = pot_suelo.read()
telemetria["humedad_suelo_pct"] = round((raw_s / 4095.0) * 100.0, 1)

raw_l = ldr_solar.read()
telemetria["radiacion_pct"] = round((raw_l / 4095.0) * 100.0, 1)

try:
    sensor_dht.measure()
    t = sensor_dht.temperature()
    h = sensor_dht.humidity()
    telemetria["temperatura_c"]    = round(t, 1)
    telemetria["humedad_aire_pct"] = round(h, 1)
    telemetria["vpd_kpa"]          = calcular_vpd(t, h)
except Exception:
    pass

dist = medir_distancia()
if dist > 0:
    telemetria["distancia_tanque_cm"] = dist
    nivel_pct = round(max(0.0, min(100.0, ((TANQUE_ALTURA_TOTAL_CM - dist) / TANQUE_ALTURA_TOTAL_CM) * 100.0)), 1)
    telemetria["nivel_tanque_pct"] = nivel_pct

if telemetria["distancia_tanque_cm"] >= TANQUE_UMBRAL_ALERTA_CM or telemetria["distancia_tanque_cm"] < 0:
    telemetria["alerta_nivel_critico"] = True
    led_alerta.value(1)
else:
    telemetria["alerta_nivel_critico"] = False
    led_alerta.value(0)

def ejecutar_algoritmo_riego():
tanque_vacio = (telemetria["distancia_tanque_cm"] >= TANQUE_UMBRAL_CRITICO_CM)

if telemetria["modo_operacion"] == "AUTOMATICO":
    if tanque_vacio:
        telemetria["bomba_activa"] = False
        telemetria["valvula_angulo"] = 0
    else:
        if telemetria["humedad_suelo_pct"] < UMBRAL_RIEGO_INICIO:
            telemetria["bomba_activa"] = True
            if telemetria["humedad_suelo_pct"] < 20.0 or telemetria["radiacion_pct"] > 75.0:
                telemetria["valvula_angulo"] = 90
            else:
                telemetria["valvula_angulo"] = 60
        elif telemetria["humedad_suelo_pct"] >= UMBRAL_RIEGO_CORTE:
            telemetria["bomba_activa"] = False
            telemetria["valvula_angulo"] = 0
else:
    # Modo Manual
    if tanque_vacio and telemetria["bomba_activa"]:
        telemetria["bomba_activa"] = False
        print("[SEGURIDAD]: Bomba desactivada por estanque vacío!")

rele_bomba.value(1 if telemetria["bomba_activa"] else 0)
led_bomba.value(1 if telemetria["bomba_activa"] else 0)
posicionar_servo(telemetria["valvula_angulo"])`;

const RAW_DIAGRAM_JSON = `{
  "version": 1,
  "author": "Jeremy Godoy & Mario Sandoval",
  "editor": "wokwi",
  "parts": [
{ "type": "wokwi-esp32-devkit-v1", "id": "esp", "top": 120, "left": 180, "attrs": {} },
{ "type": "wokwi-potentiometer", "id": "pot_suelo", "top": -40, "left": 50, "attrs": { "label": "Humedad Suelo (Capacitivo)" } },
{ "type": "wokwi-photoresistor-sensor", "id": "ldr_radiacion", "top": -40, "left": 320, "attrs": { "label": "LDR Radiacion Solar" } },
{ "type": "wokwi-dht22", "id": "dht_clima", "top": 100, "left": -60, "attrs": { "temperature": "24", "humidity": "60" } },
{ "type": "wokwi-hc-sr04", "id": "ultrasonico_tanque", "top": 280, "left": -100, "attrs": { "distance": "50" } },
{ "type": "wokwi-resistor", "id": "r_div1", "top": 360, "left": 60, "attrs": { "value": "1000" } },
{ "type": "wokwi-resistor", "id": "r_div2", "top": 400, "left": 60, "attrs": { "value": "2000" } },
{ "type": "wokwi-servo", "id": "servo_valvula", "top": -40, "left": 520, "attrs": { "label": "Servomotor SG90 (Valvula)" } },
{ "type": "wokwi-relay-module", "id": "rele_bomba", "top": 150, "left": 520, "attrs": { "label": "Rele 5V (Bomba Riego)" } },
{ "type": "wokwi-led", "id": "led_bomba", "top": 310, "left": 480, "attrs": { "color": "green", "label": "Bomba Activa" } },
{ "type": "wokwi-resistor", "id": "r_led_bomba", "top": 350, "left": 480, "attrs": { "value": "220" } },
{ "type": "wokwi-led", "id": "led_alerta", "top": 310, "left": 560, "attrs": { "color": "red", "label": "Tanque Bajo" } },
{ "type": "wokwi-resistor", "id": "r_led_alerta", "top": 350, "left": 560, "attrs": { "value": "220" } }
  ],
  "connections": [
[ "pot_suelo:GND", "esp:GND.1", "black", [] ],
[ "pot_suelo:VCC", "esp:3V3", "red", [] ],
[ "pot_suelo:SIG", "esp:D34", "green", [] ],
[ "ldr_radiacion:VCC", "esp:3V3", "red", [] ],
[ "ldr_radiacion:GND", "esp:GND.1", "black", [] ],
[ "ldr_radiacion:AO", "esp:D35", "yellow", [] ],
[ "dht_clima:VCC", "esp:3V3", "red", [] ],
[ "dht_clima:GND", "esp:GND.1", "black", [] ],
[ "dht_clima:SDA", "esp:D4", "blue", [] ],
[ "ultrasonico_tanque:VCC", "esp:VIN", "red", [] ],
[ "ultrasonico_tanque:GND", "esp:GND.1", "black", [] ],
[ "ultrasonico_tanque:TRIG", "esp:D5", "orange", [] ],
[ "ultrasonico_tanque:ECHO", "r_div1:1", "purple", [] ],
[ "r_div1:2", "esp:D18", "purple", [] ],
[ "r_div1:2", "r_div2:1", "purple", [] ],
[ "r_div2:2", "esp:GND.1", "black", [] ],
[ "servo_valvula:GND", "esp:GND.2", "black", [] ],
[ "servo_valvula:V+", "esp:VIN", "red", [] ],
[ "servo_valvula:PWM", "esp:D13", "magenta", [] ],
[ "rele_bomba:VCC", "esp:VIN", "red", [] ],
[ "rele_bomba:GND", "esp:GND.2", "black", [] ],
[ "rele_bomba:IN", "esp:D2", "blue", [] ],
[ "esp:D19", "r_led_bomba:1", "green", [] ],
[ "r_led_bomba:2", "led_bomba:A", "green", [] ],
[ "led_bomba:C", "esp:GND.2", "black", [] ],
[ "esp:D21", "r_led_alerta:1", "red", [] ],
[ "r_led_alerta:2", "led_alerta:A", "red", [] ],
[ "led_alerta:C", "esp:GND.2", "black", [] ]
  ]
}`;

document.getElementById("code-main-box").textContent = RAW_MAIN_PY;
document.getElementById("code-diagram-box").textContent = RAW_DIAGRAM_JSON;

let activeCodeTab = "main";
function switchCodeTab(tab) {
  activeCodeTab = tab;
  document.getElementById("wtab-main").className = tab === "main" ? "w-file-tab active" : "w-file-tab";
  document.getElementById("wtab-diagram").className = tab === "diagram" ? "w-file-tab active" : "w-file-tab";
  document.getElementById("wtab-dash").className = tab === "dash" ? "w-file-tab active" : "w-file-tab";

  document.getElementById("code-main-box").style.display = tab === "main" ? "block" : "none";
  document.getElementById("code-diagram-box").style.display = tab === "diagram" ? "block" : "none";
  document.getElementById("embedded-dashboard-preview").style.display = tab === "dash" ? "block" : "none";
}

function copiarCodigoActual() {
  const txt = activeCodeTab === "diagram" ? RAW_DIAGRAM_JSON : RAW_MAIN_PY;
  navigator.clipboard.writeText(txt);
  const btn = document.getElementById("btn-copy-code");
  btn.textContent = "✅ ¡Copiado al Portapapeles!";
  setTimeout(() => { btn.textContent = "📋 Copiar Código"; }, 2000);
}
