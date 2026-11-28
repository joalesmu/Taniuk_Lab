# Interoperabilidad y formatos abiertos

## Principio

Taniuk Lab no debe convertir su propio formato en requisito para usar los materiales. Un proyecto puede entrar desde un formato externo, trabajarse en el modelo interno y salir en el formato que necesita la herramienta de destino. El respaldo TLAB es una opción adicional para trasladar una sesión completa, no un sustituto de XLSX, CSV, JSON, ZIP, WAV o TXT.

## Tres niveles de intercambio

1. **Formatos nativos.** Son la vía preferida cuando el material tiene un destino conocido: XLSX de colaboración para Taniuk; CSV y `virgula-idioma-1` JSON para la interfaz de Vírgula; ZIP `virgula-paquete-*` para revisiones; WAV/TXT para audio; CSV/TXT/JSON para listas y textos.
2. **Datos estructurados.** Cada adaptador transforma el formato nativo en un modelo de dominio con relaciones explícitas. Las claves, IDs de origen, lenguas, orden, metadatos y referencias a recursos se conservan. El modelo interno no pretende sustituir la ontología ni la base de datos de una herramienta externa.
3. **Paquete portable TLAB.** `manifest.json` y `workspace.json` transportan una sesión local, su historial acotado y sus recursos binarios. Cada tipo conserva su propio `workspaceType` y versión de datos. Una herramienta externa puede ignorar el historial y utilizar el contenido de datos que conozca, o limitarse a extraer sus formatos nativos.

## Contrato del paquete de sesión

- `manifest.json` identifica `format: taniuk-lab-package`, `contentType: workspace-session` y la versión del paquete.
- `workspace.json` utiliza `format: taniuk-lab-workspace`, `schemaVersion: 1`, un `workspaceType`, los datos del módulo, referencias a recursos y un historial acotado.
- Los archivos binarios se guardan como entradas separadas en `assets/` o `binary/`. Los objetos JSON pueden referirse a ellos con una marca `$tlabBinary`.
- La descripción formal del sobre se encuentra en `schemas/tlab-workspace-v1.schema.json`.
- Las versiones futuras deben aumentar `schemaVersion` cuando cambie el contrato, y mantener un proceso de migración explícito. No se deben reinterpretar silenciosamente campos desconocidos.

## Compatibilidad sin acoplamiento

La compatibilidad se establece mediante adaptadores, no forzando que todas las herramientas compartan las mismas tablas. Por ejemplo, `ID_PALABRA` sigue perteneciendo a Taniuk; Vírgula conserva sus claves de interfaz; un paquete de audio preserva sus propias fichas y referencias. Taniuk Lab no genera IDs canónicos ni sustituye la autoridad de las herramientas de origen.

Los datos que no sean reconocidos por un adaptador deben preservarse cuando sea posible, pero nunca presentarse como si se comprendiera su significado. Los campos desconocidos de un XLSX se mantienen en el libro original y no se editan por inferencia.

## Límites

El paquete TLAB de sesión es una estructura documentada y versionada, pero sus objetos `data` siguen teniendo esquemas específicos por herramienta. No equivale todavía a un estándar universal de datos lingüísticos. Para intercambiar datos entre herramientas independientes, deben preferirse primero los formatos nativos documentados o acordar un perfil de datos explícito, por ejemplo, un futuro perfil de vocabulario con identificadores de lengua y conceptos separados de las traducciones.

El uso de un código ISO por sí solo tampoco resuelve todas las distinciones dialectales, comunitarias o de variante. Cuando esa diferencia sea importante, debe conservarse el identificador o metadato más específico disponible en la fuente.
