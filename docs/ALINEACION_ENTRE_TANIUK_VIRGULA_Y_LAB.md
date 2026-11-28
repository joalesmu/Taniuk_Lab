# Alineación funcional entre Taniuk, Vírgula y Taniuk Lab

## Alcance de la revisión

Se contrastaron el código de Apps Script del catálogo Taniuk, el HTML de Vírgula y la base de Taniuk Lab 0.3.6. Esta revisión distingue las funciones de cada herramienta; no propone convertirlas en una sola aplicación.

## 1. Idiomas: dos conceptos que no deben confundirse

### Catálogo Taniuk: lenguas del contenido

El Apps Script del catálogo trabaja con la hoja `IDIOMAS` (`CONFIG.SHEETS.IDIOMAS`). Su panel `uiLenguas()` administra información lingüística del catálogo, entre ella nombre propio, nombre en otra lengua, códigos ISO, Glottocode, variante, región, alfabeto, fuente del alfabeto, atajos de escritura, notas y estado.

Esos registros identifican las lenguas en las que se organiza el vocabulario y sus traducciones. Deben seguir siendo datos del catálogo, administrados en Google Sheets y utilizados por las funciones de Taniuk/AppSheet. No son el idioma de los menús de la aplicación.

### Vírgula: localización de la interfaz

El código revisado de Vírgula utiliza `TEXTOS_FUENTE` como inventario de cadenas de interfaz. Su construcción reúne los textos marcados para traducción y genera una plantilla CSV con las columnas:

- `texto_original`
- `traduccion`
- `donde_aparece`
- `notas`

La plantilla incluye metadatos `@codigo`, `@nombre`, `@nombre_es`, `@variante`, `@formato_fechas`, `@traductores`, `@avala`, `@licencia`, `@contacto` y `@version`. Permite iniciar un idioma o partir de uno instalado, importar CSV/JSON, probar la traducción en la aplicación, calcular el porcentaje, instalar paquetes y preparar una entrega para revisión.

Vírgula también administra la apariencia y accesibilidad desde Ajustes: cuatro escalas de letra (1, 1.15, 1.3 y 1.5), tres temas (oscuro, claro y alto contraste) y reducción de movimiento. Estas preferencias se aplican al momento y se conservan en el dispositivo.

### Taniuk Lab: puente local entre herramientas

Taniuk Lab conserva sesiones y respaldos en IndexedDB y permite intercambiar archivos con las aplicaciones del ecosistema. Su localización es distinta del idioma del catálogo Taniuk. La versión 0.3.7 incorpora la misma estructura CSV de contribución de Vírgula y un paquete JSON propio (`taniuk-lab-ui-language-1`), para evitar que un paquete de interfaz de Vírgula se instale por error en Taniuk Lab.

## 2. Alineaciones incorporadas en 0.3.7

- Los ajustes de accesibilidad se agrupan en una vista `Ajustes`.
- Las escalas, temas y reducción de movimiento se aplican sin recargar la página y se guardan en el dispositivo.
- Los botones Deshacer/Rehacer tienen texto visible, además de sus atajos de teclado.
- La plantilla de idioma comparte las cuatro columnas CSV de Vírgula y utiliza sus metadatos comunitarios.
- Se puede crear una plantilla vacía o partir de un idioma instalado, conservando sus traducciones como base.
- La propuesta se puede probar antes de instalarla; el avance y las variables se revisan por separado.
- Los paquetes locales se pueden instalar/desinstalar, importar desde JSON y preparar para entrega. La entrega descarga el JSON y abre un borrador de correo; quien envía debe adjuntar el archivo.
- `idiomas/lista.json` prepara el punto de distribución de paquetes publicados cuando se incorporen traducciones revisadas.

## 3. Diferencias que deben mantenerse

| Área | Taniuk | Vírgula | Taniuk Lab |
|---|---|---|---|
| Datos principales | Catálogo lingüístico central en Sheets/AppSheet | Grabaciones, fichas y fragmentos locales | Proyectos y sesiones locales |
| Lenguas de contenido | Hoja `IDIOMAS` | Metadatos del idioma y grabaciones | Lenguas de origen y destino por proyecto |
| Traducción de interfaz | No debe confundirse con la hoja de lenguas del catálogo | Localización mediante inventario y paquetes | Localización de la interfaz mediante CSV/JSON |
| Persistencia | Google Sheets y servicios del catálogo | Almacenamiento local del dispositivo | IndexedDB y archivos de respaldo TLAB |
| Colaboración | Plantillas que regresan al flujo de administración | Propuestas de idioma revisables y publicables | Preparación local de plantillas y archivos interoperables |

## 4. Pendientes para una alineación más profunda

1. **Inventario explícito de textos en Taniuk Lab.** Vírgula mantiene un inventario `TEXTOS_FUENTE` generado durante la construcción. Taniuk Lab 0.3.7 todavía reúne parte de sus cadenas a partir del DOM y completa las frases dinámicas con un inventario auxiliar. Esto facilita arrancar sin reescribir todos los módulos, pero requiere una revisión periódica y no ofrece la misma trazabilidad de origen. La siguiente mejora debería convertirlo gradualmente en un inventario explícito, generado en construcción, evitando capturar contenidos escritos por usuarios.
2. **Publicación comunitaria.** `idiomas/lista.json` está creado, pero empieza vacío. Para mostrar idiomas a toda la comunidad habrá que publicar los paquetes revisados junto con el índice en el repositorio o alojamiento de Taniuk Lab.
3. **Contribución y aval.** Los metadatos `traductores` y `avala` permiten registrar autoría y revisión, pero la instalación local no equivale a publicación ni a aval comunitario.
4. **Preferencias comunes.** Los temas, escala de texto y reducción de movimiento ya se agrupan en Ajustes de Taniuk Lab. Conviene mantener los mismos nombres, opciones y comportamiento en las tres aplicaciones, adaptando sus paletas y controles propios.
5. **Ciclo de datos entre herramientas.** La interoperabilidad debe conservar IDs de Taniuk y estructuras de Vírgula; la coincidencia textual no debe sustituir identificadores ni decidir equivalencias lingüísticas.

## Principio rector

Compartir patrones de interacción, accesibilidad, localización y exportación no significa compartir una sola base de datos. Taniuk conserva la estructura maestra del catálogo; Vírgula conserva el flujo de grabación y documentación local; Taniuk Lab facilita el trabajo intermedio y el intercambio. La comunidad debe poder proponer traducciones sin que una propuesta se confunda con una versión publicada o validada.
