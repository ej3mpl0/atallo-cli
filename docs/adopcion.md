# Conseguir los primeros usos repetidos de Atallo

**Propuesta para 14 días.** Empezaría por las ayudas al alquiler y ofrecería los cierres de los próximos siete días como motivo para volver. La primera prueba puede hacerse con una asociación vecinal, una oficina de información juvenil o una biblioteca de Galicia que ya reciba preguntas sobre vivienda. La web es la entrada para la ciudadanía. La Skill y el MCP sirven a quienes repiten consultas y preparan respuestas para otras personas.

**La promesa que probaría** es «Encuentra qué convocatoria revisar, qué preparar y dónde comprobar el plazo». Una respuesta útil debe acabar en un siguiente paso verificable y una fuente oficial.

## Qué sabemos

El 26 de diciembre de 2026, la [API pública de la versión 1.0.0](https://api.github.com/repos/ej3mpl0/atallo-cli/releases/tags/v1.0.0) mostraba **3 descargas** de `atallo-cli-v1.0.0.zip`. El contador incluye descargas repetidas y automáticas y excluye las visitas a la web. El [repositorio](https://api.github.com/repos/ej3mpl0/atallo-cli) enlazaba la web y carecía de descripción y temas. Estos valores pueden cambiar.

Para que sea más fácil encontrar el proyecto, propongo esta descripción para GitHub.

> Busca trámites y ayudas de Galicia, compara plazos y prepara documentos en gallego y castellano. Web, CLI, servidor MCP local y Skill. Guía independiente.

Los temas que probaría son `galicia`, `galego`, `civic-tech`, `open-data`, `govtech`, `cli`, `mcp-server` y `agent-skills`. Para la vista previa social puede usarse la [captura de la web](../web/portada.png). Antes de invitar a reutilizar el código, conviene decidir su licencia. La licencia CC BY-SA 4.0 de los datos adaptados figura en los créditos. GitHub no detectaba una licencia general del código en la fecha de consulta.

En la revisión `e599f25`, «ayudas al alquiler» abría directamente una orientación del IGVS. La copia del 26 de diciembre de 2026 contenía cuatro trámites distintos relacionados con el alquiler. La nueva versión permite distinguirlos antes de abrir una ficha.

| Pregunta de ejemplo | Qué debería poder distinguir la persona |
| --- | --- |
| Alquilo una habitación. ¿Qué línea reviso? | La [ayuda general, VI482H](https://sede.xunta.gal/es/detalle-procedemento?codtram=VI482H&ano=2026&numPubAno=1) y la [línea de emancipación, VI482E](https://sede.xunta.gal/es/detalle-procedemento?codtram=VI482E&ano=2026&numPubAno=1). La segunda contempla habitaciones y exige comprobar edad y otras condiciones. |
| Ya tengo una ayuda del plan anterior | La [renovación VI483B](https://sede.xunta.gal/es/detalle-procedemento?codtram=VI483B&ano=2023&numPubAno=1) exige revisar la concesión previa y la anualidad. |
| Me piden un informe de servicios sociales | La ficha del [bono de alquiler social VI482F](https://sede.xunta.gal/es/detalle-procedemento?codtram=VI482F&ano=2026&numPubAno=1) distingue situaciones y plazos propios. |

Estas referencias corresponden a ediciones concretas. Antes de difundirlas, comprueba los avisos del [IGVS](https://igvs.xunta.gal/es/ayudas?categoria%5B1%5D=1&prazo=All) y de la sede. La disponibilidad de fondos puede cambiar. Si las convocatorias han terminado, cambia el caso del piloto por una gestión vigente y verifica el resultado esperado.

En la [muestra de 52 consultas](../consultas.json), el buscador de `e599f25` acertó 30 y el nuevo 52 con el mismo catálogo. La muestra original de 26 ya se resolvía completa. Añadimos otras 26 para reproducir problemas cotidianos y ajustar reglas. Se midió si aparecían primero los códigos esperados, se conservaban las alternativas o se evitaba un resultado equivocado. Dos preguntas sobre un nacimiento sin más contexto requieren ofrecer las tres gestiones posibles de la muestra. **Estos resultados describen la muestra de desarrollo. Falta medir utilidad, comprensión y repetición con personas reales.**

Para repetir la comparación, prepara una copia de `e599f25` y otra con los cambios. Usa en ambas los archivos `consultas.json` y `comparar.mjs` de la nueva versión y conserva el mismo `web/catalogo.json` de la revisión original. Ejecuta `node comparar.mjs` en las dos y compara la cifra de la columna «Atallo». La otra columna evalúa una búsqueda básica por título y código.

## Días 1 y 2 · Preparar una versión comprobable

- Revisar y publicar los cambios cuando se aprueben. Probar desde un móvil sin sesión abierta que la web desplegada muestra **Comparar opciones** y permite llegar a la fuente oficial. Confirmar que al copiar una guía solo viajan su código y el idioma.
- Preparar tres descargas en la misma versión de GitHub. Ofrecer el proyecto completo, el ZIP portátil generado con `python3 -B scripts/empaquetar_skill.py` y la extensión de escritorio generada añadiendo `--mcpb`. Mantener el fichero de sumas SHA-256 de la versión anterior como práctica de verificación, con sumas nuevas para estos archivos. Indicar la fecha del catálogo, el requisito de Node.js 22 o 24 y que la extensión carece de firma. Las copias portátiles son fijas. Para equipos de uso diario conviene el repositorio actualizable.
- Comprobar la instalación desde una carpeta limpia y revisar `node --test`, `python3 -B -m unittest discover -s scripts` y `node comparar.mjs`. La [guía de uso](guia.md) recoge los pasos.
- Para enseñar la integración en una reunión, genera `atallo-demo.html` con `node scripts/demo-mcp.mjs` después de actualizar los datos. Permite mostrar las consultas y las respuestas del MCP sin instalar un asistente. Indica la fecha de la muestra y reserva las pruebas de uso para la aplicación real.
- Verificar las rutas de la tabla en el dominio publicado. Si una todavía abre la portada, usar el buscador y aplazar el envío del enlace directo.

| Destino | Ruta que añadir al dominio de Atallo tras el despliegue |
| --- | --- |
| Comparar alquiler | `/?vista=alugueiro#es` |
| Revisar cierres | `/?vista=peches#es` |
| Responder a un requerimiento | `/?chat=EMENDA#es` |
| Versión en gallego | Usar la misma ruta sin `#es` |

## Días 3 a 7 · Observar diez búsquedas en móvil

Invita a diez personas a probar una tarea ficticia. Alterna gallego y castellano y empieza desde la portada. Seis pueden probar el alquiler de habitación, dos una renovación y dos la respuesta a una subsanación. Usa el enlace directo como segundo intento si se pierden y registra esa ayuda por separado.

**Guion en castellano**

> Imagina que tienes 28 años y alquilas una habitación en Galicia. Quieres saber qué ayuda mirar. Enséñame dónde comprobarías si cubre una habitación, cuándo se puede solicitar y qué tendrías que preparar. Para antes de identificarte.

**Guión en galego**

> Imaxina que tes 28 anos e alugas unha habitación en Galicia. Queres saber que axuda mirar. Amósame onde comprobarías se cobre unha habitación, cando se pode solicitar e que terías que preparar. Para antes de identificarte.

Para la renovación, da el supuesto de una concesión anterior del plan 2022–2025 y pide encontrar la ficha que debe revisar. Para la subsanación, la tarea es encontrar cómo responder al requerimiento dentro de un expediente abierto y dónde consultar el plazo individual.

**Criterio de éxito.** En 90 segundos y sin pistas, la persona señala la ficha o servicio correcto, explica qué comprobar y reconoce que aún debe completar la gestión en el canal oficial. Si la persona cree que Atallo le concedió la ayuda o que ya quedó presentada, registra el fallo aunque haya llegado al enlace.

Al terminar, pregunta «¿Qué palabra te hizo dudar?» y «¿Qué harías ahora?». No pidas casos personales ni grabes la pantalla. Anota solo recuentos, duración y categorías de fricción. Usa los primeros diez intentos para decidir dónde invertir.

| Tarea | Intentos | Éxitos sin ayuda en 90 s | Éxitos tras una pista | Confusión sobre plazo o presentación | Mediana de segundos |
| --- | ---: | ---: | ---: | ---: | ---: |
| Habitación | | | | | |
| Renovación | | | | | |
| Subsanación | | | | | |

## Días 8 a 14 · Comprobar si alguien vuelve

Ofrece la vista de cierres a cinco personas que ya orienten a otras. Invítalas a consultar una semana de plazos, exportar la selección en `.ics` y compartir una ficha pública. A los siete días, pregunta cuántas la usaron de nuevo por iniciativa propia y para qué tipo de gestión. El archivo de calendario es una instantánea y las fechas deben revisarse.

Con dos personas que ya utilicen un asistente, prueba también estas tres peticiones. Observa si pueden instalar la Skill, si el agente pide aclaración antes de elegir y si cita fuentes correctas. Compara los enlaces con las fichas que devuelve la CLI en la misma revisión. En clientes con menú de plantillas MCP, comprueba si encuentran `atallo_peches` sin saber el nombre de la herramienta.

1. `$atallo Quero pedir unha axuda ao alugueiro. Que opcións teño?`
2. `$atallo Compara las líneas general y de emancipación. ¿Dónde se menciona una habitación?`
3. `$atallo Que prazos pechan nos vindeiros sete días? Inclúe a hora de Madrid e as fontes.`

No guardes prompts, conversaciones, credenciales, contactos ni datos de expedientes. Basta con los totales de instalaciones, tareas correctas, enlaces incorrectos y segundos usos. Este piloto puede ejecutarse sin añadir seguimiento a la web.

## Umbrales de decisión propuestos

| Resultado observado | Qué haría después |
| --- | --- |
| Alguna falsa garantía de concesión, presentación o apertura | Corregir el mensaje o la regla antes de ampliar la difusión. Repetir el caso en los dos idiomas. |
| Menos de 7 éxitos autónomos de 10 intentos | Corregir primero el fallo más repetido. Convertirlo en una pregunta sintética y volver a probar con personas distintas. |
| Al menos 7 de 10 resuelven la tarea, pero menos de 3 de 5 orientadores vuelven | Revisar qué consultas repiten y si necesitan filtros por tema, una vista distinta o compartir la lista. |
| Al menos 7 de 10 resuelven y al menos 3 de 5 vuelven | Repetir el piloto en otro punto de atención. Añadir la siguiente gestión más solicitada, con fuente y fecha de revisión. |
| El asistente falla con una instalación limpia o cita un enlace incorrecto | Corregir el paquete o las instrucciones y verificar de nuevo antes de promocionar el MCP. |

Son umbrales de trabajo para una muestra pequeña. Para una segunda ronda, reserva consultas nuevas que no se usen al ajustar el buscador.

## Textos listos para adaptar tras verificar el despliegue

**Para una asociación o biblioteca**

> ¿Os llegan consultas sobre ayudas al alquiler? Estamos probando Atallo, una guía independiente en gallego y castellano. Permite distinguir varias convocatorias, revisar el plazo y llegar a la ficha oficial desde el móvil. Buscamos personas que quieran probar un ejemplo en dos minutos, sin iniciar sesión ni compartir datos personales. [Enlace a la vista de alquiler]

**Para compartir en galego**

> Alugas unha habitación e queres saber que axuda mirar? En Atallo podes comparar as opcións, ver os prazos e abrir a ficha oficial. É unha guía independente. Confirma sempre os requisitos na sede. [Ligazón á vista de alugueiro]

**Para una comunidad técnica**

> Atallo ofrece ocho herramientas MCP locales y tres plantillas en gallego y castellano para orientar consultas sobre trámites en Galicia. Prueba «¿Qué cierra en los próximos siete días?» o compara dos códigos de la Xunta. La versión incluye una Skill portátil y datos públicos. Funciona con Node.js 22 o 24 sin claves de API. [Enlace a la versión y a la fecha del catálogo]

La primera difusión debería llevar a la tarea concreta y, como apoyo, a la demo de 25 segundos. Reserva el enlace de GitHub para quien quiera instalar las herramientas o contribuir.
