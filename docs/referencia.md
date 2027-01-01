# Referencia técnica de Atallo

[Inicio](../README.md) · [Terminal](#terminal-y-sesiones) · [MCP](#herramientas-mcp) · [Calendario](#fechas-e-historial) · [PDF](#formularios-y-pdf) · [API](#api-local) · [Publicación](#publicación-y-actualizaciones) · [Pruebas](#pruebas-y-mantenimiento)

## Terminal y sesiones

Usa Node.js 22 o 24 desde la carpeta que contiene `atallo.mjs`. La búsqueda funciona sin instalar dependencias. Elige `--es` para castellano o `--gl` para gallego. Consulta los comandos de tu versión con `node atallo.mjs --help --es`.

```sh
node atallo.mjs tramitar "Quiero pescar" --es
```

La pregunta «¿Dónde quieres pescar?» permite elegir una licencia por número o código en un terminal interactivo.

| Lugar | Qué revisar |
| --- | --- |
| Río o embalse · [MT806A](https://sede.xunta.gal/es/detalle-procedemento?codtram=MT806A) | Abre la solicitud electrónica o el impreso de la Xunta. Para algunas modalidades de pesca con caña puedes preparar una hoja de referencia. Comprueba los permisos adicionales que necesites. |
| Mar · [PE405A](https://sede.xunta.gal/es/detalle-procedemento?codtram=PE405A) | Para pesca en superficie puedes preparar un PDF o probar la simulación con datos de ejemplo. Si cambia la numeración de los anexos, confirma el modelo con la Xunta. Para presentar en línea, completa el formulario de [SIPMAR](https://sipmar.xunta.gal/sipmar/publico/formulario/PE405A), paga con **€**, firma y envía allí. |

`web` elige un puerto libre en `127.0.0.1`. Para fijarlo, ejecuta `node atallo.mjs web --puerto=3000 --es`. Con `tramitar`, el enlace privado se puede usar una sola vez durante dos minutos. El terminal muestra el progreso de la lista durante veinte minutos o hasta que cierres la sesión.

### Respuestas JSON

Para guardar una selección local o generar listas, consulta los [comandos de Radar y recorridos](radar.md#terminal). Con `--json`, `ayudas` devuelve `kind: "aids"`, `recorridos` enumera las rutas con `kind: "journeys"` y `recorrido vivienda` devuelve `kind: "journey"`. `questions` contiene las preguntas pendientes y `items` las fichas. El motivo se expresa en `why` y la comprobación en `verify`. `reference` identifica opciones de solo consulta. `radar --json` incluye el progreso personal y debe tratarse como privado.

```sh
node atallo.mjs tramitar PE405A --es --json
node atallo.mjs ficha MT806A --es --json
node atallo.mjs abrir PE405A --es
```

Los dos primeros comandos imprimen los pasos (`steps`), el cierre del trámite (`finishSteps`), la ficha oficial (`url`) y los anexos (`annexes`) si el código está vigente. Con `tramitar --json` no se inicia el servidor. Si faltan datos para elegir, la respuesta contiene `question` e `items`. El último comando abre la ficha oficial en el navegador.

| Campo | PE405A | MT806A |
| --- | --- | --- |
| `startUrl` | SIPMAR | Solicitud electrónica de la Xunta |
| `formUrl` | PDF en blanco | `null` |
| `printUrl` | `null` | Formulario para imprimir |

Los códigos oficiales siguen el patrón `AA000A`. `PADRON`, `ALQUILER`, `EXPEDIENTES` y `VIDA` son accesos propios de Atallo. Usa `PR004A` para una solicitud genérica solo si no existe un procedimiento o modelo específico.

## Herramientas MCP

El servidor [MCP](https://modelcontextprotocol.io/) usa la entrada y salida estándar (`stdio`). Consulta la copia local en modo de solo lectura. No abre un puerto, contacta con la Xunta, escribe archivos ni presenta solicitudes. El cliente que lo utiliza puede tener sus propias normas de tratamiento de datos. Evita información personal y credenciales tanto en la pregunta como en los argumentos.

| Herramienta | Argumentos de ejemplo | Resultado |
| --- | --- | --- |
| `atallo_guide` | `{"query":"Alquilo una habitación","lang":"es"}` | Guía o pregunta para aclarar la necesidad. |
| `atallo_compare` | `{"codes":["VI482H","VI482E"],"lang":"es"}` | Diferencias, fechas y fuentes de dos a cuatro códigos actuales. |
| `atallo_search` | `{"query":"Quiero pescar","limit":2,"lang":"es"}` | Coincidencias en el catálogo, incluso si hay varias opciones. |
| `atallo_procedure` | `{"code":"PE405A","lang":"es"}` | Pasos, enlaces oficiales y formularios disponibles. |
| `atallo_prepare` | `{"code":"PR004A","lang":"es"}` | Lista en blanco y borrador de una solicitud genérica. |
| `atallo_calendar` | `{"days":7,"type":"end","lang":"es"}` | Cierres en siete días, en hora de Madrid. |
| `atallo_changes` | `{"codes":["VI406M","BS427A"],"since":"2026-12-27","lang":"es"}` | Altas, bajas y modificaciones por códigos y desde una fecha de Madrid, ambos filtros opcionales. |
| `atallo_archive` | `{"query":"formación","lang":"es"}` | Convocatorias anteriores de códigos ausentes de la guía actual. |
| `atallo_aids` | `{"answers":{"areas":["vivenda"],"obxectivo":"alugueiro"},"lang":"es"}` | Ayudas y gestiones relacionadas, preguntas pendientes y requisitos que revisar. |
| `atallo_journey` | `{"route":"desemprego","answers":{"demanda":"renovar"},"lang":"es"}` | Recorrido por fases. Omite la ruta y las respuestas para ver los cuatro recorridos. |
| `atallo_radar` | `{"codes":["VI482E","BS423A"],"days":30,"lang":"es"}` | Para cada código, situación pública, fechas próximas y último cambio detectado. |

`lang` acepta `gl`, el valor predeterminado, y `es`. Las consultas de búsqueda, calendario, cambios, Radar y archivo aceptan `limit` de 1 a 20, con 5 por defecto, y `offset` desde 0. Para ayudas y recorridos se admiten hasta 10 resultados por página. Comprueba `total` antes de dar una lista por completa. Para el calendario escoge `month` (`AAAA-MM`) o `days` (1 a 366, incluido hoy). Puedes filtrar por apertura (`start`) o cierre (`end`).

También puedes usar `range` en lugar de `days` o `month`. `tomorrow` consulta el día siguiente en Madrid y `this_month` abarca desde ahora hasta el final del mes actual. `aidsOnly: true` limita el calendario a ayudas y subvenciones. Por ejemplo, `{"range":"tomorrow","aidsOnly":true,"type":"start","lang":"es"}`.

El calendario y los cambios admiten `codes` y `topic` (`todo`, `vivenda`, `emprego`, `familia`, `educacion`, `empresa` o `rural`). Los enlaces `topicCalendarUrl` y `topicFeedUrl` ofrecen el calendario iCalendar y las novedades Atom del tema completo. Los demás filtros solo acotan la respuesta.

`atallo_radar` necesita de uno a cien códigos públicos distintos. Pagina los códigos en el orden recibido. `days` abarca 30 días por defecto y `since` filtra cambios por día de detección en Madrid. En la respuesta, `since` indica el inicio disponible. Si falta el historial, `since` y `changeCount` son nulos y `partial` es verdadero. Un código `archived` sirve de referencia histórica. Un código `not_found` carece de ficha conocida. El servidor no guarda ni lee selecciones, marcas ni recordatorios.

Para ayudas y recorridos comienza sin `answers`. La primera pregunta de `questions` ofrece opciones con `value` y `label`. Reenvía las elecciones por `id` en cada llamada. Usa listas para las preguntas múltiples y `?` para omitir una pregunta individual. Descarta las respuestas de ramas inactivas. Las opciones de `items` son orientativas. Comprueba `role`, `reference`, `why` y `verify` antes de indicar el siguiente paso.

### Cómo interpretar una consulta

`atallo_guide` y `node atallo.mjs orientar … --json` devuelven el mismo campo `kind`.

| Valor | Siguiente paso |
| --- | --- |
| `clarify` | Explica la diferencia con `summary`, formula la pregunta y espera la elección. Se muestran hasta seis alternativas. Para ver más, usa `atallo_search`. |
| `procedure` | Revisa la ficha, los requisitos, el plazo y la fuente oficial. |
| `shortcut` | Indica qué organismo presta el servicio y enlaza su página. |
| `archived` | Trata la referencia como histórica. Busca una convocatoria actual por tema. |
| `calendar` | Lee `events`, `total` y los filtros `days` y `type` cuando aparezcan. Incluye hasta diez fechas. Usa `atallo_calendar` para paginar. |
| `explore` | Ofrece la vista `url` para responder en privado o usa `atallo_aids` y `atallo_journey` según `view` y `route`. Con `atallo_radar` solo se consultan códigos públicos explícitos. |
| `not_found` | Prueba una formulación más breve o pide el nombre oficial del trámite. |

`atallo_compare` y `node atallo.mjs comparar … --json` rechazan códigos ausentes, repetidos o históricos. Omiten los enlaces de presentación. Una coincidencia no demuestra que cumplas los requisitos.

Revisa `sourceDate`, `checkedAt` y `refreshDue` para valorar la actualidad de la copia. `reviewedOn` fecha la revisión de una guía escrita a mano. Confirma `deadlineStatus` y las horas dudosas en la ficha oficial. Cuando termina `node atallo.mjs actualizar`, la siguiente llamada al MCP del mismo proyecto utiliza la copia actualizada. Sustituye la Skill portátil o la extensión para renovar sus datos.

### Pruebas y configuración del cliente

```sh
node .agents/skills/atallo/scripts/atallo.mjs guide '{"query":"Quiero pescar","lang":"es"}'
node .agents/skills/atallo/scripts/atallo.mjs --config
```

La segunda orden imprime una configuración JSON sin modificar el cliente. Consulta la [guía de instalación](../.agents/skills/atallo/references/uso.md) para conectar la Skill o el servidor.

Las plantillas `atallo_alugueiro`, `atallo_peches` y `atallo_nacemento` sirven para comparar ayudas al alquiler, revisar los cierres de la semana y distinguir gestiones tras un nacimiento. Solo aceptan el argumento opcional `lang`. Al elegir una plantilla se obtiene texto para revisar. El cliente decide cuándo usarlo.

### Crear los paquetes

```sh
python3 -B scripts/empaquetar_skill.py
python3 -B scripts/empaquetar_skill.py --mcpb
node scripts/demo-mcp.mjs
```

La primera orden crea `atallo-skill.zip` y la segunda, `atallo.mcpb`. Ambas incluyen una selección explícita de archivos y datos públicos. La extensión [MCPB](https://github.com/modelcontextprotocol/mcpb) se distribuye sin firma. Si tu cliente exige firma, usa `stdio`. La tercera orden guarda `atallo-demo.html` con tres ejemplos en ambos idiomas y las respuestas estructuradas del servidor. La demo funciona sin conexión. Solo necesitas Internet si sigues enlaces externos.

Los tres comandos necesitan un destino nuevo. Puedes indicarlo al final, por ejemplo `node scripts/demo-mcp.mjs muestra.html`. Los [paquetes de la versión 1.2.1](../web/descargas/v1.2.1/) conservan los datos de su publicación. No los sustituyas al actualizar el catálogo.

## Fechas e historial

```sh
node atallo.mjs calendario --es
node atallo.mjs calendario --dias=7 --tipo=cierre --es --ics > cierres.ics
node atallo.mjs calendario 2027-01 --tipo=apertura --buscar=alquiler --es --json
node atallo.mjs calendario 2026-12 --es --json
node atallo.mjs calendario --es --ics > fechas.ics
node atallo.mjs calendario --tema=vivienda --dias=30 --ics --alarma=3 --es > vivienda.ics
node atallo.mjs calendario --periodo=manana --tipo=apertura --ayudas --es
node atallo.mjs calendario --periodo=este-mes --tipo=peche --axudas
node atallo.mjs calendario --radar --tipo=recordatorio --es --json
node atallo.mjs cambios --es --json
node atallo.mjs cambios --codigos=VI406M,BS427A --desde=2026-12-27 --es --json
node atallo.mjs archivo "formación" --es
```

- **Calendario.** Filtra por fecha, título o código. La vista semanal incluye hoy en Madrid y los seis días siguientes. **En plazo hoy** exige fechas conocidas de inicio y fin. Una apertura antigua no se repite automáticamente. Si no consta el cierre, comprueba la convocatoria.
- **Exportación.** **Descargar .ics** guarda la selección y **Guardar fechas .ics** guarda un trámite. La opción `--ics` ignora `--limite`. Las horas se exportan en UTC y las fechas sin hora fiable, como eventos de todo el día. Repite la descarga si hay cambios.
- **Cambios.** Las fechas indican cuándo Atallo detectó la novedad. Una baja significa que el código desapareció de la guía. No prueba que haya vencido el plazo. El historial puede omitir cambios ocurridos entre comprobaciones.
- **Filtros.** `--codigos` acepta de 1 a 100 códigos públicos distintos. `--desde` incluye el día indicado en Madrid. `partial` avisa si faltan días al principio. La CLI agrupa por comprobación. MCP devuelve cambios individuales, con `codes` y `since` como filtros. En ambas vías, `since` en la respuesta indica el inicio disponible.
- **Documentos.** Las revisiones detectan cambios de edición, plazos, canales, modelos y anexos. Para comparar anexos se necesita la misma edición y ambos índices disponibles. El orden, los espacios y la fecha de descarga se ignoran. El historial anterior sigue siendo legible y puede carecer de esos detalles.
- **Suscripciones.** `GET` y `HEAD` admiten `/axenda/{tema}-{idioma}.ics` y `/novas/{tema}-{idioma}.atom`. Los temas son `todo`, `vivenda`, `emprego`, `familia`, `educacion`, `empresa` y `rural`, con idiomas `gl` y `es`. Atallo conserva los UID por código, edición y tipo de fecha. Las retiradas de eventos futuros que constan en el historial generan `STATUS:CANCELLED`. Los recordatorios y alarmas personales se excluyen. [Detalles y privacidad](radar.md#calendario-y-novedades).
- **Catálogo → Anteriores.** Muestra la última referencia cerrada o retirada de cada código ausente de la guía actual. `archivo` es un alias de `arquivo`. Las fichas históricas son de solo lectura (`archived: true`). Una ficha actual tiene prioridad.

## Formularios y PDF

1. Filtra el catálogo por tema, solicitante o canal. Revisa **Requisitos y documentación de la Xunta** y **Anexos y documentos**. Distingue los anexos iniciales de los de fases posteriores.
2. En un modelo compatible, elige **Rellenar solicitud** y **Descargar PDF**. En la web pública, descarga primero el original en blanco y selecciónalo en Atallo. El navegador comprueba la plantilla. La versión local también puede descargar modelos directamente.
3. Revisa todas las páginas y declaraciones. **Rellenar para imprimir en la Xunta** abre el impreso de la sede. Para la vía electrónica, identifícate, completa el formulario oficial, firma y envía allí. Si se permite papel, lleva el original firmado y los anexos al registro indicado. Guarda el justificante.

Puedes añadir texto fuera de los campos y recolocarlo con **Mover** o **Alt + flechas**. La copia conserva los campos compatibles, pero pierde los programas internos del PDF, los cálculos, las validaciones automáticas y algunas funciones de Adobe Reader. Si el formulario es dinámico, se ve mal o exige el original, utiliza el servicio oficial.

Para continuar, abre el mismo formulario, elige **Retomar un PDF guardado** y selecciona la copia sin firmar. El editor verifica la edición, el idioma y la huella de la plantilla original. Un PDF aplanado o editado con otra herramienta puede ser incompatible. Puedes copiar valores individuales al formulario oficial y guardar un borrador en la sede.

Las plantillas con huella SHA-256 conocida pueden abrirse sin conexión si ya las guardaste. **Abrir un PDF propio** admite campos de texto AcroForm compatibles. Rechaza documentos firmados o cifrados, formularios XFA y PDF con acciones. Conserva el original y vuelve a comprobar los modelos cuando abra la convocatoria.

## API local

Los cuestionarios y el Radar del navegador funcionan en el cliente. El permiso **Recordar en este navegador** habilita la clave `atallo.radar.v1` en el almacenamiento local de ese origen. El servidor no sirve `.atallo/radar.json`. Los once métodos de MCP consultan información pública y no leen el seguimiento personal.

Usa un equipo de confianza y mantén el servidor en `127.0.0.1`. Las respuestas, el perfil opcional y los PDF seleccionados permanecen en la pestaña. La API local recibe el código y los pasos marcados si vinculas una sesión. Para recuperar requisitos o modelos se usan identificadores públicos de trámite y edición, idioma y, cuando hace falta, el número de documento.

Envía peticiones `POST` con `Content-Type: application/json` desde el mismo origen, incluido el puerto. Las sesiones vinculadas usan una cookie `HttpOnly` con `SameSite=Strict`.

| Ruta | Cuerpo de ejemplo | Resultado |
| --- | --- | --- |
| `/api/buscar` | `{"q":"licencia de pesca","lang":"es"}` | Coincidencias o catálogo si la consulta está vacía. |
| `/api/vincular` | `{"code":"…"}` | Canje del enlace de un solo uso. |
| `/api/estado` | `{}` | Código, idioma y pasos marcados. |
| `/api/progreso` | `{"id":"BS423A","checks":[true,false,false,false]}` | Lista actualizada. |
| `/api/cerrar` | `{}` | Cierre de la sesión vinculada. |
| `/api/sincronizacion` | `{}` | Estado y hora de comprobación. |
| `/api/actualizar` | `{}` | Petición de actualización en segundo plano. |
| `/api/requisitos` | `{"id":"BS423A","year":"2015","pub":"1","lang":"gl"}` | Requisitos públicos en texto. |
| `/api/modelo` | `{"id":"BS423A","year":"2015","pub":"1","lang":"gl","number":"13252707"}` | PDF en blanco del modelo, edición e idioma elegidos. |

Atallo no accede a tu cuenta de la Xunta ni a Chave365. Introduce contraseñas y códigos SMS únicamente en la sede. Para impedir actualizaciones, consultas en línea y descargas de modelos, usa [el modo sin conexión](../README.md#datos-y-privacidad). Los enlaces externos siguen abriendo sus destinos.

## Publicación y actualizaciones

La web y la aplicación local comprueban si toca actualizar el catálogo al pasar seis horas, al cambiar el día en Madrid o al llegar una apertura o un cierre publicados. Confirma los plazos importantes en la ficha oficial.

- **Web pública.** Una pestaña visible busca una publicación nueva cada cinco minutos y al recuperar el foco o la conexión. **Buscar cambios** adelanta la comprobación. **Última comprobación** muestra cuándo se consultó la fuente. Si tienes un trámite abierto, Atallo conserva tus respuestas y aplica el cambio al salir.
- **Aplicación local.** Empieza con `web/` y guarda las actualizaciones en `.atallo/`, que Git ignora. Comprueba los datos al arrancar y mientras el servidor funciona. Una consulta breve puede usar la copia anterior durante la actualización. Pulsa **Actualizar ahora** o ejecuta `node atallo.mjs actualizar --es` para esperar al resultado.
- **Validación.** El actualizador rechaza descargas fallidas, discrepancias entre idiomas en códigos, ediciones o fechas, catálogos con menos de 500 entradas y pérdidas superiores al 10 %. Permite un solo proceso de escritura, recupera actualizaciones interrumpidas y recurre a la copia incluida si la local resulta ilegible.
- **Fuentes.** La sede complementa los datos RDF diarios con modelos, horas y próximas aperturas. Atallo revisa las dos primeras páginas y rota otras tres. Para consultar todas las páginas de trámites abiertos y próximos, ejecuta `node atallo.mjs actualizar --completo --es`. Si hay horas contradictorias, se muestra solo la fecha. Una convocatoria que desaparece durante su posible vigencia queda pendiente de verificación.

### Cloudflare Workers y GitHub

El Worker `atallo-cli` sirve [atallo.jairoms.dev](https://atallo.jairoms.dev/) con Workers Static Assets. En Cloudflare, el dominio personalizado se gestiona en **Settings → Domains & Routes**. [GitHub Actions](../.github/workflows/deploy.yml) comprueba las descargas y las suscripciones, despliega `main` y verifica el catálogo público. Puedes repetir el despliegue desde **Actions → Deploy Atallo to Cloudflare → Run workflow**.

El repositorio usa la variable `CLOUDFLARE_ACCOUNT_ID` y el secreto `CLOUDFLARE_API_TOKEN` de Actions. El token tiene permiso de edición solo sobre el Worker `atallo-cli`. Para evitar despliegues duplicados, deja desactivado el despliegue automático de Workers Builds.

[Wrangler](../wrangler.json) ejecuta [scripts/publicar.mjs](../scripts/publicar.mjs). Este genera 14 calendarios y 14 canales Atom a partir del catálogo e historial públicos y prepara `.wrangler/atallo-web/` con los recursos de la web, las descargas versionadas y las [reglas de Cloudflare](../cloudflare/). La API y las sesiones de la terminal solo funcionan en local.

Para comprobar la publicación sin subir archivos, ejecuta `npx --yes wrangler@4.177.0 deploy --dry-run` desde la raíz. Para desplegar manualmente con una cuenta autorizada, quita `--dry-run`.

El [flujo de actualización](../.github/workflows/catalogue.yml) comprueba cada quince minutos si corresponde renovar el catálogo. Las [ejecuciones programadas](https://docs.github.com/es/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) pueden retrasarse. Quien administra el repositorio puede ejecutar [Refresh Xunta catalogue](https://github.com/ej3mpl0/atallo-cli/actions/workflows/catalogue.yml) en `main` para forzar una comprobación.

El [script de actualización](../scripts/actualizar-web.mjs) valida juntos el catálogo bilingüe, los servicios, los documentos y el historial. Cuando el flujo incorpora cambios a `main`, llama directamente al flujo de despliegue. Una comprobación sin novedades puede cambiar la marca de tiempo sin añadir una entrada al historial. Si falla la actualización, se conserva la publicación anterior. El proceso no lee `.atallo/` ni modifica los paquetes versionados.

## Pruebas y mantenimiento

Ejecuta estas órdenes desde la raíz. En Windows, usa `python` en lugar de `python3`.

```sh
node --test
node comparar.mjs
node scripts/revisar-guias.mjs --es
python3 -B -m unittest discover -s scripts
```

Las pruebas cubren búsquedas, sesiones, PDF, plazos, iCalendar, actualizaciones, historial, descargas, publicación estática y MCP por `stdio`. `comparar.mjs` mide la ordenación de los resultados con [consultas sintéticas](../consultas.json) frente a una búsqueda por título y código. Para evaluar el uso con personas, consulta el [plan de adopción](adopcion.md).

`scripts/revisar-guias.mjs --json` identifica las guías que necesitan revisión por cambios de edición, fechas ausentes o novedades posteriores. Lee los archivos de `web/` y cuenta por separado las fichas con anexos sin fecha de revisión documental.

La prueba opcional `node scripts/proba-radar.mjs` usa Playwright y Chromium con un catálogo de prueba. Comprueba los recorridos, descargas, suscripciones, almacenamiento bloqueado y cambios entre pestañas. Si tienes Chromium instalado, define `CHROMIUM_PATH` con la ruta del ejecutable. Puedes instalar las herramientas de prueba con `npm install --no-save --package-lock=false playwright` y `npx playwright install chromium`. Los usuarios de Atallo no necesitan estas dependencias.

Si trabajas con Git, actualiza el proyecto con `git pull --ff-only`. Las órdenes siguientes escriben en `web/` y pueden tardar varios minutos.

- `python3 actualizar.py` renueva la guía. Para usar fuentes locales, ejecuta `python3 actualizar.py es.xml gl.xml` en ese orden.
- `python3 -m scripts.arquivo` reconstruye el índice inicial de convocatorias cerradas.
- `python3 scripts/documentos.py --completo` reconstruye el índice documental bilingüe. Solo se fecha la consulta directa de las dos fichas oficiales. Si se revisa menos del 95 % del catálogo, el modo completo conserva la copia anterior. Para reconstruir el índice desde archivos usa `--carpeta` con páginas `CODIGO-idioma.html.gz` y `--modelos` con originales en blanco `CODIGO-idioma.pdf`. Mantén fuera de estas carpetas los documentos rellenados. La reconstrucción documental aislada no añade entradas al historial. Para la actualización habitual usa `actualizar.py`.

## Fuentes y licencias

- Atallo normaliza y combina datos de la [Guía de procedimientos y servicios de la Xunta de Galicia](https://abertos.xunta.gal/catalogo/administracion-publica/-/dataset/0035/guia-procedementos-servizos-xunta-galicia) a partir de los RDF en [gallego](https://www.xunta.gal/eservizos/-/rdf/) y [castellano](https://www.xunta.gal/es/eservizos/-/rdf/). Los datos adaptados se distribuyen bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- La [sede electrónica](https://sede.xunta.gal/es/guia-de-procedementos-e-servizos) aporta horarios, modelos y enlaces a los servicios. Consulta [cómo presentar una solicitud](https://sede.xunta.gal/es/como-podo/presentar-unha-solicitude) y la [guía de SIPMAR en PDF](https://ficheiros-web.xunta.gal/sede/procedementos/PE405A/SIPMAR-guia-rapida-gal.pdf).
- Para mostrar los formularios se utiliza [PDF.js](https://github.com/mozilla/pdf.js), con [licencia Apache 2.0](../web/pdfjs-LICENSE.txt). Consulta los [avisos de pdf-lib y sus dependencias](../web/pdf-lib-licenses.txt).
- Las tipografías [DM Sans](../web/OFL-DMSans.txt) y [Source Serif 4](../web/OFL-SourceSerif.txt) se distribuyen bajo la licencia SIL Open Font License.
