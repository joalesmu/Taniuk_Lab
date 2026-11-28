# Cambios

## 0.3.8 · Corrección del bloqueo del visor de traducción
- Se corrige el tratamiento de nodos de texto que solo contienen espacios o saltos de línea. Ya no se concatenan como prefijo y sufijo solapados, evitando que su contenido crezca de forma repetitiva.
- El observador de cambios de idioma deja de recorrer todo el documento después de cada mutación. Procesa únicamente nodos y subárboles añadidos o modificados.
- Las mutaciones que genera la propia traducción se aplican con el observador desconectado y se vuelve a conectar al terminar, evitando ciclos de traducción-observación.
- Se agrupan las raíces pendientes de traducción por cuadro de animación y se omiten nodos contenidos en otros subárboles pendientes.

## 0.3.7 · Ajustes y alineación con Vírgula
- Los botones Deshacer/Rehacer tienen texto visible y contraste suficiente sobre la barra superior.
- Se incorpora «Ajustes» con temas claro, oscuro y alto contraste, cuatro escalas tipográficas y reducción de movimiento.
- La traducción de la interfaz usa una plantilla CSV con el mismo esquema comunitario de Vírgula, metadatos, prueba temporal, avance, validación de variables e instalación local.
- Se documenta que el idioma de la interfaz es independiente de las lenguas de contenido del catálogo Taniuk.
