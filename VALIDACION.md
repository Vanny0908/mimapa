# Validación de MiMapa

## Clases de grupo ampliadas: 8 de diciembre de 2026

El registro conjunto admite Urbanización, A.A.H.H., Parque, Calle, Pasaje y Otra zona. Parques se guardan como parques; calles y pasajes conservan su clase y agrupan las manzanas en búsqueda y mapa. Se permiten letras iguales en grupos distintos aunque coincidan sus puntos. Verificación: 51 pruebas unitarias, 24 de navegador y 11 de reglas privadas correctas.

## Zona y manzana juntas: 8 de diciembre de 2026

El formulario de manzana permite escribir la clase y el nombre de una zona nueva o existente y guardar ambos sin un formulario previo de urbanización. Se conserva la selección explícita de grupos existentes. Los nombres equivalentes reutilizan el grupo; cancelar o una validación fallida no crean la zona. El rectángulo queda en la manzana. Se verificaron 46 pruebas unitarias y 23 de navegador, incluyendo creación, reutilización, cancelación y conservación de geometría.

## Puntos pendientes: 8 de diciembre de 2026

Se añadió el tipo `pending`, un acceso rápido para tocar el mapa y guardar una dirección libre, marcador naranja, capa propia y filtro de registros. Completar actualiza el mismo identificador y guarda el texto original en la descripción; cancelar no cambia el pendiente. Las copias JSON, CSV y GeoJSON conservan el tipo y texto. Las reglas permiten este tipo dentro del mismo espacio privado.

Verificación: 45 pruebas unitarias y 21 pruebas de navegador correctas. Incluyen guardar un pendiente sin conexión con pantalla móvil simulada, recuperar tras recargar, completar con rectángulo sin duplicarlo, conservar la anotación original, filtrar los pendientes y conservar texto al cancelar un cambio de punto.


## Selección táctil y vista compacta: 8 de diciembre de 2026

Se retiraron la generación de áreas por medidas y el dibujo de nuevos polígonos vértice a vértice del formulario. La selección de un rectángulo usa dos clics/toques reales sobre el mapa, con cancelación y borrador conservado. Las capas existentes dejan pasar los toques durante la selección y no abren fichas ni desplazan el encuadre. No se utiliza ajuste de puntos ni en la selección ni al editar vértices.

Se agregó vista compacta por urbanizaciones/parques, despliegue explícito de sus miembros, etiquetas no permanentes y relleno de color desactivado por defecto. Los datos de color y geometría no se borran. Los parques pueden tener lados/sectores con numeración `none`, presentada como **Por identificar**. No se infiere paridad, y un sector desconocido no hereda automáticamente la política del área superior.

Las pruebas específicas cubren dos toques en un navegador con pantalla y entrada táctil simuladas de iPhone 13, selección cerca de un marcador sin ajuste, borrador al cancelar, agrupación de Parque 27 con dos áreas sin identificar y restauración de la vista desplegada. Esta simulación no equivale a una prueba física en un iPhone. Las secciones siguientes conservan el historial de funciones y pruebas anteriores; las referencias a generación por metros ya no describen la interfaz actual.


La opción de propuesta automática de contornos OSM fue retirada a petición del usuario. La interfaz actual conserva la selección manual del rectángulo con dos esquinas. Las menciones al detector en el historial inferior describen pruebas de versiones anteriores; ya no se distribuye su módulo ni se ejecutan sus pruebas específicas.

## Formulario simplificado: 8 de diciembre de 2026

Se reorganizó el registro por tipo, nombre de zona o selección de grupo y código de manzana. La ubicación predeterminada es Pariñas, Talara, Piura. Los campos avanzados se conservan, pero se muestran bajo un desplegable. Los nombres de manzanas se generan a partir de su código; las zonas no guardan una letra de manzana como si fuera su nombre.

La lógica dispone de **49 pruebas**, con 6 nuevas que cubren ubicación por defecto y conservación de valores explícitos, separación de nombre de zona/código, reconocimiento de zonas existentes, edición de una zona sin duplicarla, herencia del grupo y repetición de códigos dentro de un mismo grupo. Los recorridos de navegador son **17**, con 3 nuevos para registrar/reutilizar Alejandro Taboada y sus manzanas G/H, crear un A.A.H.H. desde una manzana conservando su perímetro y advertir un código duplicado manteniendo el formulario. Se mantienen las comprobaciones previas de polígonos, PWA, búsqueda y repartos.

La detección de nombres duplicados utiliza la copia disponible del usuario, sin consultas por cada pulsación ni escrituras adicionales. No constituye una restricción global de unicidad entre dos clientes offline. Esta modificación no introduce campos ni cambia reglas de Firestore: usa los valores y asociaciones existentes.


## Ampliación del 8 de diciembre: áreas y grupos

Se añadieron cuadrados por medidas, rectángulos de dos esquinas, propuesta opcional de contorno a partir de calles OSM, clasificación explícita de A.A.H.H., agrupación de registros ya existentes, búsqueda por grupos, resaltado de grupos con entregas y registro consecutivo de manzanas.

- **43 pruebas de modelo y almacenamiento:** las anteriores más geometría rectangular en metros, inclusión de centros en áreas, recorrido de familias, normalización A.A.H.H., agrupación sin fusionar homónimos, siguiente código de manzana, grupos del reparto y topología de calles.
- **14 recorridos de navegador:** los anteriores más registro de A.A.H.H. con cuadrado rápido, asociación de manzanas existentes, búsqueda agrupada y resaltado del reparto, rectángulo de dos esquinas conservando formulario, continuación del registro de manzanas con grupo conservado y propuesta de contorno con revisión antes de guardar.
- Las **9 pruebas de reglas** y **5 de integración Firebase** de la ampliación anterior siguen cubriendo el esquema: esta ampliación guarda los mismos campos y enum `settlement`; no añade permisos ni colecciones. No se modificaron las reglas de Firestore en este cambio.

Los contornos automáticos se prueban con redes controladas, incluidas calles abiertas y sin salida, parques, respuestas incompletas y límites de consulta. La prueba de navegador usa una respuesta controlada de Overpass y verifica que no se envíe el nombre privado ni se guarde nada sin confirmar. Se intentó una consulta real del centro de Talara desde el navegador de pruebas, pero el proveedor no respondió dentro del plazo de 25 segundos. Por tanto, **no se da por comprobada la disponibilidad real de Overpass desde este entorno ni se afirma detectar la manzana exacta de la imagen adjunta**. El rectángulo rápido y el dibujo manual funcionan independientemente de ese servicio.

La propuesta automática sigue ejes de calles y puede incluir parte de las vías. No es un catastro ni detecta bordes a partir de una captura. Se descartan redes que no cierran, caras exteriores, áreas excesivas y geometrías con demasiados vértices. El proveedor puede carecer de datos de zonas nuevas; en ese caso se muestra el error y el formulario se conserva.

La agrupación sugerida por perímetro utiliza el centro guardado de cada registro, no una comprobación de inclusión completa de su polígono. Se revisa y confirma antes de escribir. Los grupos con entregas se resaltan sin modificar el orden de visita calculado. Cada cambio de asociación es una escritura ordinaria versionada; si falla una operación de un lote, se informa cuántas se guardaron. No se promete atomicidad de un lote de hasta 100 registros.


## Actualización del 8 de diciembre de 2026: zonas y repartos

La ampliación conserva las funciones previas y añade zonas/urbanizaciones con nombres privados, sectores, relaciones entre lugares, numeración par/impar, varios paquetes por parada y planificación para moto/auto.

- **31 pruebas de modelo y almacenamiento:** incluyen clasificación sin ciclos, búsqueda por antecesores, paridad, copias de jerarquías en JSON/GeoJSON/CSV, agrupación de paquetes, estados, estimación local y validación de respuestas de rutas.
- **9 pruebas de reglas reales:** se verifican las nuevas categorías y la colección privada de repartos, lectura mediante listener, bloqueo de otras cuentas, versiones, esquema y límites.
- **5 pruebas de integración en Firebase Emulator:** incluyen dos clientes autenticados que sincronizan un paquete y su entrega mediante `deliveryRuns/active`.
- **10 recorridos de navegador:** se mantienen los 7 anteriores y se añaden creación de zonas no oficiales con sectores/lotes, consulta de contenido de zona, varios paquetes por parada, persistencia y entrega offline, copia/reimportación del reparto, validación de pares/impares y cálculo de calles con respuestas controladas.

El cálculo por calles se comprueba con respuestas de proveedor controladas, **no con una clave real ni durante un reparto en Talara**. La implementación usa los endpoints vigentes de HeiGIT y necesita una clave configurada por el usuario para utilizar el servicio real. No se afirma que las calles nuevas estén ya incorporadas a su cartografía ni se garantiza un mínimo global o tráfico en tiempo real.

Las reglas de paquetes limitan el documento y las listas; la validación detallada de cada elemento anidado se realiza en la aplicación. El control de acceso por UID y las versiones se aplican en el servidor. Las reglas de la versión anterior deben actualizarse antes de habilitar sincronización de zonas y repartos.

El reparto tiene copia JSON independiente de las copias geográficas. La clave de rutas permanece en el navegador, se puede eliminar y no se sincroniza ni se incluye en exportaciones. Los códigos/nombres privados no se envían al proveedor: únicamente coordenadas e identificadores numéricos de las paradas. La consulta aproximada funciona offline y no se dibuja como una carretera.

Las comprobaciones físicas en iPhone, la publicación y el acceso a tu Firebase real siguen pendientes de tu configuración. La información de la versión inicial se conserva debajo como historial.

## Historial: versión inicial

Comprobaciones ejecutadas el **6 de diciembre de 2026**, hora de Lima, sobre este proyecto en Windows. Node.js 24.20, JDK portátil 21, Firebase Emulator Suite con Firestore 1.22.0 y Chromium de Playwright. No se utilizaron credenciales reales ni servicios de pago.

## Resultados automatizados

| Grupo | Resultado | Cobertura |
| --- | --- | --- |
| Modelo, búsqueda y copias | 12 pruebas correctas | Tildes, abreviaturas, asociaciones, coordenadas, perímetros, seguridad del texto, JSON/GeoJSON/CSV, duplicados, versiones e idempotencia |
| Almacenamiento y cola | 9 pruebas correctas | Escritura offline, recuperación de cola, secuencia de ediciones/papelera/restauración, conflictos, respuesta perdida, cuentas separadas, formularios obsoletos, caché vacía y pestaña de lectura |
| Reglas de Firestore | 6 pruebas correctas | Acceso del UID autorizado, rechazo de visitantes y otras cuentas, rutas privadas, versiones, campos, fechas y borrado lógico |
| Integración con emuladores | 4 pruebas correctas | Acceso con correo en dos clientes, rechazo de contraseña incorrecta, sincronización real por listeners, transacciones y resolución de conflicto offline |
| Navegador | 7 pruebas correctas | CRUD, navegación externa, polígonos con movimiento/inserción/eliminación de vértices, recuperación, exportación, importación con vista previa, segunda pestaña, PWA offline bajo `/mimapa/`, móvil y volumen |

La prueba de volumen utiliza 5 000 registros sintéticos **solo en un contexto de navegador aislado de pruebas**, sin incorporarlos a la aplicación. La recarga seguida de búsqueda tardó 588 ms en la ejecución final de Chromium de escritorio (863 ms en la primera comprobación); se verificó agrupación a menos de 1 000 marcadores de DOM. Es una comprobación de funcionamiento, no una garantía de rendimiento en el iPhone.

La compilación de producción genera manifest, iconos, fuentes locales y Service Worker con precaché de archivos propios. Se comprobó la apertura desde una subruta y la creación/persistencia de un registro después de desactivar la red y recargar la página. No se almacenan teselas de OpenStreetMap mediante el Service Worker.

La auditoría de npm informó **0 vulnerabilidades** después de actualizar herramientas y fijar versiones corregidas de dependencias indirectas mediante `overrides`. Estas versiones están en `package-lock.json`. Revisar de nuevo con `npm audit` al actualizar: un resultado limpio no garantiza ausencia de defectos futuros.

## Escenarios del encargo

| Escenario | Comprobación realizada | Pendiente en tu entorno |
| --- | --- | --- |
| 1. Inicio de sesión | Correo y contraseña en Auth Emulator, dos clientes con el mismo UID | Google y correo con tu proyecto real; popup en Safari |
| 2. Usuarios desconocidos | Reglas rechazan anónimos, intrusos y acceso a otros mapas | Publicar reglas con tu UID y verificar otra cuenta real |
| 3–5. Crear, editar, eliminar manzana | Navegador y cola, papelera y restauración | Uso durante un reparto |
| 6. Polígonos | Dibujar, arrastrar vértice, añadir, quitar vértice y quitar perímetro completo | Gestos en pantalla del iPhone |
| 7. Buscar | Variantes de manzana, tildes, urbanización y lote asociado | Direcciones propias más variadas |
| 8. GPS | Coordenadas y precisión simuladas por Chromium | Permisos y precisión del GPS físico en la calle |
| 9. Dos dispositivos | Dos clientes Firebase independientes autenticados en emuladores, listeners y transacciones reales | Dos dispositivos físicos con tu Firebase |
| 10–11. Offline y reconexión | Reapertura offline en navegador, cola durable, envío al reconectar y conflicto real en emulador | Modo avión, suspensión y eventual descarte de almacenamiento de iOS |
| 12–13. Copias y duplicados | Round-trip en tres formatos, vista previa y omisión de duplicados | Guardar/recuperar desde Archivos e iCloud Drive |
| 14. Responsive | 1440 × 1000; 390 × 844 y 844 × 390, sin desbordamiento horizontal | Teclado real, áreas seguras y orientación en Safari |
| 15. Instalar PWA | Manifest, iconos y Service Worker generados; caché funcional | Agregar a pantalla de inicio en un iPhone real |
| 16. GitHub Pages | Servidor de pruebas reproduce la subruta `/mimapa/`; flujo Actions preparado | Crear repositorio, configurar variables y ejecutar despliegue |
| 17. Protección de Firestore | Reglas probadas en Emulator Suite | Publicarlas en tu proyecto real |

## Límites explícitos

- No se ha probado un iPhone físico ni se ha publicado una URL pública. Hace falta tu configuración de Firebase y GitHub.
- El GPS simulado comprueba el recorrido de la interfaz; no mide precisión física.
- La cartografía base necesita Internet. Los registros offline no significan disponibilidad offline del mapa base.
- La sincronización se ejecuta con la aplicación abierta. No se presupone sincronización en segundo plano en iOS.
- Solo una pestaña por origen puede modificar la cola; las adicionales son de lectura. Sin Web Locks se requiere actualizar el navegador para editar.
- Los mapas de cuentas distintas usan espacios separados. La caché del navegador no se cifra ni se elimina automáticamente al cerrar sesión. Utiliza dispositivos propios y copias periódicas.
- Dos dispositivos offline pueden crear lugares equivalentes con IDs diferentes. La detección local evita duplicados accidentales conocidos, pero no aplica unicidad global por dirección.
- Se descarga inicialmente la colección personal completa. Las agrupaciones y los filtros optimizan el mapa en pantalla, no reducen las lecturas iniciales de Firestore. Revisa consumo antes de escalar mucho más.
- Las reglas validan tipo y longitud de geometría; la aplicación valida todos los vértices. Los importadores externos que escriban directamente en Firebase deben aplicar la misma validación.
- La papelera conserva documentos y consume cuota. No hay borrado físico automático ni servicio de copias de pago.

## Repetir las comprobaciones

```powershell
npm ci
npm test
# Requiere Java 21+ en PATH
npm run test:rules
npm run test:integration
npx playwright install chromium
npm run test:e2e
npm audit
```

La primera ejecución de emuladores y Playwright descarga herramientas locales de prueba. `npm run test:e2e` compila antes de ejecutar Chromium. Las pruebas de volumen y de interfaz usan un almacén aislado y no escriben registros en tu navegador habitual ni en tu Firebase real. La configuración de publicación ejecuta las pruebas antes de desplegar.

Si usas el JDK portátil descargado para esta validación y no tienes Java 21 en PATH:

```powershell
$jdkPath = (Get-ChildItem .tools -Directory -Filter 'jdk-21*' | Select-Object -First 1).FullName
$env:JAVA_HOME = $jdkPath
$env:PATH = "$jdkPath\bin;$env:PATH"
npm run test:rules
```

`.tools/` es local, está excluido de Git y no forma parte de la aplicación desplegada. No necesitas Java para usar MiMapa ni para `npm run dev`.
