"""Ejecuta la función REAL ejecutar_algoritmo_riego() de ../../main.py (sin hardware)
sobre una secuencia de pasos leída por stdin (JSON) y devuelve los resultados."""
import json, re, sys, pathlib
src = (pathlib.Path(__file__).resolve().parents[2] / "main.py").read_text(encoding="utf-8")
func = re.search(r"^def ejecutar_algoritmo_riego\(\):.*?(?=^# ====|^def )", src, re.S | re.M).group(0)
consts = "\n".join(re.findall(r"^(?:UMBRAL_RIEGO_\w+|TANQUE_\w+)\s*=.*$", src, re.M))
class Pin:
    def value(self, v): pass
ns = {"rele_bomba": Pin(), "led_bomba": Pin(), "posicionar_servo": lambda a: None, "print": lambda *a: None}
exec(consts + "\n" + func, ns)
ns["telemetria"] = t = {"humedad_suelo_pct": 50.0, "radiacion_pct": 65.0, "distancia_tanque_cm": 50.0,
                        "bomba_activa": False, "valvula_angulo": 0, "modo_operacion": "AUTOMATICO"}
out = []
for p in json.load(sys.stdin):
    for k in ("humedad_suelo_pct", "radiacion_pct", "distancia_tanque_cm", "modo_operacion"):
        t[k] = p[k]
    if t["modo_operacion"] == "MANUAL" and "cmd_bomba" in p:
        t["bomba_activa"] = p["cmd_bomba"]; t["valvula_angulo"] = p["cmd_valvula"]
    ns["ejecutar_algoritmo_riego"]()
    out.append({"bomba": t["bomba_activa"], "valvula": t["valvula_angulo"]})
print(json.dumps(out))
