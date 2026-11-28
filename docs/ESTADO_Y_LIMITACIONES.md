# Estado y validación · Taniuk Lab 0.3.8

## Implementado en el prototipo

- Corrección del ciclo del observador de traducción DOM: los nodos de espacios se conservan sin crecer y el observador procesa solo subárboles mutados.

- Ajustes de interfaz: temas claro, oscuro y alto contraste; cuatro escalas tipográficas; reducción de movimiento y preferencias locales.
- Botones de Deshacer/Rehacer con etiquetas visibles y atajos Ctrl+Z / Ctrl+Mayús+Z.
- Localización de la interfaz con plantilla CSV compatible en columnas con Vírgula, metadatos comunitarios, traducción parcial, prueba temporal, porcentaje, validación de variables e instalación local.
- Catálogo local de idiomas publicados preparado mediante `idiomas/lista.json`; todavía no contiene paquetes públicos.
- Se documenta la diferencia entre las lenguas del catálogo Taniuk en Google Sheets y la localización de la interfaz de Taniuk Lab.

- Catálogo Taniuk 0.3.6: el registro de eventos ya no intenta enlazar el botón opcional «Agregar registro» cuando la plantilla corresponde a colaboración con identificadores existentes. Se habilitan los eventos posteriores de filtros, selección, revisión y ordenamiento.
- Orden de campos por arrastre y flechas de movimiento como alternativa; el orden se aplica al instante y se guarda en la sesión.
- Guardado manual y respaldos versionados de sesiones en IndexedDB. «Mis proyectos» agrupa las versiones bajo el nombre original; abrir una versión restaura su contenido en la sesión principal y conserva el respaldo.

- Ayudas contextuales compactas: en listas y textos se agrupan en una nota general accesible mediante un signo `?` alineado a la derecha; los globos no ocupan espacio en el flujo del formulario.

- Importación de plantillas XLSX variables de Taniuk, reconocimiento de hoja/encabezados, campos descriptivos y configurables, protección de IDs, nombre de categoría contextual mediante `CATEGORIA_NOMBRE` cuando la plantilla lo incluye y reconstrucción sobre el libro original.
- Intento de lectura de enlace público de Drive con alternativa explícita de descarga e importación local.
- Importación, edición y exportación de CSV de traducción de Vírgula y JSON `virgula-idioma-1`, con validación de variables entre llaves.
- Importación y revisión de ZIP de Vírgula con `fichas.json`, `clips.csv`, listas, audio y reconstrucción de una copia corregida.
- Proyectos de listas/textos con varias lenguas, búsqueda y recuperación exacta de traducciones desde otro proyecto, sin sobrescritura automática.
- Procesamiento de audio básico, transcripción manual/dictado del navegador y exportación de WAV/TXT.
- Conceptos multilingües con expresiones y recursos multimedia.
- Gestor común de sesiones para los seis tipos de trabajo, guardado automático y manual, búsqueda, filtro por tipo, apertura y eliminación. En el módulo Taniuk, las filas también pueden marcarse Pendientes/Revisadas, filtrarse y actualizarse en lote; se cargan progresivamente.
- Historial básico de deshacer/rehacer por sesión. Se limita a las últimas 40 operaciones y conserva datos estructurados, no copias de los archivos de audio/XLSX/ZIP. Los estados de revisión son internos al proyecto y no se exportan a la plantilla; la selección y el orden de columnas modifican la vista, no el XLSX original.
- Respaldo portable `.tlab.zip` para cualquier sesión, con manifest, datos, historial y archivos fuente/binarios vinculados. Los formatos nativos siguen disponibles.
- Almacenamiento IndexedDB separado para sesiones y recursos binarios pesados.
- Tratamiento de valores lingüísticos como cadenas Unicode literales; soporte de grafías diacríticas y del signo `+` en XLSX, JSON y datos internos.

## Límites importantes

- **Nombre de categoría:** las plantillas antiguas solo contienen `CATEGORIA` con el ID interno y no permiten deducir el nombre. Para mostrarlo, el Apps Script debe generar `CATEGORIA_NOMBRE`; el archivo de integración actualizado se entrega por separado. Las plantillas nuevas generadas antes de ese cambio deben volver a crearse.

1. **Persistencia local:** los proyectos viven en IndexedDB del navegador y dispositivo. No se sincronizan entre equipos. El navegador puede aplicar cuotas o eliminar datos si no concede persistencia; los respaldos TLAB deben exportarse a un almacenamiento independiente.
2. **Cierre de pestaña:** el autoguardado se ejecuta después de una pausa breve. Si se cierra el navegador inmediatamente después de escribir, antes de que termine el guardado, puede perderse el último cambio. «Guardar ahora» y respaldos periódicos reducen ese riesgo.
3. **Historial:** deshacer/rehacer cubre las operaciones registradas por la interfaz (ediciones estructuradas y operaciones principales). No equivale a un historial ilimitado ni a control de versiones colaborativo. La selección de archivos adjuntos no tiene deshacer de archivo en esta versión. Dentro de un campo de texto se conserva primero el deshacer nativo del navegador.
4. **XLSX:** el motor es un lector/escritor OOXML ligero. No recalcula fórmulas ni garantiza todos los objetos avanzados de Excel. Revisar el XLSX reconstruido en Excel o LibreOffice y probarlo con el importador real antes de utilizarlo en el catálogo.
5. **Drive:** el navegador puede bloquear la lectura directa del enlace por CORS, autenticación o páginas intermedias. Descarga local del XLSX es la alternativa fiable. La aplicación no crea permisos públicos ni sube archivos a Drive.
6. **CSV:** se exporta UTF-8 con BOM y valores literales. Al abrirlo con una hoja de cálculo hay que usar la función de importar y definir columnas de texto, en especial si una grafía empieza por `+`, `-`, `=` o `@`.
7. **Unicode:** el contenido se conserva; las búsquedas pueden comparar con NFC y cambiar mayúsculas para encontrar resultados, pero no deben utilizar esos valores de búsqueda para sobrescribir la grafía almacenada. No se aplica transliteración ni NFKC.
8. **Vírgula:** los paquetes deben probarse en la versión que los generó. La coincidencia de una etiqueta con la lista no demuestra que la grabación sea correcta; es necesario escuchar el audio.
9. **Audio:** no se transcribe automáticamente un archivo WAV/MP3 importado. El dictado del navegador puede enviar la voz a un servicio externo de reconocimiento. Los filtros son básicos y no sustituyen restauración espectral.
10. **Validación:** las comprobaciones estáticas, estructurales y de archivos no sustituyen pruebas de interfaz en Chrome, Edge, Safari, Android y iOS ni una prueba completa con el importador real de Taniuk y Vírgula.

## Pruebas antes del uso real

- Abrir una plantilla real de palabras nuevas y otra de completar traducciones; comprobar IDs, nombre contextual de categoría (`CATEGORIA_NOMBRE`) y todas las columnas ISO.
- Probar ocultar/mostrar campos, cambiar el orden de vista, buscar, filtrar estados, seleccionar varias filas, cambiar estados en lote, cargar más registros y recuperar esos estados al abrir nuevamente la sesión.
- Editar un registro existente y agregar uno nuevo; exportar, abrir en Excel/LibreOffice y probar la importación de Taniuk.
- Probar valores `+ki`, `-ta`, `ɨ`, vocales con diacríticos, apóstrofos, saltos de línea y secuencias combinantes.
- Importar/exportar un CSV de Vírgula y validar variables Unicode entre llaves.
- Revisar un ZIP de Vírgula, exportarlo y abrirlo en la versión de Vírgula correspondiente.
- Mantener al menos tres sesiones de distintos módulos; alternarlas, cerrar y reabrir navegador; revisar autoguardado, guardado manual y undo/redo.
- Exportar e importar un respaldo TLAB de cada tipo de sesión en otro navegador/dispositivo.
- Verificar cuota local con archivos de audio y ZIP grandes; probar eliminación de sesiones y limpieza de sus recursos.
