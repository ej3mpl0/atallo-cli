# Atallo Radar

Atallo reúne los trámites que quieres revisar y compara cada ficha con la última versión que viste y marcaste como revisada. Puedes seguir hasta 100 códigos. El seguimiento del expediente es manual. Para conocer el estado oficial, entra en **Mi sede** con tu identificación.

[Guía rápida en galego](guia.md) · [Comandos de la terminal](#terminal) · [Privacidad y borrado](#privacidad-y-borrado)

## De una duda a una lista

Desde la carpeta del proyecto, con Node.js 22 o 24, ejecuta `node atallo.mjs web --es --puerto=4198`. Abre la dirección que aparece en la terminal. Puedes alternar **GL** y **ES** durante el recorrido.

1. Abre **¿Qué ayudas puedo solicitar?**. Elige uno o varios ámbitos entre vivienda, familia, empleo, estudios, cuidados e inclusión. Puedes saltar las preguntas que no sepas responder. Atallo cubre una selección de programas. Cada organismo decide si cumples los requisitos.
2. Prueba vivienda, alquiler, solicitud inicial y habitación. Revisa las condiciones que afectan al contrato y a la edad. Cambia la respuesta a renovación para comprobar por qué importa la concesión anterior.
3. Para preparar varias gestiones a la vez, abre **Recorridos guiados**. Elige **Nacimiento** para distinguir la ayuda de la Xunta, la prestación de la Seguridad Social y el certificado del Registro Civil. El año y el plazo individual pueden ser determinantes, incluso cuando la convocatoria general sigue abierta.
4. Selecciona solo lo que te interesa. En **Preparación** marca los pasos hechos. Descarga la lista de texto y, cuando haya fechas, el archivo de calendario. La lista contiene los trámites elegidos, las marcas, los pasos y las fuentes. Deja fuera las respuestas al cuestionario.
5. Pulsa **Seguir selección**. También puedes pulsar **Seguir** junto a una ficha actual o histórica. Por ejemplo, si la convocatoria para alumnado `ED330B` ya no está en la guía, puedes seguir ese código desde el archivo.

Para volver otro día, activa **Recordar en este navegador** en Radar. La primera visita fija una referencia. **Cambios** permite consultar también el historial anterior disponible.

## Qué cambió desde mi visita

![Radar en castellano con un cambio de edición de BS427A, la comparación de fechas y las próximas citas de la lista](radar-es.jpg)

La captura usa una selección de ejemplo y dos copias públicas del [27 de diciembre de 2026](https://github.com/ej3mpl0/atallo-cli/tree/7384f94) y el [1 de enero de 2027](https://github.com/ej3mpl0/atallo-cli/tree/858c183). Las fechas pertenecen a esas versiones.

| Lo que ves en Radar | Qué conviene hacer |
| --- | --- |
| **Nueva convocatoria** | Comprueba la edición y el modelo antes de reutilizar documentos. `BS427A` pasó de 2026/1 a 2026/2. Al cambiar de edición se conserva el seguimiento y se reinicia la preparación. |
| **Cambio de plazo** | Compara las fechas y horas de Madrid. Si descargaste un calendario, actualiza tu copia. |
| **Anexos o vía de presentación** | Sigue la fuente oficial. En `VI406M` desapareció del índice el anexo `1797204`. La sede indica qué documentación sigue siendo exigible. |
| **Baja en la guía** | El código ha dejado de figurar en esa copia. Comprueba en la sede si terminó el plazo. Si aparece otro código con el mismo título, verifica que esté relacionado antes de seguirlo. |
| **Comparación parcial** | Puede faltar una revisión documental o parte del historial. Atallo conserva la última referencia comparable cuando falta el índice. |
| **Cambio en la lista de pasos** | Vuelve a revisar la preparación. Las marcas no se trasladan a una lista distinta. |

**Marcar como revisado** acepta la ficha actual como referencia para la próxima comparación. Las fechas del historial indican cuándo Atallo detectó el cambio. Puede haber novedades entre comprobaciones. Los registros creados antes de incorporar la comparación de anexos y canales pueden omitir esos detalles.

## Cómo seguir una solicitud

En **Mi progreso**, elige el estado, marca pasos y añade un recordatorio si conoces tu plazo personal. **Ya la presenté** da acceso a los expedientes de la Xunta. **Subsanación pendiente** abre la orientación para responder. Si tienes una notificación, comprueba la fecha individual en el servicio oficial. Evita escribir el número de expediente, contraseñas o datos personales en Atallo.

**Avisos** destaca aperturas, cierres y recordatorios al consultar el Radar. Puedes cambiar la antelación de los plazos, desactivar sus avisos o marcar el trámite como resuelto. Atallo no envía correos ni notificaciones en segundo plano.

## Calendario y novedades

Escribe «¿Qué ayudas cierran esta semana?» o «Que axudas abren mañá?». El filtro **Solo ayudas y subvenciones** usa el tipo publicado del trámite. Si falta el tipo, busca una mención de ayuda o subvención en el título. Puedes combinarlo con un tema y con **Solo mi radar**. La semana incluye hoy y los seis días siguientes. **Hasta fin de mes** empieza en el momento de la consulta. **Mes completo** también muestra las fechas ya pasadas.

| Necesidad | Opción |
| --- | --- |
| Llevar mis fechas al móvil | En **Calendario**, activa **Solo mi radar**, elige el período y descarga `.ics`. Puedes añadir una alarma de 1, 3 o 7 días. La aplicación que importa el archivo decide cómo muestra los avisos. Repite la descarga si cambia el plazo. |
| Mantener un calendario por tema | En **Suscribirme a un calendario público**, elige el tema y copia el enlace en tu aplicación. El calendario conserva la identidad de cada evento cuando cambia su fecha y marca las retiradas de eventos futuros que consten en el historial. |
| Recibir altas, bajas y revisiones | Abre **Cambios → Seguir novedades por tema**. Copia la URL en un lector compatible con Atom. Cada canal contiene hasta 150 cambios públicos. |
| Confirmar una hora dudosa | Si la hora no está confirmada, el calendario exporta un día completo. Comprueba el horario en la sede. |

Los temas públicos son todos, vivienda, empleo y autónomos, familia y cuidados, educación, empresas y comercio, y medio rural y mar. Los filtros se basan en códigos y textos del catálogo. Los temas pueden solaparse. Las direcciones tienen la forma `/axenda/vivenda-es.ics` y `/novas/vivenda-gl.atom`. Cambia `es` por `gl` o viceversa para elegir idioma.

El lector decide cuándo volver a consultar la suscripción. Un enlace de `127.0.0.1` funciona en el mismo equipo mientras Atallo esté en marcha en ese puerto. Si usas un servicio en la nube necesitas una dirección de una publicación accesible desde ese servicio. Las suscripciones públicas son iguales para todas las personas y excluyen la lista privada, el estado, las alarmas y los recordatorios.

## Terminal

El idioma predeterminado es el gallego. Con `--es` obtienes la salida en castellano. Para usar preguntas interactivas, ejecuta una de estas órdenes.

```sh
node atallo.mjs ayudas --es --interactivo
node atallo.mjs recorrido vivienda --es --interactivo
node atallo.mjs percorrido nacemento --interactivo
```

Para consultas reproducibles, usa `--json`. Los resultados incluyen las preguntas que faltan y las opciones admitidas. Puedes utilizar `--txt` o `--ics` en lugar de JSON y limitar la selección con `--codigos`. Elige códigos presentes en el resultado.

```sh
node atallo.mjs ayudas vivienda --objetivo=alquiler --gestion=nueva --contrato=habitacion --edad=18-35 --es --json
node atallo.mjs recorridos --es --json
node atallo.mjs recorrido nacimiento --momento=antes --es --txt
node atallo.mjs recorrido desempleo --es --json
node atallo.mjs recorrido dependencia --es --txt
```

Para guardar una selección en la terminal, usa `radar seguir`. La orden `progreso` sin opciones muestra la lista numerada del trámite. Sustituye la fecha del ejemplo por la tuya.

```sh
node atallo.mjs radar seguir VI406M BS427A ED330B --es
node atallo.mjs radar progreso VI406M --es
node atallo.mjs radar progreso VI406M --paso=1 --aviso=7 --fecha=2027-02-15 --es
node atallo.mjs radar progreso VI406M --estado=presentada --es
node atallo.mjs radar --avisos --es
node atallo.mjs calendario --radar --tipo=recordatorio --es --json
node atallo.mjs radar --ics --alarma=3 --es > radar.ics
```

| Opción de progreso | Valores |
| --- | --- |
| `--paso=N` | Marca el paso N. Añade `--desmarcar` para quitar la marca. |
| `--estado=` | `preparando`, `lista`, `presentada`, `subsanacion`, `resuelta` o `siguiendo`. También admite `emenda`, `resolta` y `seguindo`. |
| `--fecha=AAAA-MM-DD` | Recordatorio personal. También admite `--data=`. Para retirarlo, deja el valor vacío con `--fecha=`. |
| `--aviso=N` | 0 desactiva los avisos de plazo. 1 abarca hoy. 3, 7, 14 y 30 incluyen hoy y los días siguientes hasta completar ese intervalo. |

Radar usa la copia local. Para comprobar qué ha cambiado, actualiza primero el catálogo con Python 3.9 o posterior y conexión a Internet. Revisa la salida y el enlace oficial antes de aceptar la nueva referencia.

```sh
node atallo.mjs actualizar --es
node atallo.mjs radar --cambios --es
node atallo.mjs cambios --codigos=VI406M,BS427A --desde=2026-12-27 --es --json
node atallo.mjs radar revisar VI406M --es
```

## Privacidad y borrado

- **Navegador.** Por defecto, el Radar dura una pestaña. Al activar **Recordar en este navegador**, se guarda una copia local con códigos, referencias de fichas públicas, marcas, estado y fechas personales. Los códigos pueden revelar asuntos privados. Al desactivar el guardado se elimina la copia persistente y la selección sigue en la pestaña. **Borrar radar** elimina también la selección. Los navegadores separan los datos por protocolo, nombre del servidor y puerto.
- **Cuestionarios.** Puedes usar **Borrar respuestas** o **Cambiar recorrido**. Cerrar o recargar la pestaña descarta las respuestas. Los códigos que hayas decidido seguir permanecen en Radar hasta que los quites.
- **Terminal.** El archivo `.atallo/radar.json` está separado del navegador. La terminal lo guarda al seguir un código. Usa `node atallo.mjs radar dejar VI406M` para quitar uno o `node atallo.mjs radar borrar --confirmar` para eliminar la lista de la terminal. Git ignora el archivo. La API local, las suscripciones y el servidor MCP no lo publican.
- **Copias externas.** Las descargas, las aplicaciones de calendario, el portapapeles y el historial de la terminal pueden conservar datos incluso después de borrar Radar. Revisa los archivos antes de compartirlos.
