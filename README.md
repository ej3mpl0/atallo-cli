# <img src="web/marca.svg" width="38" alt=""> Atallo

**Encuentra el trámite que necesitas en Galicia.** Explora ayudas, prepara los pasos de varias gestiones y sigue los cambios de plazo o de convocatoria con Atallo Radar.

**[Abrir Atallo](https://atallo.jairoms.dev/#es)** · [Radar y recorridos](#radar-y-recorridos) · [Descargas 1.2.1](#descargas) · [Skill y MCP](#skill-para-codex-y-servidor-mcp) · [Terminal](#uso-en-la-terminal) · [Leer en gallego](docs/README.gl.md)

[![Portada de Atallo en castellano con el buscador, las ayudas, los recorridos y Radar](docs/atallo-es.jpg)](https://atallo.jairoms.dev/#es)

## Radar y recorridos

1. **¿Qué ayudas puedo solicitar?** Elige uno o varios ámbitos. Puedes saltar preguntas. Cada resultado indica qué relación tiene con tu situación, qué debes verificar y dónde está la fuente oficial.
2. **Recorridos guiados.** Elige vivienda, nacimiento, desempleo o dependencia. Reúne en una lista las gestiones que te interesen. Marca los pasos y descarga la lista o las fechas.
3. **Radar.** Pulsa **Seguir** en una ficha, una comparación o una convocatoria anterior. Al volver, comprueba los cambios de edición, fechas, canales y anexos. En **Mi progreso** indica si ya la presentaste o si te queda una subsanación pendiente.

Para probar esta versión desde el código, ejecuta `node atallo.mjs web --es --puerto=4198` con Node.js 22 o 24. Si quieres recuperar tu radar en otro momento, activa **Recordar en este navegador** y vuelve al mismo puerto. En un equipo compartido usa el modo temporal.

[Ejemplo completo y comandos de Radar](docs/radar.md) · [Guía rápida](docs/guia.md#atallo-en-dos-minutos)

## Prueba con una pregunta

**«Alquilo una habitación. ¿Qué ayuda miro?»** Abre [las ayudas al alquiler](https://atallo.jairoms.dev/?vista=alugueiro#es) y pulsa **Comparar opciones**. Mira qué convocatoria menciona las habitaciones y cuál exige una ayuda anterior. Entra en una opción y pulsa **¿Qué necesito?** para preparar la documentación.

| Si necesitas… | Prueba esto |
| --- | --- |
| Saber qué plazos vencen | [Cierres en 7 días](https://atallo.jairoms.dev/?vista=peches#es) permite filtrar y descargar las fechas en `.ics`. |
| Orientarte tras un nacimiento | Escribe «Acabo de tener un bebé» para distinguir la ayuda de la Xunta, la prestación y el certificado. |
| Corregir una solicitud | Escribe «Me piden subsanar una solicitud». El plazo individual figura en la notificación. |
| Consultar una solicitud presentada | «¿Cómo va mi expediente BS423A?» lleva a Mi sede. «Tengo una notificación de BS423A» lleva a Notifica.gal. |
| Pedir libros para el colegio | «Ayudas de libros para mi hija» distingue la convocatoria del alumnado del registro de librerías. Si solo queda una referencia histórica, puedes seguirla. |
| Sacar una licencia de pesca | Escribe «Quiero pescar» y elige entre río y mar. También puedes buscar por código, como `PE405A`. |

La web funciona en castellano y gallego, sin instalar nada. El buscador, la terminal y las herramientas para asistentes usan las mismas reglas locales. Para buscar no necesitas una clave de API.

> [!IMPORTANT]
> Atallo es una guía independiente. Confirma los requisitos, el plazo y la disponibilidad en la [sede de la Xunta](https://sede.xunta.gal/es/). Presenta la solicitud por el canal oficial y guarda el justificante. **Evita los datos personales, las contraseñas y los códigos de acceso en tus consultas.**

## Descargas

La versión 1.2.1 actualiza los enlaces a [atallo.jairoms.dev](https://atallo.jairoms.dev/#es). Si usabas la web anterior, vuelve a seguir tus trámites en Radar. El navegador guarda el seguimiento por dominio. El radar de la terminal se conserva.

[Versión 1.2.1](https://github.com/ej3mpl0/atallo-cli/tree/v1.2.1) · [Sumas SHA-256 de la Skill, la extensión y la demo](https://atallo.jairoms.dev/descargas/v1.2.1/SHA256SUMS.txt)

| Descarga | Para qué sirve |
| --- | --- |
| [Skill para Codex (.zip)](https://atallo.jairoms.dev/descargas/v1.2.1/atallo-skill.zip) | Consultar Atallo desde otro proyecto, incluso sin configurar MCP. |
| [Extensión MCP (.mcpb)](https://atallo.jairoms.dev/descargas/v1.2.1/atallo.mcpb) | Conectar un cliente compatible con MCPB. El paquete se distribuye **sin firma**. |
| [Demo interactiva (.html)](https://atallo.jairoms.dev/descargas/v1.2.1/atallo-demo.html) | Abrir ejemplos guardados, copiar preguntas y ver respuestas del MCP sin instalar nada. |
| [Proyecto completo (.zip)](https://github.com/ej3mpl0/atallo-cli/archive/refs/tags/v1.2.1.zip) | Usar la terminal, la web local y el servidor MCP con un catálogo actualizable. |

La Skill y la extensión incluyen una copia fija del catálogo del 1 de enero de 2027. Para consultar datos más recientes, usa la web o actualiza el proyecto completo.

<a name="agent-skill-and-mcp"></a>

## Skill para Codex y servidor MCP

**Skill.** Descomprime el ZIP en `.agents/skills/` de tu proyecto. Comprueba que existe `.agents/skills/atallo/SKILL.md` y abre una sesión nueva de Codex. Si has clonado este repositorio, la [Skill](.agents/skills/atallo/SKILL.md) ya está incluida.

> `$atallo` Alquilo una habitación en Galicia. Compara las ayudas y enlaza las fichas oficiales.

> `$atallo` ¿Qué convocatorias cierran en los próximos siete días?

> `$atallo` Guíame tras un nacimiento y revisa los próximos plazos de BS403B en Radar.

**MCP.** Importa la extensión en un cliente compatible o conecta el servidor local de solo lectura por `stdio`. Para usarlo con Codex desde la raíz del proyecto completo, elige el comando de tu sistema.

| Sistema | Comando |
| --- | --- |
| macOS o Linux | `codex mcp add atallo -- node "$PWD/mcp.mjs"` |
| PowerShell | `codex mcp add atallo -- node (Resolve-Path -LiteralPath .\mcp.mjs).Path` |

Comprueba la conexión con `codex mcp get atallo`. Hay **once herramientas** y tres plantillas para alquiler, plazos y nacimiento. Si el cliente admite plantillas, elige `lang=es` para castellano. El servidor lee la copia local. No abre puertos ni envía solicitudes.

[Instalación y ejemplos](.agents/skills/atallo/references/uso.md) · [Herramientas y parámetros](docs/referencia.md#herramientas-mcp)

<a name="quick-start"></a>
<a name="cli-reference"></a>

## Uso en la terminal

Necesitas **Node.js 22 o 24**. Descomprime el proyecto y abre una terminal donde esté `atallo.mjs`. También puedes clonarlo con `git clone https://github.com/ej3mpl0/atallo-cli.git` y entrar con `cd atallo-cli`.

```sh
node atallo.mjs orientar "Alquilo una habitación" --es
node atallo.mjs comparar VI482H VI482E --es
node atallo.mjs ayudas --es --interactivo
node atallo.mjs recorrido nacimiento --es --txt
node atallo.mjs web --es --puerto=4198 --abrir
```

Si el navegador no se abre, sigue el enlace de `127.0.0.1` que muestra la terminal. Para detener el servidor, pulsa **Ctrl+C**. Usa `--es` para castellano. El idioma predeterminado es el gallego.

<details>
<summary>Más comandos, formularios y documentos</summary>

| Tarea | Comando |
| --- | --- |
| Buscar por palabras | `node atallo.mjs buscar "licencia de pesca" --es` |
| Seguir códigos desde la terminal | `node atallo.mjs radar seguir VI406M BS427A --es` |
| Ver novedades desde la última revisión | `node atallo.mjs radar --cambios --es` |
| Ver y marcar un paso | `node atallo.mjs radar progreso VI406M --paso=1 --es` |
| Consultar una ficha | `node atallo.mjs ficha MT806A --es` |
| Abrir una lista de pasos vinculada a la terminal | `node atallo.mjs tramitar PE405A --abrir --es` |
| Preparar una solicitud genérica si no hay trámite específico | `node atallo.mjs preparar PR004A --es` |
| Consultar los primeros cinco códigos en JSON | `node atallo.mjs catalogo --limite=5 --es --json` |
| Ver las opciones disponibles | `node atallo.mjs --help --es` |

Los formularios compatibles permiten preparar un PDF. Comprueba el modelo, la edición y los anexos antes de firmar. Un borrador o una simulación no acredita la presentación.

[Guía de formularios y PDF](docs/referencia.md#formularios-y-pdf) · [Comandos y sesiones locales](docs/referencia.md#terminal-y-sesiones)

</details>

<a name="deadlines-and-history"></a>

## Plazos e historial

El [calendario](https://atallo.jairoms.dev/?vista=calendario#es) usa la hora de Madrid. La vista semanal incluye hoy y los seis días siguientes. Si una fecha cambia, vuelve a descargar el archivo. En [Cambios](https://atallo.jairoms.dev/?vista=cambios#es) puedes revisar altas, bajas y modificaciones.

**Solo mi radar** filtra las fechas y los cambios. También puedes suscribirte a un tema público desde el calendario (`.ics`) o el historial (Atom). Tu lector decide cuándo consultar la suscripción. Los recordatorios personales solo se incluyen en las descargas que los seleccionan.

```sh
node atallo.mjs calendario --dias=7 --tipo=cierre --es --ics > cierres.ics
node atallo.mjs calendario --radar --ics --alarma=3 --es > radar.ics
node atallo.mjs cambios --codigos=VI406M,BS427A --desde=2026-12-27 --es --json
node atallo.mjs archivo "formación" --es
```

<a name="offline-use"></a>
<a name="catalogue-updates"></a>

## Datos y privacidad

- **Actualizar.** La web comprueba el catálogo automáticamente. Para actualizar la copia local, usa `node atallo.mjs actualizar --es`. Las actualizaciones y la consulta de requisitos en línea necesitan Python 3.9 o posterior e Internet.
- **Sin conexión.** En macOS o Linux, ejecuta `ATALLO_OFFLINE=1 node atallo.mjs web --es`. En PowerShell, define `$env:ATALLO_OFFLINE='1'` antes de ejecutar `node atallo.mjs web --es`. Después, usa `Remove-Item Env:ATALLO_OFFLINE`.
- **Privacidad.** El perfil opcional se borra al cerrar o recargar la pestaña. Los archivos descargados, el portapapeles y el historial de la terminal pueden conservar datos. No compartas el enlace privado de la terminal.
- **Seguimiento.** El estado lo marcas tú. Atallo no entra en tu expediente ni envía alertas en segundo plano. La terminal guarda su propio radar en `.atallo/radar.json`. El navegador solo lo conserva entre sesiones si tú lo activas. Ambos se pueden borrar [por separado](docs/radar.md#privacidad-y-borrado).

<a name="developer-reference"></a>
<a name="sources-and-credits"></a>

## Fuentes y colaboración

Atallo adapta los [datos abiertos de la Xunta de Galicia](https://abertos.xunta.gal/catalogo/administracion-publica/-/dataset/0035/guia-procedementos-servizos-xunta-galicia). Los datos adaptados se distribuyen bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

Los [iconos de la interfaz](web/lunicons.mjs) son de [Lunicons](https://lunicons.app) y quedan fuera de la licencia de Atallo. Puedes usarlos como parte de este proyecto y sus bifurcaciones. Para otros usos necesitas una [licencia de Lunicons](https://lunicons.app/license).

[Guía rápida](docs/guia.md#atallo-en-dos-minutos) · [Referencia técnica, pruebas y licencias](docs/referencia.md) · [Wiki](https://github.com/ej3mpl0/atallo-cli/wiki)

**¿Te llevó a otro trámite?** [Cuéntanos qué buscabas y qué esperabas encontrar](https://github.com/ej3mpl0/atallo-cli/issues/new?template=busqueda.yml). Usa un ejemplo ficticio. Las incidencias son públicas.
