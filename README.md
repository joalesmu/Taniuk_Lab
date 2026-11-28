# Taniuk Lab 0.3.8 · herramientas lingüísticas interoperables

Taniuk Lab es un taller de herramientas independientes para crear, traducir, procesar, relacionar, revisar, transformar y compartir materiales lingüísticos. Puede trabajar con el catálogo Taniuk y Vírgula, pero no exige utilizar ninguna de esas aplicaciones.

La prioridad de esta versión es que **cada trabajo se conserve como un proyecto independiente**, pueda transformarse sin perder su estructura ni sus grafías y pueda exportarse tanto al formato nativo de la herramienta de destino como a un respaldo portable.

## Abrir y publicar

### En tu computadora

1. Descomprime el ZIP.
2. Abre la carpeta `Taniuk_Lab_0.3.8` en Visual Studio Code.
3. Inicia un servidor local:

```bash
python -m http.server 8000
```

4. Abre `http://localhost:8000` en Chrome o Edge.

También puede utilizarse Live Server. Evita abrir `index.html` directamente como `file://`; la PWA, IndexedDB y algunas funciones del navegador requieren `localhost` o HTTPS.

### En GitHub Pages

Sube el contenido de la carpeta a la raíz del repositorio. En GitHub abre **Settings → Pages**, selecciona la rama `main` y `/ (root)`. La aplicación no necesita backend propio.

## Mis proyectos y sesiones

Taniuk Lab mantiene un espacio de trabajo independiente para cada importación o encargo. Los tipos actuales son colaboración Taniuk, traducción de Vírgula, revisión de grabaciones, listas/textos, procesamiento de audio y conceptos multimedia.

- **Autoguardado:** los cambios se guardan localmente después de una breve pausa.
- **Guardar ahora:** fuerza el guardado de la sesión activa.
- **Varias sesiones:** abrir otro proyecto no reemplaza el anterior. La sesión anterior se guarda antes de cambiar.
- **Deshacer/rehacer:** botones y atajos de teclado. Dentro de un campo de texto se conserva primero el deshacer nativo del navegador; el historial de Taniuk Lab actúa sobre operaciones del proyecto.
- **Buscar y filtrar:** permite localizar trabajos por nombre o tipo.
- **Respaldo:** cada sesión puede exportarse como `.tlab.zip` e importarse en otro dispositivo como una sesión nueva, sin sobrescribir otra.
- **Versiones:** cada proyecto puede conservar respaldos con fecha y hora; se consultan desde la flecha junto al nombre en «Mis proyectos».
- **Renombrado y exportación:** el proyecto puede renombrarse desde la barra superior o desde «Mis proyectos». Antes de descargar o compartir, se puede elegir el nombre del archivo.

El respaldo portable contiene `manifest.json`, `workspace.json`, datos estructurados, historial de cambios y archivos binarios vinculados. Los formatos nativos siguen disponibles para entregar materiales a Taniuk, Vírgula u otras aplicaciones.

**Importante:** los proyectos se guardan en el navegador y dispositivo donde se trabaja. IndexedDB no es nube ni sincronización. Exporta respaldos TLAB a un almacenamiento externo para trasladar el trabajo o protegerlo frente a la pérdida de datos del navegador.

## Módulos

### 1. Colaboración con el catálogo Taniuk

- Importa un XLSX recibido localmente o intenta leer un enlace público de Drive o Google Sheets. Para una hoja nativa de Google Sheets solicita la exportación XLSX desde su enlace. Si Google impide la lectura directa desde el navegador, descarga el XLSX y selecciónalo localmente.
- Inspecciona las hojas y los encabezados de cada archivo. Da prioridad a `DATOS_A_IMPORTAR`, pero no depende de nombres de archivo ni de una lista fija de plantillas.
- Reconoce códigos de lengua variables mediante los encabezados: `TRADUCCION_WIX`, `AUDIO_NA`, `NOTA_SPA`, `DESCRIPCION_OD`, `TRAD_CAT_WIX`, etc.
- Presenta campos editables; `ID_PALABRA` y otros identificadores permanecen ocultos. Los IDs existentes se conservan. Las palabras nuevas se exportan con ID vacío para que el catálogo lo asigne al importar.
- Si `CATEGORIA` contiene un UUID existente, se conserva y se mantiene fuera de la captura. Cuando la plantilla incluye `CATEGORIA_NOMBRE`, Taniuk Lab muestra el nombre de la categoría como referencia no editable. Esa columna auxiliar la genera el Apps Script del catálogo; no se intenta deducir un nombre desde el UUID. Taniuk Lab tampoco decide duplicados o variantes.
- Permite filtrar por búsqueda y estado interno Pendiente/Revisada, seleccionar varias filas y cambiar su estado en lote. Las marcas se guardan en la sesión local y no se escriben en el XLSX.
- Permite ocultar campos y ordenar las columnas visibles; estos ajustes no alteran el orden ni los encabezados originales del libro.
- Reconstruye el XLSX sobre el libro original para conservar las demás hojas, encabezados, metadatos y celdas no editadas.

El flujo de Taniuk sigue siendo el mismo al final: el administrador coloca el XLSX en Drive con los permisos necesarios e introduce su enlace en la interfaz de importación de Sheets. La asignación de IDs, detección de palabras existentes y upsert de traducciones siguen correspondiendo al Apps Script del catálogo.

### 2. Traducción de Vírgula

- Importa el CSV de traducción de la versión de Vírgula correspondiente.
- Conserva las claves de `texto_original`, traduce y completa los metadatos de la lengua.
- Valida variables entre llaves, incluidos nombres Unicode.
- Exporta CSV y JSON `virgula-idioma-1`.

### 3. Revisión de grabaciones de Vírgula

- Importa el ZIP con `fichas.json`, `clips.csv` y los recursos asociados.
- Lee las referencias de `listaTrabajo`, `listaElementoId` y `listaIndice`.
- Permite escuchar el audio, corregir etiquetas y reasignar los elementos esperados.
- Exporta una copia del ZIP con los metadatos corregidos; los audios originales no se procesan.

La coincidencia de una etiqueta con la lista no demuestra que el audio sea correcto. La revisión humana y la escucha siguen siendo necesarias.

### 4. Listas y textos independientes

- Crea vocabularios, listas, expresiones, diálogos, prosa o verso.
- Trabaja con una lengua de origen y varias lenguas de traducción.
- Conserva orden, saltos de línea y texto original.
- Reutiliza traducciones de otro proyecto mediante coincidencias exactas, vista previa y selección. Las coincidencias ambiguas se excluyen; no se sobrescriben traducciones existentes.
- Exporta una lengua como CSV o un paquete TLAB con JSON, CSV y TXT.

La reutilización es deliberadamente conservadora. No supone que dos formas parecidas sean equivalentes ni realiza traducciones automáticas.

### 5. Procesamiento de audio

- Importa el audio original y conserva una referencia local a él.
- Escucha el original y genera una copia procesada con pasa-altas, pasa-bajas, ganancia y atenuación simple de fragmentos de bajo nivel.
- Guarda parámetros y transcripción manual; permite dictado del micrófono cuando el navegador ofrece `SpeechRecognition`.
- Exporta WAV procesado y TXT de transcripción.

No hay transcripción automática de archivos WAV/MP3 importados. El dictado del navegador puede procesar la voz fuera del dispositivo. Los filtros son básicos; no sustituyen restauración espectral.

### 6. Conceptos y recursos multimedia

- Crea un concepto con una o varias expresiones en diferentes lenguas.
- Relaciona descripciones, notas, audios propios de cada expresión, imágenes compartidas, documentos, videos y enlaces.
- Importa/exporta paquetes TLAB sin desligar los recursos de sus expresiones o conceptos.

## Unicode y grafías

Los campos lingüísticos se guardan como cadenas literales. No se transliteran ni se sustituyen caracteres. No se aplica normalización NFKC. NFC se utiliza solo para algunas comparaciones, no para reemplazar el contenido original.

El signo `+` es una grafía válida. El XLSX reconstruido escribe los cambios como texto OOXML (`inlineStr`), por lo que `+ki` no se interpreta como fórmula dentro del libro. JSON también conserva el signo literal.

CSV no tiene tipos de celda. Aunque Taniuk Lab exporta UTF-8 con BOM y no modifica `+ki`, Excel o Sheets pueden interpretar valores que empiezan por `+`, `-`, `=` o `@` como fórmulas si se abre el CSV directamente. Para editar un CSV en una hoja de cálculo, usa la función **Importar** y define las columnas lingüísticas como texto. No añadas apóstrofos al dato lingüístico.

Consulta [docs/UNICODE_Y_GRAFIAS.md](docs/UNICODE_Y_GRAFIAS.md) para la recomendación complementaria del Apps Script que genera las plantillas en Google Sheets.

## Compartir, Drive e interoperabilidad

Las acciones de compartir usan Web Share API cuando el navegador permite compartir archivos. Si no, descargan el archivo para que pueda enviarse por el medio que se prefiera.

No hay escritura directa a Drive, Google Sheets o AppSheet, ni creación automática de permisos públicos. Taniuk Lab intenta leer archivos públicos de Drive y exportar hojas públicas de Google Sheets a XLSX desde el navegador. CORS, permisos o páginas intermedias pueden bloquearlo; la descarga local del XLSX es la alternativa fiable.

Los formatos nativos (XLSX, CSV, JSON, ZIP, WAV y TXT) no se sustituyen por TLAB. TLAB es un respaldo portable adicional para transportar la sesión completa y sus recursos asociados.

Consulta también [Interoperabilidad y formatos abiertos](docs/INTEROPERABILIDAD.md) y [el análisis ETL/ELT](docs/ETL_ELT.md).

## Arquitectura

- `index.html`: interfaz y navegación.
- `src/app.js`: adaptadores de formato, sesiones, proyectos e interacción.
- `src/storage.js`: IndexedDB; almacenes separados para sesiones y recursos binarios.
- `src/xlsx-lite.js`: lector y escritor OOXML ligero.
- `vendor/jszip.min.js`: lectura y creación de paquetes ZIP.
- `src/styles.css`: estilos.
- `docs/`: arquitectura, alcance, flujos, interoperabilidad, ETL/ELT, limitaciones y política Unicode.
- `schemas/`: esquema JSON versionado del paquete portable de sesiones TLAB.
- `pruebas/`: instrucciones y fixtures sintéticas.

## Límites de XLSX y validación

El motor XLSX es ligero, no un reemplazo completo de Excel. No recalcula fórmulas ni garantiza preservar macros, cifrado, Power Query o todas las características avanzadas. Revisa los XLSX exportados en Excel o LibreOffice y pruébalos con el importador real de Taniuk antes de incorporarlos al catálogo.

Esta versión es un prototipo avanzado de trabajo. Las verificaciones estáticas y de integridad de archivos no sustituyen pruebas de navegador ni un ciclo de importación real con Taniuk y Vírgula. Consulta `docs/ESTADO_Y_LIMITACIONES.md` y `pruebas/LEEME.md`.


### Respaldo por versiones (0.3.8)

Las sesiones se guardan localmente en IndexedDB. «Guardar» actualiza la sesión principal; «Crear respaldo» conserva una instantánea independiente. En «Mis proyectos», el nombre abre la sesión principal y la flecha muestra las versiones con su fecha y hora. Abrir una versión restaura su contenido en la sesión principal sin borrar la copia respaldada. Los recursos binarios compartidos solo se eliminan cuando ninguna sesión o versión los utiliza.


### 7. Idioma de la aplicación y accesibilidad

En **Ajustes** se puede cambiar el tamaño de letra (normal, grande, muy grande y máximo), el tema (claro, oscuro o alto contraste) y reducir el movimiento. Las preferencias se guardan en el navegador.

La traducción de la interfaz utiliza una plantilla CSV con las mismas columnas de Vírgula (`texto_original`, `traduccion`, `donde_aparece`, `notas`) y metadatos comunitarios (`@codigo`, `@nombre`, `@nombre_es`, `@variante`, `@formato_fechas`, `@traductores`, `@avala`, `@licencia`, `@contacto`, `@version`). Se puede partir de un idioma ya instalado, probar la traducción temporalmente, revisar variables y porcentaje de avance, instalarla en este dispositivo o preparar un paquete JSON para compartir.

El índice `idiomas/lista.json` permite publicar idiomas disponibles junto a sus paquetes JSON. Mientras no haya paquetes publicados, los idiomas se pueden instalar desde archivos recibidos localmente.

**Distinción de datos:** esta función traduce la interfaz de Taniuk Lab. No sustituye la hoja `IDIOMAS` del catálogo Taniuk, que sigue administrando las lenguas de contenido, sus códigos y metadatos en Google Sheets. El inventario de interfaz evita los campos de edición, las celdas de datos y las áreas de contenido de proyectos conocidas; como todavía se apoya parcialmente en el DOM, conviene revisar la plantilla antes de distribuirla. La migración a un inventario explícito como `TEXTOS_FUENTE` de Vírgula queda como siguiente mejora.


### Corrección de rendimiento 0.3.8

Se corrige un ciclo de mutación del traductor DOM que podía hacer crecer nodos de texto compuestos solo por espacios y saturar el navegador. El observador ahora procesa únicamente los subárboles añadidos o modificados, en lugar de volver a recorrer la página entera por cada cambio. Para validar la corrección, abre esta versión en el mismo origen local que tus proyectos anteriores y prueba la navegación por varias herramientas.
