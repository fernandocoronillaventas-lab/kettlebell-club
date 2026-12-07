# Kettlebell Club Sync — prototipo no compilado
Descarga entrenamientos FIT al almacenamiento nativo del reloj mediante Connect IQ. No usa credenciales Garmin ni envía métricas personales.
1. Instalar Connect IQ SDK y dispositivos Fenix 8 Solar (47/51 mm) desde SDK Manager; instalar extensión Monkey C en VS Code.
2. Desplegar garmin-sync/worker.js como Cloudflare Worker y comprobar /week.json y /day1.fit. Alternativamente publicar los FIT binarios generados en GitHub Pages y comprobar que el servidor y el reloj acepten el tipo MIME.
3. Configurar la URL HTTPS base en resources/settings/properties.xml (sin ruta day1.fit) antes de compilar. No introducir tokens.
4. Generar clave de desarrollador propia con Monkey C: Generate Developer Key. No subirla a GitHub.
5. Abrir esta carpeta en VS Code, Monkey C: Build for Device, seleccionar el modelo exacto y la clave; copiar el PRG a GARMIN/APPS mediante USB. Desconectar de forma segura.
6. Con Garmin Connect conectado, abrir Kettlebell Club Sync, seleccionar Lunes, START. Confirmar que el entrenamiento aparezca en HIIT > entrenamientos del reloj y coincida con los pasos y duración de la web antes de descargar otros.
7. No volver a importar una semana ya descargada sin comprobar duplicados. La descarga no elimina entrenamientos previos.
Limitaciones: código fuente experimental, sin compilación SDK ni prueba en reloj. Importación HIIT, controles y almacenamiento pendientes de verificar. No implica sincronización de datos de salud ni publicación en Garmin Connect. El feed latest.json es público, solo contiene rutinas. La actualización semanal exige ejecutar el generador y publicar su resultado junto con weeks.json; una semana guardada solo en localStorage no se sincroniza.
