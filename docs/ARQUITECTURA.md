# Arquitectura de Taniuk Lab 0.3.0

## Criterio rector

Taniuk Lab funciona como un espacio local de transformación e intercambio de materiales lingüísticos. Es independiente de Taniuk y Vírgula, pero dispone de adaptadores para los formatos que esas herramientas utilizan. Los formatos de entrada y salida no determinan la estructura de la interfaz ni limitan los usos posteriores de los datos.

## Capas

1. **Entrada y adaptadores.** Reciben XLSX de colaboración, CSV de traducción, ZIP de Vírgula, texto plano y paquetes TLAB. Cada adaptador reconoce el formato y conserva el original cuando el flujo lo necesita.
2. **Modelo interno.** Convierte cada entrada a datos estructurados específicos del dominio. Los campos mantienen su identidad, la lengua y la relación con el registro de origen. El modelo no depende del orden de columnas del XLSX ni de la disposición de una pantalla.
3. **Sesión de trabajo.** Una sesión tiene un identificador local, tipo, nombre, estado, historial y referencias a recursos binarios. Las sesiones son independientes entre sí.
4. **Persistencia local.** IndexedDB conserva datos, historial y metadatos. Un almacén de objetos separado conserva archivos binarios fuente y procesados para no reescribirlos en cada autoguardado.
5. **Adaptadores de salida.** Reconstruyen el formato que espera cada herramienta o producen formatos portables y generales. Exportar no modifica el original ni el proyecto de origen.

## Gestor de proyectos y sesiones

- Autoguardado después de una breve pausa y guardado explícito mediante «Guardar ahora».
- Lista de proyectos con búsqueda, filtro por tipo, apertura, eliminación y exportación de respaldo.
- Cada importación o encargo crea una sesión nueva. Abrir otra sesión guarda la actual; no la sustituye ni requiere exportarla primero.
- Historial por sesión con deshacer y rehacer, limitado a las últimas 40 operaciones. Los archivos fuente no se duplican dentro del historial.
- Los proyectos permanecen en el navegador y dispositivo de origen. IndexedDB no es sincronización ni un respaldo externo.
- El paquete de respaldo `workspace-session` permite transportar una sesión completa, incluidos los archivos binarios asociados.

## Formatos e interoperabilidad

| Herramienta o material | Entrada | Modelo de trabajo | Salida nativa |
|---|---|---|---|
| Catálogo Taniuk | XLSX de colaboración, enlace público Drive o enlace exportable de Google Sheets | Filas, encabezados, grupos ISO, celdas editadas y filas nuevas | XLSX reconstruido sobre el libro original |
| Traducción Vírgula | CSV de idioma | Claves originales, traducciones y metadatos | CSV y JSON `virgula-idioma-1` |
| Revisión Vírgula | ZIP `virgula-paquete-*` | `fichas.json`, listas, clips y referencias | ZIP corregido sobre los recursos originales |
| Listas y textos | Texto, TXT, MD o TLAB | Unidades ordenadas y mapa de traducciones por lengua | JSON/CSV/TXT dentro de TLAB; CSV por lengua |
| Audio | Archivo de audio | Referencia al original, parámetros, proceso y transcripción | WAV procesado y TXT de transcripción |
| Conceptos y recursos | Datos, imágenes, audios, documentos y enlaces | Concepto, expresiones por lengua y recursos relacionados | Paquete TLAB con JSON y medios |

El paquete TLAB tiene `manifest.json`, un `contentType` y datos versionados. Los paquetes de proyecto y concepto existentes siguen siendo válidos; `workspace-session` agrega la portabilidad de una sesión de cualquiera de los módulos. El sobre portable está documentado en `schemas/tlab-workspace-v1.schema.json`. Los formatos nativos siguen disponibles: TLAB no los reemplaza ni exige que otras aplicaciones conozcan su formato interno. Consulta `docs/INTEROPERABILIDAD.md` para el contrato y sus límites.

## Taniuk: preservación de identidad

- `ID_PALABRA` y demás identificadores se preservan, pero no se muestran como campos de captura.
- Las palabras nuevas se exportan sin `ID_PALABRA`; el catálogo asigna el identificador al importar.
- Los registros existentes conservan su ID exacto. Taniuk Lab no genera IDs oficiales ni decide duplicados o variantes.
- Las lenguas se identifican mediante el código del encabezado, como `TRADUCCION_WIX` o `TRAD_CAT_SPA`; los códigos no están codificados como una lista cerrada.
- `CATEGORIA` puede contener un ID interno. Si es así, permanece protegido y no se muestra como texto para la persona colaboradora. El Apps Script puede adjuntar `CATEGORIA_NOMBRE` como columna auxiliar de solo lectura, consultada desde `CATEGORIAS.nombre_categoria`. El importador sigue leyendo `CATEGORIA` por su encabezado original; la columna auxiliar solo aporta contexto y no sustituye la relación interna.

## Unicode y grafías

- Los valores lingüísticos se guardan literalmente. No se transliteran, no se eliminan diacríticos y no se aplica normalización NFKC.
- NFC se utiliza únicamente para comparaciones conservadoras cuando se necesita reconocer equivalencia canónica; el contenido original no se sustituye por el resultado normalizado.
- El signo `+` es un carácter válido. `+ki`, `-ta` y otros valores se escriben en XLSX como celdas de texto OOXML (`inlineStr`), no como fórmulas.
- JSON conserva las cadenas Unicode. CSV se genera en UTF-8 con BOM y conserva el signo `+` literal; al importarlo a una hoja de cálculo se deben definir las columnas como texto para que `+`, `-`, `=` o `@` iniciales no sean interpretados como fórmulas. No se antepone un apóstrofo, porque cambiaría el dato lingüístico.
- Las comparaciones de etiquetas no eliminan mayúsculas ni espacios y solo consideran la equivalencia canónica NFC. No sustituyen la revisión humana de significado o pronunciación.

## Límites deliberados

- No hay servidor, cuenta, sincronización ni escritura directa en Drive/Sheets/AppSheet.
- Los enlaces de archivos Drive y hojas de Google Sheets se intentan leer desde el navegador (las hojas se exportan a XLSX). CORS, permisos o páginas intermedias pueden impedirlo. El camino fiable es descargar el XLSX y seleccionarlo localmente.
- El lector/escritor XLSX es ligero, no un motor Excel completo: no recalcula fórmulas ni garantiza preservar macros, cifrado, Power Query o todas las funciones avanzadas.
- El almacén local depende del navegador y del dispositivo. Los respaldos TLAB son la vía de transporte y copia independiente.
