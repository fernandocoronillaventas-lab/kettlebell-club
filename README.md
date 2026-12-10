# Kettlebell Club

## Arquitectura v4.8
- `exercise-library.js`: fuente única del catálogo, compartida por las tarjetas, rutinas, temporizador y visor anatómico.
- `deadlift-anatomy.html`: motor 3D y perfiles biomecánicos. Reutiliza el catálogo y su duración de ciclo.
- `weeks.json`: nuevas semanas publicadas. Las rutinas y registros previos conservan sus claves.
- `scripts/validate-library.cjs`: valida catálogo, perfiles conocidos, referencias de rutinas y sintaxis. Ejecutar con Node.js: `node scripts/validate-library.cjs`.

## Incorporación de ejercicios
1. Añadir una entrada con una clave inglesa estable, nombre español, equipamiento, indicación técnica, categoría, agarre, nivel, perfil p (tipo, número de pesas, músculos principales y secundarios), periodMs y estado draft.
2. Para un movimiento realmente nuevo, implementar su perfil en el motor, incorporar su tipo al validador y verificar que su recorrido, agarre y apoyos sean correctos. No reutilizar un perfil solo por semejanza nominal.
3. Revisar visualmente las fases inicial, intermedia y final, en tarjeta, detalle y móvil. La validación de código no certifica biomecánica.
4. Cambiar estado a active tras la revisión. Añadir a weeks.json solo claves activas. Mantener claves antiguas para historial.
5. Ejecutar el validador, actualizar las versiones de caché cuando cambien los archivos y publicar. El catálogo no impone un límite fijo de ejercicios.

Las 21 animaciones migradas conservan los perfiles actuales y tienen revisión visual pendiente. La rutina semanal de ChatGPT no publica por sí sola; requiere una integración autorizada. No almacenar credenciales en este repositorio público.

## Garmin FIT v5.0
Exportación por sesión o semana ZIP. HIIT o genérico. Los bloques temporizados conservan duración; repeticiones en notas, no conteo automático. USB a GARMIN/NewFiles, compatibilidad Fénix 8 pendiente de prueba. Sin datos personales ni credenciales. Training API requiere autorización; enlace en la aplicación. Prueba: node scripts/validate-fit.cjs.

## Inicio v5.1
Portada independiente, calendario contextual (fechas exactas para FIRST e IDs ISO de lunes), acceso a sesiones y Garmin privado. Consulta automática en pantalla visible cada diez minutos tras autenticarse, sin persistir token ni métricas de recuperación. Vinculación manual confirmada de actividades HIIT/fuerza de fecha coincidente y duración mínima de diez minutos; almacena solo minutos, calorías y FC media en registros locales. Las sugerencias de recuperación son orientativas, no equivalen a Garmin Training Readiness ni modifican la rutina. FIT y Cloudflare v5 sin cambios.

## Fin de semana opcional v5.2
Las cinco sesiones principales y la exportación FIT conservan su esquema y cumplimiento /5. Cada semana nueva puede incluir `weekend`, arreglo de dos objetos, sábado y domingo, con estructura exacta del ejemplo `KB_WEEKEND.DEFAULT` en `weekend.js`: `day`, `run:{kmMin,kmMax,minutes,cue}`, `home:{name,rounds,work,rest,items:[[clave activa,repeticiones]]}`, `combo`, `recovery`. Cada circuito añade 3 min iniciales y 3 finales; minutos = (work+rest)*rounds*items.length/60+6. Opciones ligeras, distancias orientativas y descanso válido; no se registran como obligación ni se incluyen en FIT. Semanas previas sin weekend muestran sugerencia predeterminada; FIRST incluye esa propuesta. El validador comprueba el esquema y referencias. No modifica Garmin ni timer.

## Calendario v5.3
Inicio y Rutina muestran siete días. Sábado y domingo tienen borde discontinuo y etiqueta Opc.; al pulsarlos se abre su propuesta y se desplaza a la tarjeta. Se mantiene cumplimiento /5 y la exportación FIT de lunes a viernes. Cuando hoy cae en un fin de semana publicado, el calendario de Inicio muestra esa semana, aunque la próxima sesión principal sea el lunes siguiente.

## v5.4 Sesiones opcionales
Sábado y domingo abren una vista completa con tarjetas 3D, cuatro opciones, y temporizador de circuito opcional (no afecta /5). FIT HIIT para casa, carrera temporizada (distancia orientativa), combinado en dos archivos separados. Garmin permite vincular manualmente una actividad a la fecha opcional; se guarda una actividad por día en índice 5 o 6, compatible con respaldo. Las cinco sesiones principales no cambian. Aceptación FIT de carrera pendiente de prueba física; no hay envío inalámbrico.

## Motion Lab piloto (separado de v5.4)
`motion-lab.html` usa la malla anatómica existente y `motion-pilot.js` para cinco movimientos (Deadlift, Goblet squat, Russian swing, Clean, Reverse lunge). Ajustes de ritmo, flexión, rack, apoyo trasero, luces, sombras y kettlebell. Incluye selector, fase y comparación con visor estable. Curvas orientativas, sin captura de movimiento ni piel humana. No reemplaza el visor de las rutinas. Revisión visual y biomecánica pendiente. Prueba: node scripts/validate-motion.cjs.

## Motion Lab 2.0 · humano beta
Modo opcional humano con GLB CC0 de CharacterCreator / MakeHuman, fijados al commit 852e48f316b90a0937234886630e4fb4cdfd1f78. Cuerpo, camiseta, short, calzado, ropa interior y cabello se descargan a demanda (~10 MB); el adaptador independiente prepara la ropa, remapea las articulaciones y reutiliza las curvas piloto. No se importa código GPL del proveedor. Modelo oculto hasta preparar vestimenta; retorno al modo anatómico ante fallo de carga. Validación estática y metadatos de los seis GLB, no render ni biomecánica certificada. Sin cambios al visor de producción ni Garmin.


## Modelo maestro 1.0 · laboratorio de rig
- Abrir `master-rig.html`. Reutiliza el personaje humano vestido de 53 huesos del piloto; 52 articulaciones editables y traslación de pelvis, IK de brazos/piernas, rotaciones FK, agarre de dedos, objetivos y dirección de flexión.
- `master-rig.js` contiene el controlador general; `master-poses.js` contiene 13 poses y 8 clips de ejemplo en borrador. Los movimientos nuevos son datos JSON (schema 1, duración y fases 0–1), no nuevos modelos.
- Guardar pose local, capturar fotogramas, importar/exportar clips. Avisos de objetivos fuera del alcance y separación de manos con pesa compartida. No son pruebas clínicas ni detección completa de colisiones.
- Comprobaciones ejecutadas: nombres de 52 articulaciones contra JSON del modelo de 53 huesos; 808 muestras de clips, cierre de ciclos, 101 muestras IK con longitud de segmentos conservada, sintaxis del módulo HTML. Falta render en navegador, revisión de ropa, muñecas y agarres, y aprobación de cada clip antes de migrarlo a producción.
- No se cambia el visor de rutinas, la biblioteca activa, las rutinas ni la sincronización Garmin. Los JSON exportados todavía no se importan automáticamente a la biblioteca activa. El archivo `human-pilot.js` conserva las licencias CC0 y el adaptador de ropa. No hay nuevos recursos externos aparte de los ya usados por el piloto.


## Modelo anatómico maestro 1.0 · laboratorio independiente
- Abrir `anatomy-master.html`. Utiliza exactamente la malla muscular Heatsy y la paleta del visor estable, no el personaje vestido de master-rig.html. Se conservan sus créditos CC BY-SA.
- `anatomy-master.js` separa controlador común (IK de piernas y brazos, pelvis, columna, FK local de los huesos disponibles, dedos y agarres) de clips JSON. Caminar, correr, salto, burpee, bisagra, sentadilla, rack, press, remo y swing son diez borradores; no son captura de movimiento.
- Cada clip schema 1 contiene name, seconds, main, assist y frames [{t,p}]. Los canales p definen pelvis, traslación, columna, objetivos de pies y manos, orientación del pie, contacto, carga y agarre. Los ciclos deben iniciar en 0, terminar en 1 y cerrar con idéntica pose. Importar/exportar desde el laboratorio; ajustes FK de inspección no se exportan. El mapa muscular de un clip importado conserva el patrón seleccionado.
- Diagnóstico aproximado de alcance IK y separación del agarre compartido; no resuelve todas las colisiones, torsiones o contactos de malla. No es un motor físico ni un certificado biomecánico. Revisar visualmente cada clip antes de aprobarlo y convertirlo en ejercicio activo. El movimiento humano natural requiere ajuste de curvas y, si procede, datos mocap.
- Comprobadas 2,010 muestras de datos de los diez clips, cierre de ciclos y sintaxis JS/HTML. Falta verificar carga WebGL y apariencia real en navegador, manos, pies y pesas. No se modificaron el visor estable, catálogo activo, rutinas, FIT o Garmin. Saltos y burpee son demostraciones: no se agregan al entrenamiento silencioso en casa.


## Modelo maestro 2.0 · captura humana real (beta)
- Abrir `mocap-lab.html`. Conserva la malla anatómica Heatsy y los colores musculares. No sustituye al visor estable ni al laboratorio 1.0.
- `mocap-retarget.js` adapta rotaciones globales de la captura al esqueleto anatómico, calibra direcciones de miembros con el primer fotograma, preserva longitudes del destino y escala el desplazamiento según piernas. Compensación vertical aproximada opcional, reproducción en sitio o traslado con cámara de seguimiento.
- Grabaciones CMU reales: `mocap/walk.bvh` (02_01, 344 frames), `mocap/run.bvh` (02_03, 174), `mocap/jump.bvh` (16_01, 323). Se comprobó que las 841 filas contienen exactamente 96 canales numéricos válidos por fotograma, y la sintaxis JS/HTML. Se omite la primera T-pose de calibración al reproducir. No son bucles recortados, puede haber un salto al reiniciar.
- Fuente: CMU Graphics Lab Motion Capture Database, financiación NSF EIA-0196217. Conversión BVH de Bruce Hahne (2010), distribuida en https://github.com/una-dinosauria/cmu-mocap. Uso permitido en investigación y proyectos comerciales según READMEFIRST.txt. Archivos copiados sin cambios; atribución del modelo CC BY-SA conservada.
- Importación BVH local compatible con nombres CMU/MotionBuilder; no admite todavía FBX/GLB arbitrarios. Los archivos no se suben. La postura de calibración debe ser adecuada. No hay captura verificada de burpee, flexiones o kettlebell todavía. Los dedos no fueron capturados por CMU.
- Revisión física/visual pendiente: WebGL, transferencia de rotaciones, orientación de extremidades, apoyos, colisiones. No existe aún bloqueo de pies completo ni física de equilibrio, agarre de pesas o certificación biomecánica. El visor no altera rutinas, catálogo activo, FIT ni Garmin.

## MoCap 2.1 · torso y brazos
- Corrección opcional sobre las mismas capturas: distribución de rotaciones de columna, adaptación escapuloclavicular inferida si existen huesos compatibles, alineación de brazos por direcciones registradas y orientación de muñeca para caminata/carrera mediante referencias de dedos. No se cambian los clips originales ni el motor de piernas.
- Desmarcar «Torso, hombros y brazos» para comparar con 2.0. Diagnóstico de huesos encontrados y error angular de segmentos. Sintaxis y conexiones verificadas; render y biomecánica pendientes. No se afirma captura independiente de escápulas/dedos ni corrección de colisiones.

## MoCap 2.2 · refinamiento del salto
- Solo en el salto CMU 16_01, con la corrección superior activada: orientación inferida de palmas hacia dentro, alineación de muñeca con límite angular objetivo de 12°, flexión suave de las cadenas de dedos identificables y ajuste lateral de brazos de hasta aproximadamente 4° para mayor separación. Se conserva el braceo anteroposterior medido y la trayectoria del torso de 2.1; no se inventa un gesto completo de salto con brazos elevados.
- Interruptor propio del salto para volver a 2.1. Diagnóstico de ángulo muñeca y número de cadenas de dedos. Los dedos y la cintura escapular son inferencias, no captura directa. Se verificaron sintaxis, conexiones, alcance del modo salto y fórmula del límite de muñeca; falta comprobar render, huesos encontrados, naturalidad y colisiones reales. Caminata, carrera, visor estable, biblioteca, rutinas y Garmin no cambiados.

## MoCap 2.3 · salto profundo y burpee beta
- Salto CMU 16_01 conserva captura y corrección de manos 2.2. Control de profundidad 0–100% (hasta 15 cm adicionales de pelvis y 7.5 cm hacia atrás, según flexión y altura de pies); a 0% se conserva 2.2. La cinemática inversa de dos segmentos conserva longitudes y busca mantener los tobillos de referencia. No aplica la corrección a caminar/correr. Es una modificación procedural de la captura, no una nueva grabación.
- Burpee completo de 5.4 s: descenso, apoyo de manos, extensión de piernas, plancha, flexión, retorno, carga, salto y aterrizaje. Usa la misma malla muscular y el mismo solucionador de dos segmentos, con objetivos de muñecas y pies, sin afirmar que sean contactos de superficie exactos. Animación procedural, no MoCap. Se mantiene fuera del catálogo activo y las rutinas silenciosas.
- Pruebas: sintaxis de los dos módulos y visor, conexión de controles, 900 casos geométricos del solucionador con conservación de longitudes, error numérico máximo inferior a 1e-8 m. Pendientes: reproducción WebGL con la malla real, colisiones, alineación y contactos visuales. No se modificaron biblioteca activa, rutinas, archivos FIT ni Garmin.

## Modelo maestro 2.4 · Prop System 1.0
- Registro común de objetos con geometría, anclajes locales, ejes de agarre, masa y centro de masa nominal. Pesa rusa, mancuerna, barra, balón medicinal y caja. Mismo esqueleto y solucionador IK de dos segmentos de 2.3.
- 11 prototipos: sostén unilateral, peso muerto doble, sentadilla goblet, swing ruso a dos manos, rack, press, remo doble, sostén de mancuerna, peso muerto con barra, sentadilla con balón y levantar caja. Las manos se orientan a los anclajes del objeto, se resuelven los brazos y se aproximan las flexiones de dedos. El visor muestra distancia mano–agarre y marcadores opcionales de agarre y centro de masa.
- Animaciones procedurales en revisión; no son capturas de personas levantando cargas. No hay motor físico de masas, inercia, equilibrio, presión ni detección completa de colisiones. Los valores son nominales y el error de agarre mide puntos, no contacto de superficie. Validar visualmente cada patrón antes de añadirlo al catálogo activo. Se conservan caminata, carrera, salto y burpee 2.3, rutinas, archivos FIT y Garmin.
- Pruebas realizadas: sintaxis JS/HTML, integridad de cinco definiciones de objetos y once movimientos, ejes unitarios de agarre, conexiones del visor y reutilización del IK previamente comprobado. Pendiente renderizado WebGL con la malla real y evaluación visual de muñeca, dedos, rack, colisiones, trayectoria y apoyos.

## Modelo maestro 2.5 · Prop System 1.1
- Motor separado `mocap-props-v25.js` y comparación con 2.4 original. Ocho perfiles compartidos de profundidad, bisagra, postura, extensión y apoyo, para los once prototipos existentes. Ajuste de profundidad 65–115% de los perfiles nuevos. En ejercicios unilaterales y dobles independientes, resolver muñeca antes de situar la pesa en el anclaje de palma; en objetos compartidos conservar los anclajes y medir desviación. Rack con codo orientado abajo, press con objetivo de muñeca cerca de extensión completa, pequeña acomodación de clavícula si existe, sin hiperextensión deliberada. Nuevo recorrido de peso muerto, remo y swing, sentadillas más profundas y aproximación de recogida de caja desde suelo.
- Diagnósticos por fotograma: ángulos geométricos de rodilla, codo, muñeca y distancia estimada al suelo; no equivalen a mediciones clínicas ni detección de colisiones. Las cargas, inercias y contactos de superficie no están simulados. En extremos de alcance los errores pueden permanecer. Pruebas de sintaxis, perfiles, 16 definiciones de agarre, conexiones y conservación del motor 2.4. Falta prueba visual con malla real. No se cambian rutinas, Garmin, clips MoCap ni burpee.

## Prop System 1.0 · integración experimental del visor estable y modelo maestro
- Abrir `prop-lab.html`. Copia aislada de `viewer-v68.html` que conserva su catálogo (25 registros, 24 activos), malla, paleta muscular, poses y curvas originales. Añade las cuatro opciones del maestro 2.3 (caminar, correr, salto y burpee) en el catálogo local de este laboratorio, no en la biblioteca activa de rutinas. Las capturas se ejecutan con el motor 2.3 y el burpee sigue siendo procedural.
- `prop-system.js` extrae geometría original de kettlebell, referencias anatómicas de manos, cierre de dedos sobre asa, cupping, soporte y orientación. Catálogo inicial de props: kettlebell y mancuerna con geometría, centro de masa aproximado y tipos de agarre. Variante de mancuerna solo en hold y row como prueba visual; sin sustituir objetos en movimientos incompatibles. No se simula dinámica de masas ni fuerzas.
- Interruptor opcional para usar el IK compartido 2.3 en hold, row y deadlift. Por defecto se utiliza la trayectoria y el IK estable. Los movimientos maestros usan su motor propio, sobre la misma malla. Diagnóstico de altura inferior del objeto; no es comprobación de colisiones ni exactitud de agarres.
- Pruebas: sintaxis de módulo/visor y equivalencia exacta del catálogo incorporado original. Pose especializada conservada: true. Pendiente: render WebGL, comparar la variante de mancuerna y el IK opcional contra el visor estable, verificar manos, objetos y apoyos antes de migrar. No se editó `viewer-v68.html`, `exercise-library.js`, rutinas, FIT ni Garmin.

## Prop System 1.1 · laboratorio de contacto
- `prop-contact.js` mide la distancia entre referencias anatómicas de agarre y la línea del asa/superficie esférica aproximada de la pesa; muestra marcadores azules y verdes opcionales. No mide contacto físico real de la piel.
- Corrección experimental opt-in, con desplazamiento objetivo de muñeca limitado a 2.5 cm: disponible en bisagra, RDL, hold, row, swing, sumo y goblet con agarre de cuernos cuando corresponde. Mantiene el objeto en su trayectoria original; rechaza el ajuste si no reduce la separación estimada o aumenta más de 2 mm el solapamiento proxy máximo. Rack, press y goblet con agarre de bola conservan sus poses originales y tienen solo diagnóstico.
- Comparación de 48 muestras por repetición, base vs ajuste donde sea compatible: separación media/máxima, fotogramas con solapamientos de esfera/cápsula aproximados y objeto bajo suelo. Los contactos intencionales se excluyen del indicador de solapamiento no intencional; no es colisión de malla, análisis de fuerza o validación deportiva.
- Verificaciones: sintaxis del módulo y visor, 1552 casos de proyección sobre segmentos, catálogo original idéntico, SHA del visor estable conservado. Pendiente probar navegador/WebGL y comparar los resultados reales en cada ejercicio. No se modificaron visor estable, rutinas o Garmin.

## Prop System 1.2 · patrones, apoyos y encuadre
- `prop-biomechanics.js` incorpora perfiles reutilizables de bisagra, sentadilla, tracción y zancada. El interruptor «Patrones y apoyos biomecánicos 1.2» compara con los perfiles 1.1. Ajusta ángulos objetivo, postura asimétrica, recorrido de remo y brazo libre del clean. Se conserva el motor maestro 2.3, las poses especializadas y las transiciones de rack existentes.
- Ajuste de alcance de piernas antes de resolver tobillos, corrección limitada de muñeca en push-up y aproximación al suelo del instrumento al final de bisagra/clean/press/sumo cuando corresponde. Los objetivos articulares no equivalen a contactos físicos de piel/mesh; no hay bloqueo exacto de todos los apoyos ni simulación de fuerzas. Conserva el diagnóstico de colisiones por proxies de 1.1 y su opción de agarre.
- Encuadre ortográfico automático con margen de seguridad basado en puntos anatómicos y cajas de objetos; desactivable. Limita zoom a 1 en modo automático para evitar recortes. No garantiza todos los vértices de la malla.
- Verificado: sintaxis, 1340 casos matemáticos de encuadre/offset/perfiles, visor estable SHA 76057018d65c41a9bdf9a790242bf91aa7015b7d. Pendiente: validar en WebGL con anatomía real, cuantificar cambios de contactos, comprobar naturalidad, continuidad y encuadre desde todos los ángulos. Sin cambios en rutinas o Garmin.

## Integración en la aplicación principal · anatomía 3D 1.2
- `index.html`, `anatomia.html` y `app-v68.html` usan `viewer-v72.html` para miniaturas y detalle. El visor conserva la API `kbRenderPreview` y la comunicación con la aplicación. Los perfiles 1.2 y el encuadre automático se activan por defecto; el agarre inteligente experimental permanece desactivado en vistas integradas.
- Respaldo: `viewer-v68.html` permanece intacto. El motor compartido vuelve a ese visor si hay error o tiempo de carga excedido; el detalle ofrece un botón para alternar entre versiones y vuelve al anterior ante errores de inicialización notificados. También puede abrirse la aplicación con `?legacy3d=1`.
- Caché v636. Verificadas sintaxis, coincidencia de las tres páginas, protocolo de vista previa/detalle, catálogo original y SHA intactos de visor estable, biblioteca y Connect IQ. Pendiente comprobar publicación de Pages y render WebGL en dispositivos reales. No se cambian semanas, rutinas, temporizador, registros ni Garmin. Los movimientos maestros experimentales permanecen fuera de las rutinas activas.


## Biblioteca por función muscular (V676)
Toda incorporación debe tener `libraryGroup` (uno de los grupos de la interfaz), `trainingPattern` y `trainingFocus` en español, además del perfil anatómico y las referencias técnicas. Clasificar por función principal, no por fecha de alta: piernas y glúteos, pecho, espalda, hombros, brazos, abdomen y core, potencia y cuerpo completo, agarre y estabilidad, movilidad. Conservar las claves, agrupar variantes por patrón, diferenciar carga y propósito; documentar músculos, técnica, utilidad (activación, fuerza, hipertrofia, acondicionamiento o estabilidad), tolerancia y límites. Las nuevas animaciones se mantienen draft hasta aprobación del usuario. No contar activación como series efectivas; no repetir por inercia la activación ni el core en días consecutivos. Preservar los ejercicios históricos ocultos y las rutinas previas.


## Densidad de entrenamiento (V678)
Preferencia del usuario tras entrenar el 10 de diciembre: EMOM de 60 s para una estación cuando la carga lo permite, con repeticiones que ocupen aproximadamente 30–40 s; no alternar estaciones de 2 min con pocas reps y descansos excesivos por defecto. En intervalos de 120–180 s, preferir secuencias de 2–3 ejercicios (máximo 4 solo si volumen y técnica lo permiten) usando mode:'complex', work:120/180, rest:0; completar toda la lista en un único intervalo y recuperar el tiempo restante. No confundir con mode:'emom', que asigna un intervalo por ejercicio. Estimar duración de reps y transiciones antes de programar, ajustar al rendimiento, RIR, carga, recuperación y técnica. Para fuerza pesada se permiten descansos mayores cuando estén justificados. No aumentar volumen si hay dolor o recuperación insuficiente. Preservar sesiones ya realizadas.
