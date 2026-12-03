# Comisionado POPE005 · tgs

App web instalable (PWA) para completar desde el celular, con o sin señal, los registros de pre-comisionado y comisionado del **POPE005** (F05 a F13) y generar el PDF con el formato del formulario.

- Selección por especialidad y tipo de ítem; lista de verificaciones OK / NC / N/A con faltante A/B.
- Anexo opcional de prueba de lazo (F12) con lecturas al 25-50-75-100 %.
- Prueba de carrera para válvulas de control, tablas de tensión/corriente para motores.
- Fotos, firmas en pantalla, cierre con huella digital y QR.
- Datos guardados en el teléfono (IndexedDB); funciona sin conexión una vez abierta.

**Uso:** abrir https://gestionoperativa-tgs.github.io/POPE005-Comisionado/ en Chrome (Android) o Safari (iPhone) → "Agregar a pantalla de inicio".

`tools/` contiene los scripts que generan `js/catalog.js` a partir de los Excel del procedimiento.
