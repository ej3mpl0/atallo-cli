# Atallo en dous minutos

[Abrir en galego](https://atallo-cli.vercel.app/) · [Abrir en castellano](https://atallo-cli.vercel.app/#es) · [Guía en castellano](#atallo-en-dos-minutos) · [Skill e MCP](#atallo-con-un-asistente)

Atallo é unha guía independente para atopar trámites de Galicia. Na web podes consultar o catálogo sen instalar nada. Usa palabras sinxelas. Deixa os datos persoais, os contrasinais e os códigos SMS fóra da busca.

## Quero alugar unha habitación

1. Escolle **Axudas ao alugueiro**. Se hai varias opcións, preme **Comparar opcións**. Le se cada convocatoria serve para unha vivenda ou unha habitación e se está destinada a novas solicitudes ou a renovacións.
2. Abre a opción que queres revisar. Comproba o prazo, a hora e os avisos. Un prazo anunciado pode cambiar e o crédito pode esgotarse antes do peche.
3. En **Que preciso?** revisa a lista de preparación. Abre a ficha oficial para confirmar todos os requisitos, os documentos e a canle de presentación.
4. **Copiar ligazón á guía** copia só o código público e o idioma. Ao abrir a ligazón poderá aparecer a edición máis recente dese código. Para citar unha convocatoria concreta, comparte a ficha oficial coa súa edición.

## Que axudas podo solicitar?

Escolle os ámbitos que che interesen. Podes saltar preguntas e volver atrás. Cada proposta indica por que aparece e que che falta confirmar. A administración comproba os requisitos. Compara o prazo xeral da convocatoria co prazo persoal, por exemplo, despois dun nacemento.

En **Percorridos guiados** escolle vivenda, nacemento, desemprego ou dependencia. Marca as xestións e os pasos que queiras preparar. Podes descargar a lista ou as datas, e premer **Seguir selección**.

## Quero seguir unha solicitude

En **Radar → O meu progreso** marca o estado e anota unha data. Se xa presentaches a solicitude, utiliza a ligazón á sede para consultar o expediente. Atallo non accede á túa conta. Activa **Lembrar neste navegador** só nun equipo de confianza. En **Con cambios** revisa as diferenzas e preme **Marcar como revisado** cando comprobes a fonte oficial.

## Quero revisar os prazos cada semana

Entra en **Peches en 7 días**. A listaxe inclúe hoxe e os seis días seguintes, en hora de Madrid. Filtra por código ou por palabras do título. **Descargar .ics** garda as datas da selección. Se cambia o prazo, volve comprobar a sede e actualiza a túa axenda. O ficheiro é unha copia fixa.

Para recibir actualizacións, escolle un tema no calendario e engade a ligazón á túa aplicación. En **Cambios** podes copiar a ligazón para un lector Atom. As subscricións públicas deixan fóra a selección do Radar e os recordatorios persoais.

## Atallo en dos minutos

[Abre la web en castellano](https://atallo-cli.vercel.app/#es). Puedes empezar con una frase corta. Evita incluir datos personales, números de expediente o credenciales.

| Necesidad | Qué escribir | Qué comprobar |
| --- | --- | --- |
| Alquilo una habitación | `Alquilo una habitación. ¿Qué ayuda miro?` | Compara vivienda y habitación, solicitud inicial y renovación. Abre la ficha oficial antes de contar con la ayuda. |
| Acabo de tener un bebé | `Mi hijo acaba de nacer` | Distingue la Tarxeta Benvida, la prestación de la Seguridad Social y el certificado del Registro Civil. El plazo individual de la ayuda puede acabar antes del cierre general. |
| Quiero presentar documentos en persona | `Cita previa en la Xunta` | Selecciona la oficina y el servicio desde el 012. Guarda la confirmación de la cita y comprueba el plazo del trámite. |
| Me piden un documento que falta | `Subsanar una solicitud` | Sigue el requerimiento de tu expediente y su plazo individual. Conserva el justificante. |
| Me he quedado en paro | `Me he quedado en paro` | Emprego Galicia gestiona la demanda. El SEPE publica la información sobre prestaciones y subsidios. |
| Quiero revisar los plazos | Botón **Cierres en 7 días** | Incluye hoy y los seis días siguientes en Madrid. Filtra por título o código y descarga la selección en `.ics`. |
| Quiero ver solo convocatorias de ayudas | `¿Qué ayudas abren mañana?` | El calendario activa el filtro de ayudas y subvenciones. Puedes cambiar el día por los próximos 7 o 30 días o lo que queda de mes. |
| Quiero saber qué podría solicitar | `¿Qué ayudas puedo solicitar?` | Elige ámbitos, contesta lo que sepas y abre las fuentes de las opciones que te interesen. |
| Necesito ordenar varias gestiones | `Recorrido de nacimiento` | Selecciona los trámites, marca pasos y descarga una lista. |
| Quiero recordar cuándo actuar | `Mi radar` | Pulsa **Seguir** junto a una ficha. En **Mi progreso** anota un recordatorio. El estado lo indicas tú. |

[Ejemplo de Radar, recorridos y suscripciones](radar.md)

**Copiar enlace a la guía** comparte el código y el idioma. Puede abrir una edición más reciente. Para que otra persona vea exactamente la misma convocatoria, copia la URL de la ficha oficial. Los enlaces privados que genera `tramitar` sirven para una sesión con tu terminal y deben permanecer en tu equipo.

Atallo ayuda a preparar una solicitud. La administración determina si cumples los requisitos. Completa la identificación, la firma y la presentación en el canal admitido. Conserva el justificante.

## Probar esta versión en local

Las funciones disponibles en la web pública dependen de la versión desplegada. En esta versión, con Node.js 22 o 24, descomprime el proyecto y abre una terminal donde esté `atallo.mjs`.

```sh
node atallo.mjs web --es --puerto=4198
```

Abre la dirección `127.0.0.1` que muestra la terminal. Añade la ruta a continuación del puerto. Puedes quitar `#es` para leer en gallego.

| Para abrir | Ruta |
| --- | --- |
| Ayudas al alquiler | `/?vista=alugueiro#es` |
| Cuestionario de ayudas | `/?vista=axudas#es` |
| Recorridos guiados | `/?vista=percorridos#es` |
| Una situación concreta | `/?vista=vivenda#es`, `/?vista=nacemento#es`, `/?vista=desemprego#es` o `/?vista=dependencia#es` |
| Mi radar | `/?vista=radar#es` |
| Calendario y cambios | `/?vista=calendario#es` o `/?vista=cambios#es` |
| Cierres en siete días | `/?vista=peches#es` |
| Aperturas de ayudas en 30 días | `/?vista=aperturas-trinta-axudas#es` |
| Una subsanación | `/?chat=EMENDA#es` |
| Título de familia numerosa | `/?chat=BS423A#es` |

Si prefieres la terminal, prueba estas consultas desde la misma carpeta.

```sh
node atallo.mjs orientar "Axudas ao alugueiro"
node atallo.mjs comparar PR212A PR212D --es
node atallo.mjs axudas --interactivo
node atallo.mjs recorrido nacimiento --es --txt
node atallo.mjs radar --es
node atallo.mjs calendario --dias=7 --tipo=cierre --es
node atallo.mjs calendario --dias=7 --tipo=peche --ics > peches.ics
```

`orientar`, `comparar`, `ayudas`, `recorridos` y `radar` usan la copia local. Otros comandos pueden actualizarla automáticamente. Para pedir una comprobación manual, usa `node atallo.mjs actualizar` con Python 3.9 o posterior e Internet. Consulta las [opciones sin conexión](../README.md#datos-y-privacidad).

## Atallo con un asistente

En [MCP y Skill](https://atallo-cli.vercel.app/?vista=agentes#es) puedes elegir la descarga que necesitas. La [versión 1.2.0](https://github.com/ej3mpl0/atallo-cli/tree/v1.2.0) también incluye el proyecto completo con el servidor `mcp.mjs` para clientes que usan `stdio`. [Comprueba las sumas SHA-256](https://atallo-cli.vercel.app/descargas/v1.2.0/SHA256SUMS.txt) antes de instalar.

Para enseñar los tres ejemplos sin configurar un asistente, abre `atallo-demo.html` de la descarga de demostración en un navegador. Puedes elegir idioma, abrir varias fichas, copiar la pregunta para la Skill y ver las respuestas JSON. Los datos se guardaron al generar el archivo. Para crear una nueva muestra con la copia disponible, ejecuta `node scripts/demo-mcp.mjs nueva-muestra.html` desde el proyecto. El archivo de destino debe ser nuevo.

Con el repositorio abierto en Codex, la Skill está en `.agents/skills/atallo/`. Para usarla en otro proyecto, extrae el ZIP portátil en su carpeta `.agents/skills/`. Incluye las herramientas locales y una copia fija de los datos. Mantén juntos `SKILL.md`, `agents/`, `assets/`, `scripts/` y `references/`. Requiere Node.js 22 o 24. Puedes usarla sin configurar MCP.

> $atallo Quero alugar unha habitación. Compara as opcións de alugueiro que admita a convocatoria e enlaza as fichas oficiais.

> $atallo ¿Qué cierra en los próximos siete días? Incluye los códigos, las fechas de Madrid y las fuentes. Avísame si la copia necesita actualizarse.

Si el cliente de escritorio admite MCP Bundles, también puedes importar `atallo.mcpb`. El paquete contiene el servidor de solo lectura y una copia fija. Esta compilación está sin firmar. Para comprobar la instalación o usar un servidor actualizable por `stdio`, sigue la [guía paso a paso](../.agents/skills/atallo/references/uso.md).

Algunos clientes permiten elegir plantillas MCP. Prueba `atallo_alugueiro`, `atallo_peches` o `atallo_nacemento`. Indica `lang` igual a `es` para castellano u omítelo para gallego.

También puedes preguntar «¿Qué ayudas puedo solicitar?», «Guíame para renovar la demanda de empleo» o «Revisa los plazos y cambios de VI482E en Radar». El asistente puede guiarte pregunta a pregunta. Para mantener las respuestas en tu dispositivo, usa el cuestionario web. El asistente solo puede consultar información pública de los códigos que indiques.

Si tu asistente usa un servicio en la nube, el proveedor puede recibir lo que escribas en el chat. Formula preguntas públicas y guarda tus documentos en privado.
