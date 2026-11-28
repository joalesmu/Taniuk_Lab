# Flujos de trabajo · Taniuk Lab 0.3.1

## Una persona, varios encargos

1. Importa o crea el primer proyecto. Se crea una sesión independiente.
2. Mientras escribe, Taniuk Lab guarda automáticamente después de una breve pausa. El botón «Guardar ahora» fuerza el guardado pendiente.
3. Abre «Mis proyectos» y entra a otra sesión o inicia otro trabajo desde su módulo.
4. El proyecto anterior permanece en el dispositivo con sus datos y archivos asociados.
5. Al regresar, elige «Abrir». No necesita exportar ni cerrar el otro encargo.
6. Usa «Respaldo» para descargar un paquete TLAB transferible. El respaldo incluye datos y recursos vinculados a la sesión.

## Colaboración de Taniuk

1. Recibe un archivo XLSX, un enlace a un archivo de Drive o un enlace a una hoja de Google Sheets. Las hojas nativas se intentan exportar a XLSX desde su URL pública.
2. Taniuk Lab inspecciona las hojas, encabezados y códigos ISO. Si la lectura del enlace no es posible por CORS/permisos, descarga el archivo y lo importa localmente. Si la detección de estructura es ambigua, la persona elige hoja y fila de encabezados.
3. La interfaz muestra los campos que pueden trabajarse. `ID_PALABRA` y otros IDs permanecen ocultos. Un ID existente no cambia; una palabra nueva se exporta con ID vacío.
4. Se guardan las modificaciones localmente. La persona puede abandonar el trabajo y abrir otra sesión.
5. Exporta el XLSX reconstruido o comparte el archivo. El XLSX se sube a Drive por el procedimiento que utilice el equipo.
6. El administrador introduce en el Apps Script el enlace del archivo en Drive con los permisos necesarios; Taniuk realiza la asignación de IDs y el upsert.

## Reutilizar traducciones

1. Abre un proyecto de listas/textos.
2. En «Reutilizar traducciones de otro proyecto», elige proyecto, lengua de destino en el origen y lengua a completar en el proyecto actual.
3. La vista previa usa coincidencias exactas del texto de origen (con comparación NFC). Excluye coincidencias ambiguas.
4. Importa los valores que faltan. No cambia el proyecto fuente ni sobrescribe traducciones existentes.

## Respaldo portable

- Cada tarjeta de «Mis proyectos» permite descargar un `.tlab.zip`.
- La opción «Importar respaldo TLAB» crea una nueva sesión; no reemplaza un proyecto existente.
- El respaldo incluye `manifest.json`, `workspace.json`, los datos estructurados, historial y archivos binarios vinculados.
- Los formatos nativos (XLSX, CSV, JSON, ZIP, WAV/TXT) siguen siendo las salidas destinadas a Taniuk, Vírgula o a otros programas.
