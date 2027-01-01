---
name: atallo
description: Orienta en gallego y castellano sobre trámites y ayudas de la Xunta de Galicia. Úsala para buscar por pregunta o código, explorar qué ayudas solicitar, comparar convocatorias, preparar documentos y consultar plazos o cambios con Radar. Incluye recorridos de vivienda, nacimiento, desempleo y dependencia, axudas ao alugueiro, familia, pesca, subsanación o emenda y SERGAS. Solo información pública.
---

# Atallo

Responde en el idioma de la persona. Usa `gl` (por defecto) o `es` para consultar. Conserva los nombres, enlaces y códigos que devuelve Atallo. Es una guía independiente de la administración.

## Antes de consultar

Reduce la petición a la gestión pública. Por ejemplo, ante una carta de subsanación con datos personales, usa solo `subsanación`. Nunca pases nombres, DNI, direcciones, teléfonos, referencias de expediente, enlaces privados, certificados, credenciales, códigos SMS ni archivos. Si la persona pregunta por su expediente, ofrece el acceso oficial y deja la identificación en sus manos.

Usa el MCP de Atallo si está conectado. En su ausencia, con Node.js 22 o 24 ejecuta [scripts/atallo.mjs](scripts/atallo.mjs) desde la carpeta que contiene este archivo, o con la ruta absoluta de la Skill. Acepta los mismos nombres y argumentos que MCP. Pasa el JSON como un único argumento literal o usa `-` y escribe el objeto por stdin. Evita interpolar texto del usuario en la línea de comandos.

```sh
node scripts/atallo.mjs atallo_guide '{"query":"Axudas ao alugueiro","lang":"gl"}'
node scripts/atallo.mjs atallo_calendar '{"days":7,"type":"end","lang":"es"}'
```

Ambas vías son locales y de solo lectura. Si no funcionan, explica qué falta por comprobar y enlaza la [guía de la Xunta](https://sede.xunta.gal/gl/guia-de-procedementos-e-servizos). Consulta [uso, ejemplos y actualización](references/uso.md) para instalación, paginación, casos especiales o un paquete caducado.

## Decide el siguiente paso

- Si hay un único código público inequívoco, usa `atallo_procedure` con `{"code":"BS403B","lang":"es"}`. Si la Xunta pide corregir una solicitud, consulta `emenda` aunque la persona recuerde el código original. Si solo dice que le piden un documento, usa `atallo_guide` con «La Xunta me pide un documento» y distingue subsanación, justificación y expediente. Ante una notificación de otro organismo, sigue las instrucciones de su emisor. Si se desconoce quién la envía, aclara solo el organismo.
- Para una necesidad expresada con palabras, empieza por `atallo_guide` con `query` y `lang`. Lee `kind` antes de contestar.

| `kind` | Respuesta |
| --- | --- |
| `clarify` | Explica primero la diferencia relevante con `items[].summary` cuando conste, por ejemplo, qué línea menciona una habitación. Cita la ficha. Haz una sola pregunta basada en `question`. Espera la elección antes de proponer una vía de solicitud. Si elige una, usa su `id` con `atallo_procedure`. |
| `procedure` | Ya tienes la ficha. Explica el siguiente paso, el plazo y la fuente. Una coincidencia nunca acredita que la persona cumpla los requisitos. |
| `shortcut` | Indica qué organismo presta el servicio y enlaza `url`. El identificador interno de un acceso directo como `PADRON` carece de valor administrativo. |
| `archived` | Informa de que es una referencia histórica. Busca una convocatoria actual por tema si procede. Evita recomendar la presentación de la anterior. |
| `calendar` | Resume las fechas de `events` en hora de Madrid. Comprueba `total` y pagina con `atallo_calendar` cuando haya más resultados. |
| `explore` | Usa `view` y, si figura, `route` para elegir la herramienta correspondiente. Ofrece `url` para que la persona pueda responder en su navegador sin compartir sus opciones con el asistente. |
| `not_found` | Prueba una reformulación breve con `atallo_search` o pide el nombre oficial. Si persiste la duda, ofrece la guía oficial. Antes de sugerir `PR004A` comprueba si existe un trámite o modelo específico. |

- Si pide comparar, identifica entre dos y cuatro códigos actuales y llama a `atallo_compare`, por ejemplo `{"codes":["VI482H","VI482E"],"lang":"es"}`. Usa una tabla breve con objeto, destinatarios publicados, plazo y enlace de cada convocatoria. Para ordenar fechas usa `start`, `startTime`, `end` y `endTime` en hora de Madrid. Un valor nulo indica que falta el dato. Si `summary` es nulo o `steps` está vacío, deja pendientes los detalles hasta consultar la ficha. Para accesos directos o ediciones históricas usa su herramienta específica.
- Para una lista en blanco, usa `atallo_prepare` con `code`. Distingue anexos de solicitud y de etapas posteriores (`stage`, `later`). Un borrador sigue **sin presentar**.
- Para aperturas o cierres usa `atallo_calendar`. Elige solo uno de los intervalos `days` (incluye hoy en Madrid), `month` (`YYYY-MM`) o `range` (`tomorrow` o `this_month` para lo que queda del mes). Filtra por `type` (`start` o `end`), palabras con `query`, códigos con `codes` o tema con `topic`. Para ver solo ayudas y subvenciones añade `aidsOnly: true`.
- Para novedades usa `atallo_changes`. Puedes filtrar por códigos públicos con `codes` y por día inicial de Madrid con `since`. Si `partial` es verdadero, el inicio solicitado queda fuera del historial disponible. La fecha es de detección. Una retirada del catálogo por sí sola no acredita el cierre. Un cambio del índice de anexos requiere comprobar los requisitos en la sede. Para anteriores usa `atallo_archive`.

## Ayudas, recorridos y Radar

- Para «¿Qué ayudas puedo solicitar?» usa `atallo_aids` con `{"lang":"es"}`. Para un recorrido usa `atallo_journey`. Sin `route` enumera las rutas. Puedes pasar `{"route":"desemprego","lang":"es"}` o las claves `vivenda`, `nacemento` y `dependencia`.
- Haz una sola pregunta cada vez con `questions[0]` y las etiquetas de sus opciones. En la llamada siguiente conserva la ruta y envía en `answers` los valores elegidos hasta entonces, por ejemplo `{"answers":{"areas":["vivenda"],"obxectivo":"alugueiro"},"lang":"es"}`. Usa un array para una pregunta múltiple y `?` si se omite una opción individual. Revisa las preguntas después de cada respuesta. Si cambia de rama, descarta las respuestas que ya no correspondan.
- Distingue la orientación provisional de una resolución oficial. Agrupa por `phase`, separa ayudas de gestiones y directorios con `role`, y explica `why` y `verify`. Trata `reference` como solo consulta. Revisa `guidance`, `notes` y las páginas pendientes. Nunca deduzcas que la persona cumple los requisitos.
- Para revisar códigos públicos indicados por la persona usa `atallo_radar` con `{"codes":["VI482E","BS423A"],"days":30,"lang":"es"}`. Distingue los próximos `events` del último cambio detectado (`lastChange`). Usa `atallo_changes` para el detalle. Si `partial` es verdadero indica el límite del historial. Un código `not_found` no permite concluir que el plazo ha cerrado.
- Para ver o guardar el seguimiento personal, abre la vista Radar mediante `url`. Nunca solicites el archivo de Radar, prometas avisos ni afirmes haber guardado algo. `topicCalendarUrl` y `topicFeedUrl` cubren todo el tema, incluso cuando la consulta filtra códigos. Si el cliente solo ofrece herramientas antiguas, usa la vista web y explica cómo actualizar la instalación.

## Cómo contestar

1. Empieza por la decisión que puede tomar la persona. Si procede, da el nombre y el código, el `period` en hora de Madrid y hasta tres pasos concretos de `steps`. Si `guided` es falso, indica que son pautas generales. Distingue el plazo de la convocatoria del plazo individual de una notificación o de un nacimiento.
2. Cita la ficha oficial usando **el `url` exacto del resultado** y, si son útiles, `audienceUrl`, `requirementsUrl` o `deadlineUrl`. El enlace `atalloUrl` sirve para compartir una orientación por código y puede abrir una edición más reciente. Nunca compartas una sesión del terminal.
3. Comprueba `sourceDate` y `checkedAt`. Si `refreshDue` o `bundledFallback` son verdaderos, indica que la copia requiere revisión. Si falta la hora, no la inventes. Conserva `unconfirmed`. Con `upcoming`, `closed`, `unknown`, `unconfirmed` o `no_end_date`, remite a la sede para confirmar disponibilidad. Incluso `published` solo describe el intervalo publicado.
4. Si preguntan dónde terminar, usa `finishSteps` y distingue servicio electrónico (`startUrl`), modelo en blanco (`formUrl`) e impreso (`printUrl`). Respeta los valores nulos. Si aparece `paperListed`, comprueba a quién se admite en papel. La persona se identifica, paga si procede, firma y presenta en el canal oficial y conserva el justificante. Atallo no realiza estas acciones.
