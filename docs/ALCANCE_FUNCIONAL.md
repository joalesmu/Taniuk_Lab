# Alcance funcional · Taniuk Lab 0.3.1

## Propósito

Taniuk Lab es un taller de herramientas prácticas para el trabajo lingüístico comunitario. Prepara, traduce, procesa, relaciona, revisa y transforma materiales sin exigir que terminen en Taniuk o Vírgula. La interoperabilidad se logra mediante adaptadores de entrada/salida y paquetes de intercambio versionados, no mediante la duplicación de las aplicaciones de origen.

## Responsabilidades complementarias

- **Taniuk:** administra el catálogo, sus identificadores, categorías, registros y publicación.
- **Vírgula:** registra y organiza grabaciones, fichas, clips y adjuntos.
- **Taniuk Lab:** trabaja sobre materiales lingüísticos, prepara colaboraciones, facilita traducciones, revisa paquetes, procesa copias de audio, relaciona recursos y produce formatos reutilizables.

## Módulos y servicios comunes

1. **Gestor de sesiones:** varios proyectos independientes, guardado automático y explícito, búsqueda/filtro, recuperación, historial, deshacer/rehacer y respaldo portable.
2. **Colaboración Taniuk:** XLSX variables, columnas por código ISO, protección de IDs y reconstrucción compatible con la plantilla original.
3. **Traducción de Vírgula:** CSV y `virgula-idioma-1` JSON, conservación de claves y validación de variables.
4. **Revisión de grabaciones:** ZIP de Vírgula, comparación de clips, escucha y exportación de copia corregida.
5. **Listas y textos:** varias lenguas, conservación de segmentos, reutilización exacta y exportación por lengua.
6. **Audio:** filtrado básico, transcripción manual/dictado y exportación de copias.
7. **Conceptos y medios:** expresiones multilingües y recursos compartidos o ligados a cada expresión.
8. **Formatos portables:** respaldo TLAB de cualquier sesión con manifest, JSON y recursos asociados.

## Reglas

- No duplicar administración del catálogo ni grabación de Vírgula.
- No asumir formatos fijos para las plantillas Taniuk.
- No generar ni modificar IDs oficiales.
- No perder los vínculos entre concepto, lengua, expresión, audio, imagen o fuente.
- Conservar cadenas Unicode literalmente; no transliterar ni aplicar NFKC.
- Ofrecer formatos nativos y paquetes TLAB sin encerrar los datos en un único ecosistema.
- Mantener la persistencia local opcional y explícita; no crear cuentas ni subir recursos automáticamente.
- No presentar traducciones, asignaciones ni transcripciones automáticas como validadas por hablantes.
