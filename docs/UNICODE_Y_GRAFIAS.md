# Unicode, grafías y signos con significado lingüístico

Taniuk Lab no interpreta un signo por su apariencia como si necesariamente fuera sintaxis. El signo `+` y cualquier otra grafía pertenecen al contenido cuando aparecen en un campo lingüístico.

## Reglas de conservación

- Los campos lingüísticos se guardan con su cadena original, incluidos mayúsculas, espacios intencionales, apóstrofos, diacríticos y saltos de línea.
- No se translitera ni se sustituye una grafía por otra.
- No se aplica normalización NFKC, porque puede colapsar distinciones de compatibilidad que un sistema de escritura necesite conservar.
- NFC se utiliza solo para comparaciones puntuales de equivalencia canónica, no para reemplazar el valor almacenado.
- No se aplica `trim()` al dato antes de guardarlo. `trim()` solo puede usarse para decidir si un campo está vacío.

## Signo `+`

En el XLSX reconstruido, las celdas editadas se escriben como OOXML `inlineStr`. El contenido `+ki` se guarda como texto, no como fórmula. JSON almacena `+ki` dentro de una cadena y no le asigna semántica matemática.

CSV no contiene información de tipos de celda. Aunque Taniuk Lab lo exporta con UTF-8 BOM y deja `+ki` literal, algunos programas de hojas de cálculo pueden interpretar valores iniciales `+`, `-`, `=` o `@` como fórmulas al abrir un CSV directamente. Al trabajar con CSV en Excel o Google Sheets, se debe utilizar la función de importar y establecer las columnas lingüísticas como texto. No se antepone un apóstrofo para «proteger» el valor, pues alteraría el dato.

## Cuidado en las plantillas de Google Sheets

El Apps Script que genera `DATOS_A_IMPORTAR` puede proteger las celdas de captura antes de compartir la plantilla. Inmediatamente después de crear la fila de encabezados, conviene aplicar formato de texto sin formato al cuerpo de la hoja:

```javascript
// Después de escribir los encabezados de DATOS_A_IMPORTAR:
const filasDeCaptura = h.getMaxRows() - 1;
if (filasDeCaptura > 0) {
  h.getRange(2, 1, filasDeCaptura, headers.length).setNumberFormat('@');
}
```

Esto reduce el riesgo de que Google Sheets interprete `+ki` como una expresión al escribirlo en una celda. Es una protección complementaria en el origen; no sustituye la comprobación del XLSX que se recibe.

## Muestras de prueba

La fixture `fixtures/grafias-unicode-prueba.xlsx` contiene cadenas para comprobar letras con diacríticos, escrituras no latinas, apóstrofos y valores que empiezan con `+` o `-`. El archivo es sintético y no representa vocabulario comunitario.
