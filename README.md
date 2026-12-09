# MiMapa

Aplicación PWA en español para registrar manzanas, lotes y referencias durante repartos. Mapa inicial en Talara, sin límites geográficos. No necesita un servidor propio: GitHub Pages sirve la aplicación y Firebase sincroniza los registros privados de tu cuenta.

La dirección `127.0.0.1` solo abre en la computadora donde se ejecuta el proyecto. Una dirección privada de la PC permite acceso desde la misma red mientras la PC está encendida. Para utilizar MiMapa desde datos móviles o cualquier otra red, completa la publicación en GitHub Pages descrita en el apartado 8: tendrás una URL HTTPS pública que funciona con la PC apagada. Firebase proporciona la privacidad y sincronización de tus registros; publicar la web por sí solo no sincroniza datos entre dispositivos.

La actualización a Talara reinicia únicamente la vista del mapa que antes apuntaba a Piura. Los registros se conservan y, a partir de esa actualización, se recuerda la última posición visitada. [Referencia de las coordenadas de Talara](https://www.geodatos.net/coordenadas/peru/talara).

## 1. Ejecutar en Windows

Instala Node.js 22.12 o posterior (se recomienda la versión LTS vigente). Desde PowerShell:

```powershell
cd D:\Documentos\AAAProgramasAAA\Mapa
npm ci
Copy-Item .env.example .env
npm run dev
```

Abre la dirección localhost que indica Vite (normalmente http://localhost:5173). Sin completar Firebase funciona el **espacio local**, con registros reales almacenados en IndexedDB. No hay datos de ejemplo. El almacenamiento local no sustituye una copia de seguridad: Safari o el usuario pueden borrarlo. La aplicación solicita almacenamiento persistente cuando el navegador lo permite, sin asumir que será concedido.

Para comprobar la versión instalable:

```powershell
npm test
npm run build
npm run preview
```

El Service Worker se genera en producción; no en el servidor de desarrollo. GPS, instalación y Service Workers necesitan HTTPS o localhost. Una dirección HTTP de tu PC en la red local **no** equivale a localhost en el iPhone: usa GitHub Pages para probar estas capacidades con HTTPS.

## 2. Crear Firebase sin activar facturación

1. Abre [Firebase Console](https://console.firebase.google.com/), crea un proyecto y conserva el plan **Spark**, sin asociar una cuenta de facturación. Analytics no es necesario.
2. En Configuración del proyecto → Tus apps, registra una aplicación web. No necesitas Firebase Hosting.
3. Copia los valores del objeto de configuración a `.env`:

```dotenv
VITE_APP_NAME=MiMapa
VITE_FIREBASE_API_KEY=valor_apiKey
VITE_FIREBASE_AUTH_DOMAIN=tu-proyecto.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=tu-proyecto
VITE_FIREBASE_APP_ID=valor_appId
VITE_USE_EMULATORS=false
```

Los identificadores `apiKey`, `authDomain`, `projectId` y `appId` son configuración pública y terminarán en el JavaScript compilado. **La API key de Firebase no concede acceso a tus registros**: las reglas verifican sesión y UID. No incluyas contraseñas, claves privadas, archivos de cuentas de servicio, credenciales de Admin SDK ni tokens de GitHub en este repositorio. `.env` está excluido de Git; `.env.example` contiene únicamente nombres de variables. [Documentación de las claves de Firebase](https://firebase.google.com/docs/projects/api-keys).

Cambiar `.env` requiere reiniciar Vite; en producción exige compilar y publicar nuevamente. Para cambiar el nombre instalado, cambia también `name` y `short_name` del manifest: la configuración de Vite ya toma `VITE_APP_NAME` al compilar.

## 3. Authentication y tu cuenta

1. En Authentication → Sign-in method, habilita **Google** (selecciona correo de soporte) y **Correo electrónico/contraseña**. No actives teléfono/SMS ni servicios de pago.
2. En Authentication → Configuración → Dominios autorizados, añade `localhost` para desarrollo y `TU_USUARIO.github.io` para Pages. El dominio no incluye `https://` ni `/NOMBRE_REPOSITORIO`. Comprueba localhost explícitamente; los proyectos nuevos pueden no incluirlo.
3. Para correo, crea tu usuario en Authentication → Users → Añadir usuario, o usa Crear mi cuenta en la aplicación. Para Google, inicia sesión una vez en MiMapa.
4. Copia el **UID** desde Authentication → Users. La primera sesión puede mostrar «Cuenta no autorizada» hasta publicar las reglas con ese UID: es el comportamiento seguro esperado.

La ventana emergente de Google debe abrirse al pulsar el botón de acceso. Si Safari la bloquea, permite ventanas emergentes o utiliza correo y contraseña. Una cuenta creada por un desconocido no queda autorizada para leer ni escribir Firestore.

## 4. Crear Firestore y autorizar exclusivamente tu cuenta

1. Abre Firestore Database → Crear base de datos. Usa la edición Standard y una ubicación apropiada. Elige **modo producción**, nunca reglas abiertas de prueba.
2. Abre `firestore.rules` y sustituye **solo** `REEMPLAZAR_POR_TU_UID` por tu UID real. Una sola cuenta puede usarse en todos tus dispositivos; no necesitas autorizar un UID por dispositivo.
3. En Firestore → Reglas, pega el archivo completo y pulsa Publicar. Con la CLI, también puedes desplegar reglas e índices:

```powershell
npx firebase login
npx firebase deploy --only firestore:rules,firestore:indexes --project TU_PROJECT_ID
```

La CLI está incluida como dependencia de desarrollo. El comando anterior publica reglas en tu proyecto: verifica el identificador antes de ejecutarlo. No publica la aplicación ni activa facturación.

Los datos se guardan en `users/{UID}/mapFeatures/{ID}`. Las reglas exigen que el UID de la ruta coincida con el de sesión **y** esté en la lista autorizada. También limitan campos, tamaño, tipos, coordenadas, marcas temporales de servidor y versiones. Las escrituras físicas de eliminación están bloqueadas: se usa papelera lógica. Las reglas limitan tamaño y tipo de la lista del perímetro; la validación detallada de todos sus vértices se hace en la aplicación, pues Firestore Rules no permite recorrer listas arbitrarias. No uses Admin SDK para introducir geometrías sin validar.

No confíes en ocultar el UID o la configuración web: la privacidad depende de estas reglas. Desactivar una cuenta o quitarla de la lista bloquea accesos futuros al servidor, pero no borra copias que ya existan en un dispositivo. Usa únicamente dispositivos de confianza. Cerrar sesión separa la interfaz, pero no elimina el almacenamiento privado del navegador. No hay cifrado adicional de IndexedDB.

## 5. Utilizar tu mapa

- **Explorar:** busca, consulta y abre Cómo llegar en Google Maps o Apple Maps. Los marcadores permanecen protegidos frente a arrastres accidentales.
- **Registrar:** pulsa + para registrar el centro visible, o mantén pulsado un punto del mapa (botón derecho en PC). En manzanas solo escribe el código; en otros tipos, el nombre. Coordenadas y fechas se completan automáticamente.
- **Perímetros:** en el formulario pulsa Dibujar perímetro. Marca los vértices y toca el primero para cerrar. Esc cancela en PC; cambiar de modo cancela en móvil. Los datos del formulario se conservan al terminar el dibujo.
- **Editar:** selecciona un lugar. Arrastra su marcador para cambiar la posición del punto. Abre el lápiz para editar sus campos o quitar/redibujar su perímetro. Arrastra los vértices del polígono para ajustarlo; toca un segmento intermedio para añadir un vértice. Usa «Quitar vértices con un toque» para eliminarlos en iPhone y termina ese modo al acabar. Se conservan al menos tres vértices.
- **Lotes:** selecciona su manzana en Manzana asociada. El buscador usa el código de esa manzana, incluso si no se escribió en el lote.
- **Mis registros:** filtra por urbanización o tipo; ordena por nombre o creación. Carga la lista de 100 en 100 para no llenar el DOM. En móvil usa el botón de lista del mapa.
- **GPS:** el punto muestra tu ubicación y el círculo su precisión. La flecha activa/desactiva el seguimiento. Al ocultar la aplicación se detiene para ahorrar batería; actívalo de nuevo cuando vuelvas.
- **Capas:** activa o desactiva categorías sin borrar registros.
- **Papelera:** eliminar requiere confirmación. Restaura desde Configuración → Papelera. No hay vaciado físico desde la interfaz, para que un dispositivo offline no resucite eliminaciones antiguas.

## 6. Offline, sincronización y conflictos

IndexedDB guarda un espacio independiente por UID y otro llamado `local`. No se mezclan al iniciar sesión. Para pasar datos del espacio local a tu cuenta, exporta JSON, inicia sesión e importa esa copia.

Con una sesión previamente abierta y la interfaz ya almacenada puedes consultar, crear, modificar, eliminar y restaurar sin Internet. El primer acceso y la primera autenticación requieren conexión. Los registros se actualizan localmente y se añade una operación a la cola del UID. Al volver la red se envían **transacciones online** a Firestore en orden; no se ejecutan transacciones de Firebase offline. La propia cola de IndexedDB cubre ese caso. Firestore añade su caché persistente cuando el navegador es compatible.

Cada operación conserva su identificador y versión de origen. Las transacciones rechazan una versión que cambió en otro dispositivo. El indicador superior permite revisar conflictos, exportar la versión local y elegir qué versión conservar; los demás registros pueden seguir sincronizándose. El identificador de operación evita repetir una escritura si la conexión cae después de que el servidor la haya aceptado. Los errores permanecen visibles y permiten reintentar.

Se mantiene **un listener** de la colección personal por instancia de la aplicación, liberado al cambiar de cuenta. No se crean consultas de Firestore por cada búsqueda ni al mover el mapa. Las pestañas del mismo origen usan Web Locks para evitar escrituras simultáneas sobre la misma cola. Las pestañas adicionales quedan en modo lectura; ciérralas y recarga la que vayas a utilizar. Si el navegador no ofrece Web Locks, se deshabilitan las modificaciones para proteger la cola: actualiza el navegador. Consulta las limitaciones en VALIDACION.md.

El indicador distingue Sincronizado, Sincronizando, Sin conexión, Cambios pendientes y Error. «Guardado en este dispositivo» significa espacio local, sin sincronización. `navigator.onLine` es orientativo: si hay red sin acceso a Firebase, se muestran errores y se conserva la cola.

**El mapa base no está disponible offline de forma garantizada.** El Service Worker solo almacena archivos propios de la aplicación. Las teselas de OpenStreetMap usan su caché HTTP normal; no se descargan zonas ni se añade caché masiva. Su servicio es de disponibilidad razonable, sin SLA. No hay geocodificación externa ni autocompletado a Nominatim. Para incorporar cartografía offline, sustituye la capa base en `src/map.js` y define una política de caché específica con un proveedor que la autorice. [Política oficial de teselas](https://operations.osmfoundation.org/policies/tiles/).

## 7. Copias de seguridad e importación

Configuración → Copias de seguridad → JSON, GeoJSON o CSV. En iPhone guarda la descarga en Archivos/iCloud Drive o compártela mediante las opciones de Safari. Haz una copia antes de importar, cambiar de dispositivo o borrar datos del navegador.

- **JSON:** formato recomendado, conserva registros y papelera, versión de esquema y fechas.
- **GeoJSON:** puntos y polígonos simples sin huecos, con las propiedades de MiMapa.
- **CSV:** UTF-8 con BOM, campos entre comillas; conserva geometría como JSON en una columna y permite reimportación.

Importar muestra una vista previa, cantidad y duplicados antes de escribir. Se detectan por ID o combinación de tipo, nombre normalizado, urbanización y coordenadas redondeadas a cinco decimales. Por defecto los duplicados se omiten. Para reemplazarlos hay una segunda confirmación. Nunca se borra el mapa completo durante una importación. Límites por archivo: 10 MB y 10 000 registros; si ocurre un error tras una importación parcial, se informa cuántos se guardaron. Reimportar detecta los ya incorporados. Los reemplazos generan nuevas versiones locales, no restauran versiones antiguas del servidor.

El detector evita duplicados accidentales en el mismo dispositivo o al importar; dos dispositivos offline pueden crear simultáneamente lugares equivalentes con IDs distintos. En ese caso revisa Mis registros y envía uno a la papelera. No se usa una clave global por coordenada, porque impediría registros legítimos de tipos o nombres diferentes.

## 8. GitHub y publicación gratuita

1. Crea un repositorio GitHub llamado, por ejemplo, `mimapa`. El plan gratuito permite Pages en repositorios públicos. Los registros no se guardan en GitHub.
2. Desde la carpeta del proyecto (si Git solicita identidad, configura tu nombre y correo):

```powershell
git init
git add .
git commit -m "Implementar MiMapa PWA"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/mimapa.git
git push -u origin main
```

3. En el repositorio → Settings → Secrets and variables → Actions → **Variables**, crea las cinco variables `VITE_APP_NAME`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` y `VITE_FIREBASE_APP_ID` con los valores de tu `.env`. Su contenido será público al compilar; no agregues credenciales administrativas.
4. Settings → Pages → Source → **GitHub Actions**.
5. Actions → Publicar MiMapa en GitHub Pages → Run workflow, o sube un nuevo commit a `main`.
6. Espera a que build y deploy terminen correctamente. Abre `https://TU_USUARIO.github.io/mimapa/` y añade el dominio de GitHub a Authentication como se indicó arriba.

Vite usa `base: './'`, manifest relativo, iconos y Service Worker dentro del repositorio. La aplicación usa un solo HTML sin rutas SPA adicionales. No necesitas dominio propio ni mantener encendida la PC.

## 9. Instalar en iPhone 13 y usar otro dispositivo

1. Abre la URL HTTPS de Pages en **Safari**, con conexión.
2. Inicia sesión con tu cuenta autorizada y espera «Sincronizado».
3. Compartir → Agregar a pantalla de inicio → Agregar.
4. Abre MiMapa desde su icono. Confirma la sesión si Safari y la aplicación instalada usan almacenes diferentes. Permite GPS cuando lo necesites.
5. En otro teléfono, tablet o PC, abre la misma URL e inicia sesión con **la misma cuenta**. Los registros pertenecen al UID, no al dispositivo.
6. Para comprobar sincronización real crea una manzana en un dispositivo y observa el otro; modifica y elimina/restaura desde ambos.

No se usa `beforeinstallprompt`, ni se asume que iOS permite las mismas tareas en segundo plano que Android. La cola sincroniza mientras la aplicación está abierta y tiene conexión. No cierres la aplicación esperando una sincronización en segundo plano. La apertura desde icono, teclado, permisos GPS, instalación y giro de pantalla requieren validación en tu iPhone real.

## 10. Actualizaciones sin perder registros

Ejecuta pruebas, compila y sube los cambios a `main`. Cuando aparezca «Hay una nueva versión», sincroniza o exporta pendientes y pulsa Actualizar. El Service Worker nuevo se activa al aceptarlo; los caches anteriores se limpian. Las actualizaciones no borran la base IndexedDB ni Firestore. Conserva el mismo origen, nombre de base local, UID y ruta de colección. Para futuros cambios de esquema hay que añadir migraciones; esta versión define el esquema 1. No uses «Borrar datos del sitio» para actualizar.

## 11. Pruebas

```powershell
npm test
npm run build
# Java 21 o posterior en PATH, requerido por Emulator Suite actual
npm run test:rules
npm run test:integration
# Instalar Chromium de pruebas una vez (no requiere instalar Chrome en Windows)
npx playwright install chromium
npm run test:e2e
```

Las pruebas de reglas cargan `firestore.rules` en el emulador de Firestore, reemplazando el UID placeholder únicamente en memoria. No publican reglas ni tocan tu Firebase real. El proyecto `demo-mimapa` impide usar recursos de producción accidentalmente. Para desarrollo integrado opcional:

```powershell
npx firebase emulators:start --only auth,firestore --project demo-mimapa
```

En otra terminal usa `.env` con valores de proyecto demo y `VITE_USE_EMULATORS=true` y arranca Vite. Esta opción solo se aplica en desarrollo. Para permitir un usuario de emulador, ajusta la lista de UID de las reglas localmente y reinicia el emulador; vuelve a colocar tu UID real antes de publicar.

Consulta [VALIDACION.md](VALIDACION.md) para el estado de comprobaciones y los escenarios manuales pendientes. No se afirma haber probado un iPhone real ni dos dispositivos reales sin haberlos usado.

## 12. Consumo y límites

Para Firestore Standard, la cuota gratuita documentada incluye 1 GiB almacenado, 50 000 lecturas, 20 000 escrituras y 20 000 eliminaciones de documentos al día; consulta tu consola y la documentación antes de depender de cifras, porque los límites pueden cambiar. El mapa usa eliminación lógica, que cuenta como escritura. Las transacciones leen antes de escribir; los listeners cobran lecturas de documentos y las reconexiones pueden volver a consumirlas. Un mapa de 5 000 registros abierto en varios dispositivos y reconectado con frecuencia puede acercarse a la cuota. [Cuotas oficiales](https://firebase.google.com/docs/firestore/quotas), [planes de Firebase](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans).

La primera carga consulta la colección personal completa (incluida papelera) y después recibe cambios. En pantalla solo se generan marcadores visibles, agrupados por celdas a zoom bajo; los polígonos se muestran a partir de zoom 15 y se filtran por límites visibles. El buscador trabaja sobre la copia local. Los índices de textos largos y geometrías se deshabilitan. Firebase se compila en un paquete separado. No hay Functions, Storage, SMS ni backend con facturación.

Esta arquitectura permite miles de registros, pero no promete lecturas constantes ni está medida con todas las combinaciones de hardware. Antes de aumentar a decenas de miles conviene particionar por regiones/geohash y añadir un índice local de búsqueda; también hay que revisar el costo de reconexión de listeners. Spark puede rechazar operaciones al superar cuotas; no se activa Blaze automáticamente. Firebase y GitHub pueden cambiar sus condiciones.

## Organización

`src/config.js`: nombre, categorías y coordenadas iniciales. `auth.js`: Firebase y acceso. `repository.js`: sincronización, versiones y conflictos. `storage.js`: IndexedDB. `map.js`: Leaflet, marcadores, agrupación y polígonos. `geolocation.js`: GPS. `utils.js`: modelo, validación y búsqueda. `transfer.js`: copias y vista previa. `main.js`: inicialización y control de interfaz. `styles.css`: temas y diseño responsive. `tests/`: pruebas. `vite.config.js`: compilación y PWA. `.github/workflows/deploy.yml`: publicación.


## Zonas nuevas y clasificación territorial

Puedes registrar una **Zona / urbanización** aunque todavía no aparezca en Google Maps ni en OpenStreetMap. Escribe su nombre propio, elige su clase (urbanización, parque, asentamiento u otra zona) y guarda un punto o dibuja su perímetro. Estos nombres son privados: no se publican en los mapas externos.

El campo **Dentro de una zona, sector, manzana o cuadra** permite relacionar lugares. Por ejemplo: «Zona Los Nuevos → Sector frente al parque → Mz. H → Lote 24». Una calle/cuadra admite nombre propio sin exigir código de manzana. El contenedor puede ser una zona, un parque, un sector, una manzana o una calle/cuadra. Se rechazan ciclos al editar desde el formulario.

Para sectores enfrentados, crea dos sectores independientes, dibuja su perímetro si te resulta útil y asigna **Números pares** a uno y **Números impares** al otro. El campo Número del lugar permite comprobar la paridad; para una manzana con código numérico también se utiliza ese código. La política más cercana prevalece; «Pares e impares» permite ambos. Las letras siguen siendo válidas y no se convierten automáticamente en números.

El buscador incluye nombres de los contenedores y número del lugar. Los campos de urbanización y sector anteriores se conservan. Si eliminas un contenedor, los hijos no se borran: puedes restaurarlo desde la papelera o reasignarlos. Las copias JSON, GeoJSON y CSV incluyen las nuevas relaciones, políticas y clasificación; las copias anteriores siguen siendo compatibles.

## Repartos con varios paquetes

1. Guarda los destinos como lotes, viviendas, cuadras, entradas o referencias en tu mapa. Para entregar en una zona nueva, señala un punto de llegada concreto, no solamente el centro de toda la urbanización.
2. Pulsa **Mi reparto** en el menú o **Reparto** sobre el mapa. Desde la ficha de un lugar también puedes pulsar **Agregar un paquete para este lugar**.
3. Busca un destino y asigna un código de paquete. No hace falta guardar nombres, teléfonos ni otros datos de los clientes. Puedes añadir varios paquetes a la misma ubicación: se agrupan en una parada.
4. Elige la salida mediante GPS o el centro del mapa. Decide si quieres regresar a ese punto al terminar.
5. Pulsa **Calcular por calles** si has configurado una clave de rutas; o **Orden aproximado sin Internet** para ordenar por distancia directa.
6. Consulta la siguiente parada y abre Google Maps o Apple Maps. El seguimiento GPS existente continúa disponible; no hay navegación giro a giro propia ni recálculo constante en segundo plano.
7. Marca cada paquete como Entregado u Omitido. Cuando todos los paquetes de una parada dejan de estar pendientes, desaparece de la lista y se ofrece la siguiente. Reabrir un paquete o cambiar destinos exige volver a calcular. Completar entregas conserva el orden restante del recorrido ya calculado.

La aproximación local usa cercanía y mejora de intercambios de paradas. **No sigue calles, no tiene duración y no se dibuja como una vía transitable.** El cálculo por calles usa el optimizador VROOM y las direcciones de openrouteservice: ofrece un orden sugerido, distancia y tiempo estimado, sin garantía de mínimo global ni tráfico en tiempo real. El perfil es de automóvil; al usar moto respeta las restricciones y señalización propias de tu vehículo.

Máximo 200 paquetes en el reparto actual, agrupados en un máximo de 48 paradas por cálculo. El límite deja sitio para salida y regreso dentro de los puntos permitidos por Directions. No hay un límite de lugares guardados impuesto por esta lista. Un documento de reparto demasiado grande se rechaza antes de guardarlo; divide el trabajo y conserva copias si fuera necesario.

La geometría que muestra el mapa es la calculada por el proveedor; al completar paradas puede incluir tramos ya realizados. Vuelve a calcular desde el GPS si deseas actualizar el tramo pendiente. Los nombres nuevos no crean calles en la cartografía del proveedor. Si una calle aún no figura o el destino no es accesible, ajusta el punto a una entrada conocida; la aplicación informa del error y conserva los paquetes, sin inventar una ruta.

### Activar rutas por calles gratuitamente

1. Crea tu cuenta en [HeiGIT](https://account.heigit.org/) y revisa los [planes y cuotas vigentes](https://account.heigit.org/info/plans). Selecciona el plan gratuito y genera una clave con acceso a Optimización/VROOM y Directions. No necesitas activar una suscripción de pago para usar la integración dentro de sus cuotas.
2. Abre Mi reparto → **Configurar clave gratuita de rutas**, pega la clave y guarda. La clave permanece en ese navegador; no se incluye en Git, Firestore, copias ni variables del frontend compilado. No la envíes por chat. Puedes eliminarla con **Olvidar clave**. En otro dispositivo debes configurarla de nuevo.
3. Calcula manualmente cuando lo necesites. Cada cálculo correcto realiza una solicitud de optimización y otra de direcciones. No se hacen solicitudes al escribir en el buscador ni por cada movimiento del GPS. Al superar cuotas se muestra un error; no se activa facturación ni se cambia de proveedor silenciosamente.

Se envían a HeiGIT las coordenadas de salida y paradas con identificadores numéricos temporales, no los códigos de tus paquetes ni los nombres privados de tus zonas. La clave puede ser consultada por quien tenga acceso al almacenamiento de tu navegador; utiliza un dispositivo propio.

La integración usa `https://api.heigit.org/vroom/v0` y `https://api.heigit.org/openrouteservice/v2/directions/driving-car/geojson`. No usa el dominio anterior retirado en 2026. Referencias: [migración oficial de los endpoints](https://ask.openrouteservice.org/t/deprecating-api-openrouteservice-org-in-favour-of-api-heigit-org/7912), [servicio de optimización](https://giscience.github.io/openrouteservice/api-reference/endpoints/optimization/), [restricciones oficiales](https://giscience.github.io/openrouteservice/hosted-api-restrictions).

### Sincronización y copias de repartos

El reparto activo se guarda separadamente en `users/{UID}/deliveryRuns/active`, con la misma cola offline, versiones, marcas del servidor, UID autorizado y resolución de conflictos que los lugares. Hay un listener adicional por instancia de la aplicación. **Publica las reglas nuevas de `firestore.rules`** antes de utilizar esta versión con Firebase; las reglas anteriores no admiten zonas/sectores ni la colección de repartos. No se modifican tus registros automáticamente por publicar las reglas.

El espacio local y cada cuenta permanecen separados. Puedes preparar paquetes, completar entregas y calcular el orden aproximado sin Internet; el cálculo por calles requiere conexión y una clave válida. La sincronización se realiza al volver la red y mantener la aplicación abierta. Si dos dispositivos modifican el reparto, pulsa el indicador de sincronización para revisar los códigos/estados y elegir una versión. Puedes exportar antes la copia local para no perderla.

**Exportar reparto JSON** guarda los paquetes, estados y recorrido. **Importar reparto** valida la copia, muestra cantidades y solicita confirmar el reemplazo del reparto actual; no sustituye lugares ni zonas. La clave del proveedor no se exporta. Las copias de lugares de Configuración conservan su formato previo: el reparto se exporta por separado. Antes de pulsar **Vaciar reparto**, guarda su copia si necesitas conservar las entregas completadas. No se mantiene un historial remoto de repartos vaciados.

Las zonas y demás contenedores ofrecen **Ver lugares dentro** para recorrer la clasificación, y **Agregar un lugar dentro** para dejar seleccionada la relación al abrir el formulario. Revisa siempre las coordenadas del nuevo lugar. Actualiza la aplicación en todos tus dispositivos antes de crear zonas/sectores con esta versión; una versión anterior puede no reconocer las categorías nuevas.


## Selección del área, sin medidas ni ajuste a otros puntos

Pulsa **Seleccionar rectángulo**, marca la primera esquina en el mapa y después la esquina opuesta. En un teléfono utiliza dos toques. Puedes desplazar el mapa entre los dos puntos. Si las esquinas están demasiado juntas, la aplicación mantiene la selección y pide una esquina más alejada. No se crean áreas a partir de un ancho y alto ni se ajustan las esquinas a marcadores, vértices o zonas existentes.

El aviso del mapa indica qué esquina falta. **Cancelar selección** devuelve el formulario con su borrador intacto y retira los puntos temporales. En PC también puedes usar Esc. Cambiar de modo o de cuenta termina la selección. El punto o perímetro solo se conserva al pulsar Guardar en el formulario. Los perímetros ya registrados siguen disponibles y sus vértices se pueden editar sin ajuste automático.

## Vista compacta por urbanizaciones y parques

Las urbanizaciones y parques se representan con puntos pequeños, sin tarjetas ni nombres permanentes. Las zonas cercanas se reúnen en un marcador con cantidad, para que una ciudad con muchos registros no se cubra de etiquetas. El nombre se consulta al tocar el punto (o pasar el cursor); la ficha muestra el detalle.

Al buscar el grupo se encuadra completo. Usa **Mostrar manzanas / lados en el mapa** para desplegarlo y **Agrupar de nuevo en el mapa** para ocultar sus miembros. Acercar el mapa no despliega automáticamente todos los grupos. Una búsqueda de un punto concreto destaca solo ese punto.

Los perímetros de los grupos cerrados se ocultan hasta seleccionarlos o desplegarlos. El relleno de color sigue desactivado por defecto; puedes activarlo en **Capas → Rellenar las áreas con color**. Los grupos con entregas pendientes se señalan en azul. Se conservan todos los colores, áreas y relaciones guardados.

## Parque 27 y lados aún sin identificar

Puedes registrar **Parque 27** y usar **Marcar otro lado de este parque** para añadir cada zona rectangular como un lado/sector. Se sugieren nombres como **Lado 1**, **Lado 2**, etc.; puedes cambiarlos por referencias que recuerdes. La numeración queda por defecto como **Por identificar** y no exige saber si ese lado es de pares o impares.

Si vuelves a escribir el mismo parque, la aplicación ofrece marcar otro lado del existente. Cuando ya habías seleccionado su área, esa selección se conserva para el nuevo lado. No se crean parques duplicados por repetir su nombre y no se asigna paridad por la posición geográfica. Más adelante puedes editar cada área y elegir pares, impares o ambos. Un lado por identificar no hereda una clasificación conocida de otro lado.

Para agrupar las manzanas ya registradas, abre **Agrupar manzanas y lugares**, selecciona los registros y confirma **Guardar grupo**. La sugerencia por perímetro utiliza el centro guardado de cada lugar y solo propone registros sin otro contenedor; revisa la selección. No fusiona silenciosamente grupos con el mismo nombre. Cada lote admite hasta 100 cambios por confirmación y conserva las versiones y la cola offline.

Para continuar nombrando manzanas, usa **Guardar y ubicar otra manzana**. Se mantiene la urbanización y se sugiere el siguiente código, pero debes señalar la ubicación real de cada registro. El mapa base no se modifica públicamente.

## Registro simplificado para Pariñas, Talara, Piura

La ubicación habitual se completa como **distrito Pariñas, provincia Talara, departamento Piura**. Aparece en una línea de resumen; los campos de edición están en **Más opciones y ubicación → Cambiar**. No necesitas escribirlos en cada registro. Los valores no vacíos de registros antiguos se conservan, y puedes cambiarlos si algún día trabajas en otro lugar. No se modificaron en lote los datos ya guardados.

El orden del formulario es: **qué registrar → nombre o grupo y código → punto/perímetro**. Los campos que no corresponden al tipo elegido se ocultan; las herramientas de rectángulos, polígonos y contornos siguen disponibles después de la identificación.

Ejemplo para tu urbanización:

1. Elige **Urbanización** y escribe **Alejandro Taboada** en **Nombre de la urbanización**. En este paso no se pide una letra de manzana ni un segundo nombre de urbanización.
2. Guarda la zona. En su ficha pulsa **Nueva manzana en esta urbanización / A.A.H.H.**.
3. La zona ya estará seleccionada. Escribe **G** en **Letra o código de manzana**; su nombre se completa como **Mz. G**. Revisa su punto real o su perímetro y guarda.
4. Usa **Guardar y ubicar otra manzana** si quieres continuar con H, I, etc. La urbanización queda seleccionada y debes señalar el punto de la siguiente.

Si intentas crear de nuevo una urbanización del mismo nombre, tipo y ubicación, la aplicación muestra la existente y ofrece **Añadir manzana a…**. No la duplica al pulsar Guardar. La comparación ignora mayúsculas, tildes y prefijos comunes. No fusiona automáticamente zonas de clases o ubicaciones diferentes. Si dos dispositivos crean zonas equivalentes mientras están offline, pueden existir IDs distintos: revisa y agrupa esos datos antes de eliminar una copia.

También puedes empezar directamente por **Manzana**, seleccionar la urbanización/A.A.H.H. existente o pulsar **Crear una urbanización o A.A.H.H.**. Se conserva el borrador de la manzana —código, coordenadas y perímetro— mientras creas o seleccionas el grupo. Puedes volver sin crear el grupo. Un código de manzana repetido en el mismo grupo genera una advertencia, sin borrar el formulario; el mismo código sí puede existir en otro grupo.

Los registros antiguos con el campo libre de urbanización conservan esa información. Para convertir esa etiqueta en una relación navegable, crea/selecciona su zona y utiliza **Agrupar manzanas y lugares**. No se ejecuta una reasignación masiva de forma silenciosa.

## Puntos pendientes para registrar después

Usa **Pendiente** (bandera junto a los controles del mapa), toca la ubicación y escribe la dirección completa en un único campo: por ejemplo, `Urb. Aproviser 1ra etapa mz. C` o `A.A.H.H. Bello horizonte mz. L`. Guarda un punto naranja sin pedir urbanización, manzana ni perímetro. También puedes entrar desde **Agregar lugar → Solo anotar un punto pendiente**; en ese caso se usa el centro visible y puedes cambiarlo.

Las anotaciones se guardan en el mismo espacio local, incluso sin conexión, y se incluyen en las copias y la sincronización de la cuenta configurada. En **Mis registros**, filtra por **Pendiente de registrar**, o usa **Pendientes** en el menú de escritorio. También se encuentran por búsqueda y tienen su propia capa.

Al abrir el punto puedes **Editar anotación rápida** o **Completar registro y marcar área**. Completar permite escoger el tipo, grupo y código y seleccionar el rectángulo. Solo al guardar se convierte el mismo registro; cancelar conserva el pendiente. El texto original queda en la descripción para consultarlo después. Cambiar el punto conserva la anotación al cancelar.

## Zona y manzana en un solo formulario

Al registrar una **Manzana**, puedes escoger un grupo existente o escribir directamente **Tipo de zona**, **Nombre de la urbanización o A.A.H.H.** y **Letra o código de manzana**. No hace falta guardar primero la zona en otro formulario. Al guardar, se reutiliza una zona equivalente de la misma clase y localidad o se crea una nueva y se asocia la manzana. El rectángulo corresponde a la manzana; la zona nueva no recibe ese perímetro como si fuera su límite.

También puedes usar **Guardar y ubicar otra manzana** para continuar dentro del grupo guardado. Cancelar el formulario no crea la zona. Los grupos y manzanas ya registrados se conservan.

En el mismo formulario puedes elegir **Urbanización**, **A.A.H.H.**, **Parque**, **Calle**, **Pasaje** u **Otra zona**. Los grupos existentes del mismo tipo se reutilizan. Calles y pasajes se distinguen por su clasificación y también agrupan sus manzanas en la búsqueda y el mapa.

## Abrir grupos y punto temporal

Al abrir una urbanización, parque, calle o pasaje se despliegan sus manzanas con sus códigos. El encuadre reserva espacio para la ficha y en móvil la ficha de grupo tiene altura limitada. Al cerrar la ficha vuelve la vista compacta. El acceso **Punto temporal** está en la barra inferior, junto a **Editar**; conserva todas las anotaciones pendientes ya guardadas.

## Áreas de numeración y grupos principales

Un parque sigue siendo un único grupo aunque tenga varios rectángulos. Las áreas se nombran por su numeración: **Números pares**, **Números impares** o **Por identificar**. Al reutilizar un parque se conserva la política escogida en el formulario. Los registros existentes no se borran ni se fusionan por su posición.

**Grupo existente** muestra inicialmente urbanizaciones, parques, calles y pasajes. Usa **Mostrar también manzanas y sectores** solo si necesitas asociar un lote, vivienda u otro lugar a un nivel más específico. El padre de un registro que estás editando sigue seleccionado aunque no sea un grupo principal.

Las áreas de un parque muestran el nombre del parque como título (por ejemplo, **Parque 23**), también en la ficha y el marcador. **Numeración: Pares / Impares / Sin especificar** es un dato separado. En edición se muestra el parque y la numeración debajo del perímetro, sin usar la paridad como nombre principal. Se conservan las áreas y sus datos existentes.

Al seleccionar un parque existente desde el formulario inicialmente abierto como manzana, una sección sin código se trata automáticamente como parte del mismo parque. No exige código de manzana ni otro nombre. También **Ver lugares dentro → Agregar un lugar dentro** abre directamente la distribución del parque. Los campos de tipo y nombre nuevos se ocultan para esta operación.

## Colores por categoría

Parques: verde; urbanizaciones: azul; A.A.H.H.: morado; avenidas: coral. Las manzanas, secciones y otros lugares asociados heredan el color de su grupo. Los puntos temporales siguen naranjas mientras están pendientes. La vista aplica esta paleta también a registros anteriores sin reescribirlos en bloque; al editar y guardar se conserva el color de categoría. Las entregas mantienen su resaltado azul de ruta. La guía está en Capas.

En el registro conjunto, elige **Avenida** y escribe su nombre. Se guarda como una vía con el nombre Avenida, compatible con las reglas actuales de Firebase. No requiere volver a importar tus datos ni actualizar las reglas.

## Grupos completos y ubicación

Las avenidas admiten varios tramos bajo un mismo grupo, con numeración Pares, Impares o Sin especificar y sin exigir código de manzana. Si registras una avenida existente, el formulario permite reutilizarla y conserva el área marcada.

Al buscar un parque o una avenida, se abre el grupo completo, se resaltan todas sus áreas con relleno y bordes del mismo color y se utiliza un marcador común. Las urbanizaciones resaltan todas sus manzanas y muestran sus letras. Las secciones siguen siendo editables individualmente desde Ver lugares dentro. Una sección con geometría en el registro principal también se cuenta en esa lista.

En la vista general se ocultan los puntos y contadores de grupos. Se pueden activar opcionalmente en Capas. Los puntos temporales, la ubicación y las paradas de reparto mantienen su función.

**Mi ubicación** solicita el permiso del navegador y centra el punto azul **Tú** con su círculo de precisión. Si el permiso ya está concedido, se intenta ubicar al abrir el mapa. **Seguir** actualiza la posición mientras la página está visible; al ocultarla se detiene. La pérdida temporal de señal no cancela el seguimiento y se muestran indicaciones cuando faltan permisos. Este marcador de ubicación no se guarda en tus registros ni se sube a Firebase.

Las áreas ya dibujadas permanecen visibles en la vista general con bordes de su categoría y relleno suave, sin puntos ni contadores de grupos. Al buscar o abrir un grupo, sus áreas tienen un resaltado más fuerte. Puedes abrir un grupo tocando uno de sus perímetros guardados.

El botón **Mis áreas**, junto a Capas, muestra u oculta los dibujos y marcadores guardados con un toque. Conserva la elección en ese navegador. La ubicación, los puntos temporales y las paradas de reparto siguen disponibles. Buscar y abrir un lugar registrado vuelve a activar sus áreas para poder verlo.

## Orden manual de entregas

En Reparto, usa **Ordenar entregas** y los botones **Subir / Bajar** de cada parada. La lista, la siguiente entrega y los números del mapa siguen el orden elegido. Los paquetes de un mismo punto se mueven juntos y conservan sus códigos y estados. El orden queda guardado y se sincroniza con la cuenta, incluso si lo cambias sin conexión. Al modificar un orden calculado se retira ese recorrido previo; puedes navegar a cada destino con el orden manual o calcular de nuevo cuando quieras.

### Numeración y edición de tramos
En modo Editar, tocar un perímetro selecciona ese tramo sin seleccionar los demás. La búsqueda por nombre conserva la vista del grupo completo. Numeración → Otros permite texto libre y rangos como 1-100; se guardan en addressNumber con numbering none para mantener compatibilidad con las reglas actuales de Firebase. Al buscar Avenida A 91, un rango 1-100 se ofrece como resultado individual y se resalta su área; no se infiere la ubicación exacta de una casa. Los extremos son inclusivos: si dos rangos se superponen, aparecen ambas coincidencias.

Las calles también admiten Pares, Impares, Pares e impares, Sin especificar y Otros. Cada lado se registra como un tramo de la misma calle, con edición independiente y una sola agrupación en el buscador.

### Selección automática de áreas
El formulario ofrece Seleccionar rectángulo y Selección automática. La segunda usa el punto tocado para buscar una cara cerrada entre calles de OpenStreetMap; conserva contornos irregulares y permite mover sus vértices antes de volver al formulario. Usar este contorno no guarda el registro: solo Guardar lugar lo guarda. Ajustar contorno permite revisar también un perímetro manual. Cancelar conserva el borrador anterior.

Se incluye public/data/talara-areas.json, un extracto público de OpenStreetMap descargado el 9 de diciembre de 2026, con atribución y licencia ODbL en sus metadatos. Fuente: https://api.openstreetmap.org/api/0.6/map.json?bbox=-81.30,-4.62,-81.24,-4.54 . La PWA lo guarda para uso sin conexión. Si no hay contorno local se consulta Overpass de VK Maps enviando solo las coordenadas, con plazo limitado y una pequeña caché. No se construyen límites ficticios cuando faltan calles cerradas. Los contornos son aproximados: las calles representan sus ejes, no límites catastrales.

En Explorar, tocar un área selecciona solo ese registro. Buscar el nombre del grupo o pulsar Ver grupo completo muestra el conjunto.

Las propuestas delimitadas por calles se retraen hacia el interior según el tipo de vía (3,5 m en calles residenciales como aproximación inicial). Así los terrenos vecinos dejan libre la calle compartida. En pasos estrechos se reduce el margen para evitar invertir el polígono; el contorno sigue siendo editable. Los perímetros físicos de parques usados como alternativa no se retraen. Los registros existentes no se modifican.
