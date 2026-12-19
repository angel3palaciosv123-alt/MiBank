# Mi Bank — fuentes originales

Este paquete conserva los archivos fuente recuperados de la aplicación original.

## Contenido
- `Codigo.gs`: backend original de Google Apps Script.
- `Finanzas.html`: módulo original de Finanzas.
- `Apuestas.html`: módulo original de Apuestas.

## Importante
Estos archivos son la base de trabajo y respaldo; todavía NO son una aplicación estática lista para publicar en GitHub Pages.
El backend usa `google.script.run` y servicios de Google Apps Script (`SpreadsheetApp`), que no funcionan directamente en GitHub Pages.

Antes de desplegar Mi Bank habrá que:
1. Adaptar el backend para la nueva base de datos Supabase.
2. Sustituir las llamadas `google.script.run` por la API propia.
3. Incorporar la página Inicio y verificar la navegación.
4. Probar altas, ediciones, eliminaciones, saldos, traslados y apuestas.
5. Configurar el acceso privado con la cuenta Google.

No subir claves secretas, tokens ni credenciales a GitHub.
Mantener el repositorio como **Private**.
No borrar ni modificar la hoja de cálculo original hasta validar la migración.
