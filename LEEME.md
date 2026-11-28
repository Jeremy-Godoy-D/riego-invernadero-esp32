# Simulación 3D — Riego ESP32

Simulación interactiva del sistema de riego: la maqueta 3D, el circuito Wokwi y la app Kodular
comparten el mismo estado y la misma lógica que `../main.py`.

## Cómo abrirla
Desde la carpeta del proyecto: `python -m http.server 8090` y abrir
http://localhost:8090/simulacion3d/index.html (necesita internet la primera vez para cargar Three.js).

## Cómo se usa (se explica en un minuto)
Todo responde a tres preguntas:
1. **Lo que mide** (panel izquierdo): 4 sensores. Abre una tarjeta para cambiar su valor.
2. **Lo que decide** (panel derecho): qué hace el ESP32 y por qué.
3. **Lo que hace**: bomba, válvula y aviso del tanque; modo automático o manual.

En la escena hay tres niveles de zoom:
- **Nivel 1 · Sistema**: vista general con los números ①–⑦.
- **Nivel 2 · Componente**: clic en cualquier pieza → la cámara vuela y se abre su ficha.
- **Nivel 3 · Detalle**: botón 🔍 de la ficha → corte interno y regla en milímetros
  (ESP32 con el blindaje levantado, válvula con la bola y los engranajes del servo, relé con su bobina…).

Otros controles: **▶ Explicar paso a paso** (recorrido de 8 pasos), **Capas** (cables, números,
ver a través, cámara que sigue la acción), **Tiempo** (pausa, ×10 y ☀ simular un día de 24 h en 2 min).

## Estructura
| Archivo | Qué contiene |
|---|---|
| `index.html` | Esqueleto de la página (paneles, vista Wokwi, app Kodular). |
| `css/estilos.css` | Estilos. |
| `js/01_codigo_fuente.js` | Código de main.py y diagram.json que muestra la pestaña Wokwi. |
| `js/02_vistas.js` | Cambio entre vista 3D y Wokwi, paneles y ventanas. |
| `js/03_logica.js` | **Estado + algoritmo de riego.** Debe decidir igual que `main.py`. |
| `js/04_interfaz.js` | Interfaz «Mide / Decide / Hace» y ayudas flotantes. |
| `js/05_simulacion.js` | Física (el suelo se seca, el riego moja, el tanque baja) y bucle principal. |
| `js/06_dia.js` | Modo «Simular un día». |
| `js/escena/main.js` | Escena 3D: cámara, niveles de zoom, interacción, capas. |
| `js/escena/cadena.js` | Causa → efecto: los efectos aparecen después de su causa (pulso, decisión, relé, bomba, agua, servo, goteo). |
| `js/escena/recorrido.js` | Recorrido guiado. |
| `js/escena/config.js` | Posiciones, colores de cable y fichas técnicas. |
| `js/escena/util.js` | Materiales, tuberías con codos, texturas, etiquetas. |
| `js/escena/modelos/*.js` | Un archivo por componente. Los pequeños están modelados **en milímetros reales** (esp32.js, valvula.js, rele.js, sensores.js…). |
| `pruebas/` | Prueba automática de la lógica. |

La escena 3D solo **lee** el estado; nunca decide. Si el 3D no carga, la simulación sigue
funcionando en los paneles y en la pestaña Wokwi.

## Prueba de la lógica (tras cualquier cambio en 03_logica.js)
    node pruebas/probar_logica.mjs
Compara más de 3000 pasos contra la función real `ejecutar_algoritmo_riego()` de `../main.py`
y verifica que la frase «¿Por qué?» nunca afirme algo falso.
