# Mi Bank — primera versión web funcional

Esta versión conserva los módulos originales de Finanzas y Apuestas y añade una portada web.

## Cómo probar
1. Descomprime el ZIP.
2. Para una prueba rápida, abre `index.html` en el navegador.
3. Para instalar como PWA y probar el modo sin conexión, publica la carpeta en GitHub Pages (requiere HTTPS).

## Persistencia en esta versión
Los datos se guardan localmente en el navegador mediante `localStorage`. Eso permite probar altas, movimientos, apuestas, resultados y ajustes sin depender de Apps Script. Los datos no se sincronizan todavía entre dispositivos ni se guardan aún en Supabase. No borres la hoja original de Google Sheets.

## Siguiente etapa
Conectar el adaptador `js/mibank.js` a Supabase y configurar el acceso seguro antes de guardar datos financieros en la nube. No colocar claves `service_role` ni secretos en archivos públicos.
