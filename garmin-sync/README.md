# Kettlebell Club Sync 1.2

## Actualización desde 1.1
La nueva interfaz para Fenix 8 Solar muestra el tipo de sesión, fecha, minutos, estado de instalación, colores por categoría y el avance de las cinco descargas hábiles. START descarga una sesión disponible, abre una instalada mediante System.exitTo(workout.toIntent()) o descarga los días hábiles pendientes desde Semana completa. Garmin puede pedir elegir una actividad nativa. Los indicadores representan instalaciones, no sesiones realizadas.

- No se necesita cambiar ni volver a desplegar el Worker 1.1 si ya funciona /v2/week.json.
- Sustituir únicamente source/SyncApp.mc en el proyecto local existente. Conservar manifest.xml, recursos y la misma clave de desarrollo.
- Compilar para fenix8solar47mm, conservar una copia del PRG anterior fuera del reloj y sustituir GARMIN/APPS/KettlebellSync.prg.
- Pruebas físicas pendientes: diseño en pantalla MIP, navegación, lanzamiento nativo de HIIT y trote, descarga sin duplicados y nueva semana.
- El catálogo se consulta al abrir la aplicación; las nuevas rutinas no exigen recompilar, pero las descargas FIT son iniciadas por el usuario. No se eliminan entrenamientos.

## Antecedentes de la versión 1.1
La versión 1.0 fue compilada e instalada por Fernando y confirmó descarga individual y semanal y ejecución HIIT en Fenix 8 Solar 47 mm. La v1.1 está en código fuente; falta compilación, despliegue del Worker y prueba física.

## Actualizar sin afectar el sistema existente
- Solo en el Worker **kettlebell-sync** (nunca kettlebell-garmin), reemplazar worker.js por garmin-sync/worker.js y Deploy. Verificar /week.json (cinco sesiones, v1) y /v2/week.json (nueve opciones, fecha inicio/fin).
- En la carpeta connect-iq local previamente compilada, sustituir source/SyncApp.mc por el archivo de este repositorio, conservar la clave privada y el icono local. El manifiesto del repo ya incluye PersistedContent e icono; la URL HTTPS está incorporada.
- Compilar para fenix8solar47mm con monkeyc y la misma clave, guardar el PRG anterior fuera del reloj, reemplazar GARMIN/APPS/KettlebellSync.prg y desconectar.
- Abrir con Garmin Connect enlazado. Verificar fecha, selección del día, estado de instalaciones y ausencia de duplicados. Descargar una opción de casa y una de trote solo si se desean; comprobar perfil HIIT/Run. No eliminar entrenamientos automáticamente.

## Publicación semanal
El generador node scripts/generate-garmin-sync.cjs YYYY-MM-DD usa la misma semana publicada en weeks.json, comprueba duración, ejercicios activos, CRC y opciones. Los cinco FIT iniciales se conservaron byte por byte. El manifiesto schema 1 conserva files=5 para v1 y optional=4 para v1.1. Los nuevos nombres incluyen fecha para identificar entrenamientos. No hay credenciales ni datos personales.
La automatización dominical existente quedó configurada para publicar weeks.json y latest.json juntos. Debe confirmar GitHub Pages y Worker antes de afirmar disponibilidad. El usuario inicia la descarga en el reloj; no es push automático. La descarga de semana completa excluye las opciones de sábado y domingo. El combinado se mantiene disponible vía la web, no como una sola sesión inalámbrica. El control de duplicados usa los entrenamientos propiedad de la app y los IDs guardados; no detecta necesariamente copias USB o de otras apps. Nunca elimina entrenamientos existentes.
