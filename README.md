# Atallo · Trámites en Galicia

Consulta procedimientos en castellano o gallego y prepara los pasos para continuar en la sede competente. Es un prototipo independiente. Utiliza reglas de búsqueda y una copia local del catálogo, sin claves de API ni cuenta propia. No envía solicitudes, firma documentos ni accede a expedientes.

## Primer uso

Necesitas Node.js 20 o posterior y acceso al repositorio privado. No hay que instalar dependencias. Si [descargas el ZIP](https://github.com/ej3mpl0/atallo-cli/archive/refs/heads/main.zip), descomprímelo y abre en la terminal la carpeta que contiene `atallo.mjs`. También puedes clonar el proyecto con Git.

```sh
git clone https://github.com/ej3mpl0/atallo-cli.git
cd atallo-cli
```

Comprueba que Node está disponible con `node --version`. Prueba la búsqueda y el vínculo con la web local con estos comandos.

```sh
node atallo.mjs buscar "Quero renovar o título de familia numerosa" --gl
node atallo.mjs tramitar BS423A --abrir
```

La segunda orden inicia una web privada en tu equipo e intenta abrirla en tu navegador. Si no se abre, usa la URL de la terminal antes de dos minutos. Marca pasos para ver el contador en la terminal. **Iniciar en la sede** lleva al servicio de la Xunta. Revisa allí los requisitos, completa el formulario y, si procede, identifícate, firma y guarda el justificante. Vuelve a la terminal y pulsa Ctrl+C para apagar la web local.

## Más ejemplos

```sh
node atallo.mjs web --abrir
node atallo.mjs web --puerto=8080
node atallo.mjs buscar "Licencia de pesca" --limite=5
node atallo.mjs buscar "axudas ao alugueiro" --gl --json
node atallo.mjs ficha MT806A
node atallo.mjs preparar PR004A > borrador.txt
node atallo.mjs abrir BS423A
node atallo.mjs catalogo --limite=2000 --json
node atallo.mjs actualizar
node --test
node comparar.mjs
```

- **web** arranca el buscador y su API local. **tramitar** añade el vínculo de progreso para una sola lista. **abrir** abre la ficha de información sin iniciar sesión. No uses un servidor de archivos ni abras el HTML directamente.
- **buscar** devuelve las coincidencias mejor clasificadas. Si hay una inequívoca, muestra el detalle. **ficha** y **preparar** toman un código. Los identificadores como ALQUILER, PADRON, EXPEDIENTES y VIDA son accesos informativos de Atallo. Los códigos de la Xunta tienen seis caracteres, como BS423A.
- **PR004A** solo procede para escritos dirigidos a la Xunta sin modelo o cauce específico. La web permite redactar el texto para copiarlo luego en la sede. Al salir de la ficha se borra. La descarga es una nota de preparación, sin efecto registral.
- **actualizar** requiere Python 3.9 o posterior y conexión a internet. Descarga los RDF oficiales en ambos idiomas, valida códigos y enlaces y reemplaza la copia local si ambas versiones son consistentes. Reinicia el servidor para leerla. Las guías redactadas en `web/guias.json` y la edición alojada se actualizan por separado. Tras cambiar de convocatoria, revisa las guías particulares antes de difundirlas.
- **Pruebas**. `node --test` ejecuta pruebas funcionales y de sesión. `node comparar.mjs` mide las dos búsquedas en la muestra sintética de `consultas.json`. La prueba evalúa códigos sugeridos, no elegibilidad, vigencia o presentación. La muestra se usó para ajustar el motor y no es una validación independiente final.

## Qué se comparte

La web alojada hace la búsqueda en el navegador. El botón Terminal permite descargar la edición local. El CLI y ambas webs usan el mismo motor. El servidor de `tramitar` solo escucha en 127.0.0.1. El enlace contiene un secreto de un solo uso, válido dos minutos. No lo compartas. El navegador lo canjea y borra el fragmento. La sesión local usa una cookie HttpOnly, SameSite=Strict, dura 20 minutos y se puede desvincular. Guarda en memoria el código y los pasos marcados. No recibe el texto del borrador. El proceso acepta consultas al buscador local. El navegador solo sale a otros servicios al seguir un enlace.

Evita escribir datos personales en las búsquedas o la terminal, que puede conservar el historial. No introduzcas DNI, claves, SMS ni documentos. Las credenciales y la sesión oficial pertenecen al servicio de destino. El enlace de Atallo no concede derechos de representación. Si el servicio de destino devuelve un error, abre **Ficha oficial** y comprueba la convocatoria y el canal disponibles.

El servidor local usa HTTP de bucle local para un solo usuario en un equipo de confianza. No lo expongas en red. No incluye un servidor multiusuario, gestión de identidades de la Xunta ni delegación. Para integrar una operación de terceros haría falta una interfaz autorizada por el organismo y un entorno de pruebas.

## Contrato de la API local

Usa peticiones POST JSON desde el origen del servidor local, con el mismo host y puerto. La interfaz nunca ejecuta comandos de sistema enviados por el cliente.

| Ruta | Cuerpo | Resultado |
| --- | --- | --- |
| `/api/buscar` | `{"q":"licencia de pesca","lang":"es"}` | Resultados. Con q vacío, catálogo de la Xunta |
| `/api/vincular` | `{"code":"…"}` | Canje único y sesión limitada a la lista |
| `/api/estado` | `{}` | Código, idioma y casillas de la sesión |
| `/api/progreso` | `{"id":"BS423A","checks":[true,false,false,false]}` | Estado actualizado |
| `/api/cerrar` | `{}` | Revocación de la sesión |

## Cobertura y atribución

Copia de **14/12/2026** con 1.071 fichas y 962 enlaces de inicio identificados en el RDF por código, año y publicación. La presencia de un enlace no prueba que exista plazo abierto, que el usuario cumpla las condiciones o que el destino siga operativo. Si el catálogo incluye una fecha de fin ya pasada, se oculta el enlace de inicio. Hay pasos específicos en una selección de fichas y una lista de preparación general para el resto. El catálogo no contiene todos los servicios de ayuntamientos y del Estado. Las derivaciones externas son orientativas.

- [Xunta de Galicia · Guía de procedimientos y servicios](https://abertos.xunta.gal/catalogo/administracion-publica/-/dataset/0035/guia-procedementos-servizos-xunta-galicia). RDF en [gallego](https://www.xunta.gal/eservizos/-/rdf/) y [castellano](https://www.xunta.gal/es/eservizos/-/rdf/). Se han seleccionado, combinado y normalizado los datos para JSON. Los datos adaptados se distribuyen bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- [Presentación oficial](https://sede.xunta.gal/es/como-podo/presentar-unha-solicitude) y [autorizaciones de Mi sede](https://sede.xunta.gal/es/como-podo/crear-autorizacion). Cada guía enlaza su fuente.
- DM Sans y Source Serif 4 bajo SIL Open Font License. Consulta los dos ficheros OFL del directorio web.

## Desde una pregunta

También puedes usar `node atallo.mjs tramitar "Quiero una licencia de pesca" --abrir`. La terminal te preguntará si te interesa río o mar antes de vincular la web. Con `--json` solo se consultan datos y opciones, sin abrir el navegador.
