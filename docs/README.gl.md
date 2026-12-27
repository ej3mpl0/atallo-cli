# <img src="../web/marca.svg" width="38" alt=""> Atallo

**Atopa o trámite que precisas en Galicia.** Conta a túa situación, compara as opcións e prepara os documentos antes de ir á sede oficial.

**[Abrir Atallo](https://atallo-cli.vercel.app/)** · [Descargas 1.1.0](#descargas) · [Skill e MCP](#skill-para-codex-e-servidor-mcp) · [Terminal](#uso-no-terminal) · [Ler en castelán](../README.md)

[![Portada de Atallo en galego co buscador e accesos á pesca, ao alugueiro, á familia numerosa e aos peches en sete días](atallo-gl.jpg)](https://atallo-cli.vercel.app/)

## Proba cunha pregunta

**«Alugo unha habitación. Que axuda miro?»** Abre [as axudas ao alugueiro](https://atallo-cli.vercel.app/?vista=alugueiro) e preme **Comparar opcións**. Mira que convocatoria menciona as habitacións e cal esixe unha axuda anterior. Entra nunha opción e preme **Que preciso?** para preparar a documentación.

| Se precisas… | Proba isto |
| --- | --- |
| Saber que prazos rematan | [Peches en 7 días](https://atallo-cli.vercel.app/?vista=peches) permite filtrar e descargar as datas en `.ics`. |
| Orientarte tras un nacemento | Escribe «Acabo de ter unha filla» para distinguir a axuda da Xunta, a prestación e o certificado. |
| Corrixir unha solicitude | Escribe «Pedíronme emendar unha solicitude». O prazo individual figura na notificación. |
| Sacar unha licenza de pesca | Escribe «Quero pescar» e escolle entre río e mar. Tamén podes buscar por código, como `PE405A`. |

A web funciona en galego e castelán sen instalar nada. O buscador, o terminal e as ferramentas para asistentes usan as mesmas regras locais. Para buscar non precisas unha clave de API.

> [!IMPORTANT]
> Atallo é unha guía independente. Confirma os requisitos, o prazo e a dispoñibilidade na [sede da Xunta](https://sede.xunta.gal/gl/). Presenta a solicitude pola canle oficial e garda o xustificante. **Evita os datos persoais, os contrasinais e os códigos de acceso nas consultas.**

## Descargas

[Versión 1.1.0](https://github.com/ej3mpl0/atallo-cli/releases/tag/v1.1.0) · [Sumas SHA-256 da Skill, da extensión e da demo](https://atallo-cli.vercel.app/descargas/v1.1.0/SHA256SUMS.txt)

| Descarga | Para que serve |
| --- | --- |
| [Skill para Codex (.zip)](https://atallo-cli.vercel.app/descargas/v1.1.0/atallo-skill.zip) | Consultar Atallo desde outro proxecto, mesmo sen configurar MCP. |
| [Extensión MCP (.mcpb)](https://atallo-cli.vercel.app/descargas/v1.1.0/atallo.mcpb) | Conectar un cliente compatible con MCPB. O paquete distribúese **sen asinar**. |
| [Demo interactiva (.html)](https://atallo-cli.vercel.app/descargas/v1.1.0/atallo-demo.html) | Abrir exemplos gardados, copiar preguntas e ver respostas do MCP sen instalar nada. |
| [Proxecto completo (.zip)](https://github.com/ej3mpl0/atallo-cli/archive/refs/tags/v1.1.0.zip) | Usar o terminal, a web local e o servidor MCP cun catálogo actualizable. |

A Skill e a extensión inclúen unha copia fixa do catálogo do 27 de decembro de 2026. Para consultar datos máis recentes, usa a web ou actualiza o proxecto completo.

## Skill para Codex e servidor MCP

**Skill.** Descomprime o ZIP en `.agents/skills/` do teu proxecto. Comproba que existe `.agents/skills/atallo/SKILL.md` e abre unha sesión nova de Codex. Se clonaches este repositorio, a [Skill](../.agents/skills/atallo/SKILL.md) xa está incluída.

> `$atallo` Alugo unha habitación en Galicia. Compara as axudas e inclúe as ligazóns ás fichas oficiais.

> `$atallo` Que convocatorias pechan nos vindeiros sete días?

**MCP.** Importa a extensión nun cliente compatible ou conecta o servidor local de só lectura por `stdio`. Para usalo con Codex desde a raíz do proxecto completo, escolle o comando do teu sistema.

| Sistema | Comando |
| --- | --- |
| macOS ou Linux | `codex mcp add atallo -- node "$PWD/mcp.mjs"` |
| PowerShell | `codex mcp add atallo -- node (Resolve-Path -LiteralPath .\mcp.mjs).Path` |

Comproba a conexión con `codex mcp get atallo`. Hai **oito ferramentas** e tres modelos para o alugueiro, os prazos e o nacemento. Se o cliente admite modelos, o galego é o idioma predeterminado. O servidor le a copia local. Non abre portos nin envía solicitudes.

[Instalación e exemplos](../.agents/skills/atallo/references/uso.md) · [Ferramentas e parámetros en castelán](referencia.md#herramientas-mcp)

## Uso no terminal

Precisas **Node.js 22 ou 24**. Descomprime o proxecto e abre un terminal onde estea `atallo.mjs`. Tamén podes clonalo con `git clone https://github.com/ej3mpl0/atallo-cli.git` e entrar con `cd atallo-cli`.

```sh
node atallo.mjs orientar "Alugo unha habitación"
node atallo.mjs comparar VI482H VI482E
node atallo.mjs web --abrir
```

Se o navegador non se abre, segue a ligazón de `127.0.0.1` que amosa o terminal. Para deter o servidor, preme **Ctrl+C**. O idioma predeterminado é o galego. Usa `--es` para castelán.

<details>
<summary>Máis comandos, formularios e documentos</summary>

| Tarefa | Comando |
| --- | --- |
| Buscar por palabras | `node atallo.mjs buscar "licenza de pesca"` |
| Consultar unha ficha | `node atallo.mjs ficha MT806A` |
| Abrir unha lista de pasos vinculada ao terminal | `node atallo.mjs tramitar PE405A --abrir` |
| Preparar unha solicitude xenérica se non hai trámite específico | `node atallo.mjs preparar PR004A` |
| Consultar os primeiros cinco códigos en JSON | `node atallo.mjs catalogo --limite=5 --json` |
| Ver as opcións dispoñibles | `node atallo.mjs --help` |

Os formularios compatibles permiten preparar un PDF. Comproba o modelo, a edición e os anexos antes de asinar. Un borrador ou unha simulación non acredita a presentación.

[Guía de formularios e PDF en castelán](referencia.md#formularios-y-pdf) · [Comandos e sesións locais](referencia.md#terminal-y-sesiones)

</details>

## Prazos e historial

O [calendario](https://atallo-cli.vercel.app/?vista=calendario) usa a hora de Madrid. A vista semanal inclúe hoxe e os seis días seguintes. Se cambia unha data, volve descargar o ficheiro. En [Cambios](https://atallo-cli.vercel.app/?vista=cambios) podes revisar altas, baixas e modificacións.

```sh
node atallo.mjs calendario --dias=7 --tipo=peche --ics > peches.ics
node atallo.mjs cambios --json
node atallo.mjs arquivo "formación"
```

## Datos e privacidade

- **Actualizar.** A web comproba o catálogo automaticamente. Para actualizar a copia local, usa `node atallo.mjs actualizar`. As actualizacións e a consulta de requisitos en liña precisan Python 3.9 ou posterior e Internet.
- **Sen conexión.** En macOS ou Linux, executa `ATALLO_OFFLINE=1 node atallo.mjs web`. En PowerShell, define `$env:ATALLO_OFFLINE='1'` antes de executar `node atallo.mjs web`. Despois, usa `Remove-Item Env:ATALLO_OFFLINE`.
- **Privacidade.** O perfil opcional bórrase ao pechar ou recargar a lapela. Os ficheiros descargados, o portapapeis e o historial do terminal poden conservar datos. Non compartas a ligazón privada do terminal.

## Fontes e colaboración

Atallo adapta os [datos abertos da Xunta de Galicia](https://abertos.xunta.gal/catalogo/administracion-publica/-/dataset/0035/guia-procedementos-servizos-xunta-galicia). Os datos adaptados distribúense baixo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

[Guía rápida](guia.md) · [Referencia técnica, probas e licenzas en castelán](referencia.md) · [Wiki](https://github.com/ej3mpl0/atallo-cli/wiki)

**Levoute a outro trámite?** [Cóntanos que buscabas e que agardabas atopar](https://github.com/ej3mpl0/atallo-cli/issues/new?template=busqueda.yml). Usa un exemplo ficticio. As incidencias son públicas.
