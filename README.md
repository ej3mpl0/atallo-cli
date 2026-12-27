# <img src="web/marca.svg" width="38" alt=""> Atallo

**Que precisas tramitar?** Busca unha axuda, comproba o prazo e prepara os documentos. Continúa na sede oficial e garda o xustificante.

**[Abrir en galego](https://atallo-cli.vercel.app/)** · **[Abrir en castellano](https://atallo-cli.vercel.app/#es)** · [Guía rápida GL / ES](docs/guia.md) · [Skill y MCP](#agent-skill-and-mcp)

**[Atallo 1.1.0](https://github.com/ej3mpl0/atallo-cli/releases/tag/v1.1.0)** · [Skill para Codex (.zip)](https://github.com/ej3mpl0/atallo-cli/releases/download/v1.1.0/atallo-skill.zip) · [Extensión MCP (.mcpb)](https://github.com/ej3mpl0/atallo-cli/releases/download/v1.1.0/atallo.mcpb) · [Proxecto completo (.zip)](https://github.com/ej3mpl0/atallo-cli/releases/download/v1.1.0/atallo-cli-v1.1.0.zip)

Os paquetes inclúen unha copia fixa dos datos. A extensión vai sen asinar. [Instalación](.agents/skills/atallo/references/uso.md) · [Sumas SHA-256](https://github.com/ej3mpl0/atallo-cli/releases/download/v1.1.0/SHA256SUMS.txt)

| Proba en galego | Prueba en castellano |
| --- | --- |
| Que axudas ao alugueiro hai? | ¿Qué ayudas hay para pagar el alquiler? |
| Como renovo o título de familia numerosa? | ¿Cómo renuevo el título de familia numerosa? |
| Pedíronme emendar unha solicitude | Me piden subsanar una solicitud |

Guía independente da Xunta. Confirma os requisitos na fonte oficial. **Evita escribir datos persoais ou claves.** Atallo nunca presenta solicitudes.

¿Te llevó a un trámite equivocado? [Cuéntanos qué faltó con un ejemplo ficticio](https://github.com/ej3mpl0/atallo-cli/issues/new?template=busqueda.yml). Las incidencias de GitHub son públicas.

Atallo helps you find procedures in Galicia, check deadlines and prepare forms. The browser, CLI and agent tools share the same rule-based search in Galician and Spanish. The local engine runs without an AI model or API key.

[Downloads](https://github.com/ej3mpl0/atallo-cli/releases/latest) · [CLI reference](#cli-reference) · [Deadlines](#deadlines-and-history) · [Offline use](#offline-use) · [Wiki](https://github.com/ej3mpl0/atallo-cli/wiki)

> [!IMPORTANT]
> Atallo is an independent guide. It never submits applications. Confirm the requirements and file through the official service or registry listed for your procedure.

## Quick start

Try the [hosted app](https://atallo-cli.vercel.app/) in a modern browser. Search for **Quero pescar** (“I want to fish”) or enter a procedure code such as `PE405A`. You can check the [calendar](https://atallo-cli.vercel.app/?vista=calendario), browse [changes](https://atallo-cli.vercel.app/?vista=cambios) and work with supported PDFs. The [catalogue updates automatically](#catalogue-updates).

For the CLI and local app, use **Node.js 22 or 24**. There are no packages to install. Automatic catalogue updates and live lookups of application requirements also need **Python 3.9+** and internet access.

Extract the ZIP and open a terminal in the folder containing `atallo.mjs`, or clone the repository. This README describes this source revision. Older release archives can have fewer commands or tools. Check `node atallo.mjs --help`.

```sh
git clone https://github.com/ej3mpl0/atallo-cli.git
cd atallo-cli
```

Ask a question, then start the local web app.

```sh
node atallo.mjs orientar "Axudas ao alugueiro"
node atallo.mjs calendario --dias=7 --tipo=peche
node atallo.mjs web --abrir
```

If the browser doesn’t open, follow the `127.0.0.1` link in the terminal. Press **Ctrl+C** to stop the server.

![Atallo in Galician with shortcuts to fishing licences, rental aid, large families and the next seven days of closing dates](docs/atallo-gl.jpg)

## Which fishing licence do I need?

Type **Quero pescar** (“I want to fish”) in the web app, or run this in another terminal.

```sh
node atallo.mjs tramitar "Quero pescar"
```

```text
Onde queres pescar?
  1. Licenza de pesca fluvial · MT806A
  2. Licenza de pesca marítima de recreo · PE405A
```

Atallo asks where you plan to fish. In an interactive terminal, enter a number or code. Open the private link to your checklist and select **Abrir a conversa** for guided help.

| Where | What to expect |
| --- | --- |
| River or reservoir · [MT806A](https://sede.xunta.gal/gl/detalle-procedemento?codtram=MT806A) | Open the Xunta’s online application or printable form. For some types of rod fishing, Atallo can prepare a reference sheet to help you fill it in. |
| Sea · [PE405A](https://sede.xunta.gal/gl/detalle-procedemento?codtram=PE405A) | For surface fishing, review your answers and select **Completar solicitude en PDF**. If the PDF and official page show different annex numbers, confirm the correct form with the Xunta. To apply online, complete the [SIPMAR](https://sipmar.xunta.gal/sipmar/publico/formulario/PE405A) form, pay via **€**, then sign and submit there. |

> [!TIP]
> When asked for your name, choose **Probar con datos de exemplo** to use sample data. The PDF is marked as a simulation.

## CLI reference

Select **ES** or **GL** in the app, or pass `--es` or `--gl` on the command line.

| Task | Command |
| --- | --- |
| Get a guide or a question to narrow down the options | `node atallo.mjs orientar "Ayudas al alquiler" --es` |
| Compare two to four current procedure codes from the same snapshot | `node atallo.mjs comparar PR212A PR212D --es` |
| Search in Spanish | `node atallo.mjs buscar "Licencia de pesca" --es` |
| Inspect a procedure and its official links | `node atallo.mjs ficha MT806A` |
| Print a checklist and a draft letter to stdout | `node atallo.mjs preparar PR004A` |
| Open a linked checklist in the local web app | `node atallo.mjs tramitar PE405A --abrir` |
| Open the official page in your browser | `node atallo.mjs abrir PE405A` |
| List catalogue entries as JSON | `node atallo.mjs catalogo --limite=5 --json` |
| Show all commands and flags | `node atallo.mjs --help` |

<details>
<summary>JSON fields, procedure codes and linked sessions</summary>

```sh
node atallo.mjs tramitar PE405A --json
node atallo.mjs ficha MT806A --json
```

`tramitar --json` skips the server and returns `question` and `items` for ambiguous searches. For a current code, both commands return `steps`, `finishSteps`, `url` (official page) and `annexes`. Missing links are `null`.

| Field | PE405A | MT806A |
| --- | --- | --- |
| `startUrl` | SIPMAR | Xunta online application |
| `formUrl` | Blank PDF | `null` |
| `printUrl` | `null` | Xunta form for printing |

Official codes follow the pattern `AA000A`. Names such as `PADRON`, `ALQUILER`, `EXPEDIENTES` and `VIDA` are Atallo shortcuts. Use `PR004A` for a general request only when there is no dedicated procedure or form.

`web` picks a free port. To set one, use `node atallo.mjs web --puerto=8080`. The one-time link from `tramitar` expires in two minutes. Don’t share it. The terminal displays your progress for 20 minutes or until you close the session.

</details>

## Agent skill and MCP

**[Download the portable Skill or MCP extension](https://atallo-cli.vercel.app/?vista=agentes#es)** · [Interactive demo (.html)](https://github.com/ej3mpl0/atallo-cli/releases/download/v1.1.0/atallo-demo.html) · [Set up a client](.agents/skills/atallo/references/uso.md)

Open this checkout in Codex to use the [Atallo skill](.agents/skills/atallo/SKILL.md). It can call the local [Model Context Protocol](https://modelcontextprotocol.io/) server or run the same read-only tools without MCP. Try one of these prompts.

> $atallo Busco axuda para alugar unha habitación. Que opcións hai e onde comprobo o prazo?

> $atallo ¿Qué convocatorias cierran en los próximos siete días? Incluye los enlaces oficiales.

**Portable skill.** Run `python3 -B scripts/empaquetar_skill.py` once to create `atallo-skill.zip` from an explicit list of source files and bundled public data. Extract it under `.agents/skills/` in another project. It needs Node.js 22 or 24, with no package installation or network connection. The portable ZIP has a fixed snapshot. See the [installation and refresh guide](.agents/skills/atallo/references/uso.md) for details.

**Desktop extension.** Run `python3 -B scripts/empaquetar_skill.py --mcpb` to build `atallo.mcpb` for clients supporting [MCP Bundles](https://github.com/modelcontextprotocol/mcpb). It includes a Node.js server and a fixed public snapshot. The build is unsigned. Check your client's extension policy, or use stdio below. Both build commands require a new output file. You can pass a different destination as the last argument.

Try a query and print a client configuration from the checkout. The configuration command only prints JSON.

```sh
node .agents/skills/atallo/scripts/atallo.mjs guide '{"query":"Quero pescar"}'
node .agents/skills/atallo/scripts/atallo.mjs --config
```

To connect the optional MCP server, run the command for your shell from the repository root.

**PowerShell**

```powershell
codex mcp add atallo -- node (Resolve-Path -LiteralPath .\mcp.mjs).Path
```

**macOS or Linux**

```sh
codex mcp add atallo -- node "$PWD/mcp.mjs"
```

Check the entry with `codex mcp get atallo`. For other clients, see the [stdio configuration and examples](https://github.com/ej3mpl0/atallo-cli/wiki/Agent-skill-and-MCP).

Clients with an MCP prompt menu can offer three starters. Choose `atallo_alugueiro` to compare rental grants, `atallo_peches` to check weekly closing dates or `atallo_nacemento` to distinguish services after a birth. Each accepts only the optional `lang` field (`gl` by default, `es` for Spanish). Selecting a prompt returns reviewable text. Your client decides when to use it.

**Self-contained demo.** Run `node scripts/demo-mcp.mjs` to generate `atallo-demo.html`. Open the saved file in a browser to explore these three cases in both languages, copy a Skill question and inspect structured MCP results. It captures fixed public examples from the local data at generation time. The page makes no network requests and contains no model responses. Opening an official link requires an internet connection. Use a new destination name to regenerate, for example `node scripts/demo-mcp.mjs muestra.html`.

| Tool | Example arguments | Result |
| --- | --- | --- |
| `atallo_guide` | `{"query":"Ayudas al alquiler","lang":"es"}` | Start here for a question. Get one guide or a focused clarification. |
| `atallo_compare` | `{"codes":["PR212A","PR212D"],"lang":"es"}` | Compare two to four current codes, their dates, notes and official sources |
| `atallo_search` | `{"query":"Quero pescar","limit":2}` | Matching procedures, including ambiguous results |
| `atallo_procedure` | `{"code":"PE405A","lang":"es"}` | Steps, official links and available forms |
| `atallo_prepare` | `{"code":"PR004A"}` | Blank checklist and draft for a general request |
| `atallo_calendar` | `{"days":7,"type":"end","lang":"es"}` | Upcoming closing dates in Madrid time |
| `atallo_changes` | `{"limit":3}` | Individual additions, removals and revisions |
| `atallo_archive` | `{"query":"formación","lang":"es"}` | Past listings for codes absent from the current guide |

Use `lang` with `gl` (default) or `es`. Search, calendar, changes and archive support `limit` (1–20, default 5) and a zero-based `offset`. Calendar accepts either `month` (`YYYY-MM`) or `days` (1–366, including today in Madrid). Optional `type` is `start` or `end`.

`atallo_guide` and `node atallo.mjs orientar … --json` share five outcomes. For `clarify`, use each available `summary` to explain the difference, ask the question and wait for a choice. At most six alternatives are returned. Use `atallo_search` for a longer list. A `procedure` includes official links. A `shortcut` points to the relevant public service. Treat `archived` as historical and `not_found` as a reason to refine the question. `atallo_compare` and `node atallo.mjs comparar … --json` omit filing links and reject missing, duplicate or historical codes. Neither tool decides eligibility.

The server reads local data over stdio. It opens no port and never contacts the Xunta, writes files or submits applications. `orientar` and `comparar` also run offline. Check `sourceDate`, `checkedAt` and `refreshDue` before relying on a result. `reviewedOn` dates a hand-written guide when available. Confirm `deadlineStatus` and any unconfirmed time on the official page. After `node atallo.mjs actualizar` finishes, the next tool call in the same checkout uses the refreshed snapshot. Keep personal details and credentials out of prompts and tool arguments.

## Deadlines and history

| Command | Result |
| --- | --- |
| `node atallo.mjs calendario` | Upcoming opening and closing dates in Madrid time |
| `node atallo.mjs calendario --dias=7 --tipo=cierre --es --ics` | Export closings over the next seven Madrid calendar days, including today |
| `node atallo.mjs calendario 2027-01 --tipo=apertura --buscar=alquiler --es --json` | Filter a month by event type and public title or code |
| `node atallo.mjs calendario 2026-12 --json` | One month (`YYYY-MM`), with known times and official links |
| `node atallo.mjs calendario --ics` | All upcoming dates in iCalendar format on stdout |
| `node atallo.mjs cambios --json` | Detected changes, including before and after records for revisions |
| `node atallo.mjs arquivo "formación"` | Past listings matching a title or code |

In **Calendario**, filter by date, title or code. **Descargar .ics** exports a snapshot of the selection. Download it again if dates change. If you see **Sen data de peche** (no published closing date), check whether applications are still open.

<details>
<summary>Interpreting dates, changes and archived entries</summary>

- **En prazo hoxe** covers procedures with known start and end dates. An old opening date never repeats automatically. Past months can include archived entries.
- **Gardar datas .ics** exports one procedure’s dates. The CLI’s `--ics` ignores `--limite`. Times are exported in UTC. Dates without a reliable time become all-day events.
- **Cambios** records when Atallo detected an addition, revision or removal. A removal means the code disappeared from the guide. It doesn’t establish a closing date. History starts with the first snapshot and can miss changes between checks.
- **Catálogo → Anteriores** shows the last known closed or removed entry for each code absent from the current guide. `archivo` is an alias for `arquivo`. Historical entries are read-only (`archived: true`). A current listing always takes priority.

</details>

## Forms and PDFs

1. Filter **Catálogo** by topic, applicant or submission method. Check **Requisitos e documentación da Xunta** for requirements and **Anexos e documentos** for attachments by stage.
2. For compatible forms, select **Cubrir solicitude**, fill in the fields and choose **Descargar PDF**. Review every page and declaration. **Cubrir para imprimir na Xunta** opens the Xunta’s printable form.
3. To apply online, sign in, complete the form and submit it on the official site. If paper filing is allowed, take the signed form and required attachments to the designated registry. Keep your receipt.

**A printable PDF cannot replace the online form.** Drafts, simulations and reference sheets are for preparation only.

<details>
<summary>Editing, resuming and checking PDF compatibility</summary>

- Add text where there are no fields. Reposition it with **Mover** or **Alt + arrow keys**. The saved copy preserves supported fields but drops scripts, calculations, automatic validation and special Adobe Reader features. Use the official service for dynamic forms, display issues or when the original is required.
- To resume, open the same form and choose **Retomar un PDF gardado**. Select the unsigned copy saved by Atallo. The editor checks the edition, language and blank template fingerprint before restoring fields and added text. Flattened or externally edited copies may fail.
- After saving or resuming, use **Copiar datos para o formulario** to copy individual values into the official form. You can save a draft under **Borradores** on the Xunta portal.
- A saved blank template can be opened offline when the catalogue has its SHA-256 fingerprint. The separate **Abrir un PDF propio** option only supports compatible AcroForm text fields. It rejects signed or encrypted files, XFA forms and PDFs with actions. Keep the original.
- Before a procedure opens, Atallo can show initial attachments that match the announced dates. Recheck requirements and forms when the application window opens.

</details>

## Privacy

- The web app searches in your browser tab. It keeps answers, profile data and selected PDFs out of the local API. Closing or reloading the tab clears the optional profile. **Downloads, clipboard contents and shell history can persist.**
- To fetch requirements or blank forms, the local server uses public procedure and edition IDs, language and, where needed, a document number. Linking the terminal shares the procedure code and checked steps.
- Use a trusted device and don’t expose the server to the network. Avoid personal details in searches and commands. Atallo cannot access your Xunta account or Chave365 session. Enter passwords and SMS codes only on the official service.

### Offline use

`ATALLO_OFFLINE=1` disables updates, live lookups and blank form downloads. Search and the calendar use local data. External links still open their destinations.

- **macOS or Linux** — `ATALLO_OFFLINE=1 node atallo.mjs web`
- **PowerShell** — run `$env:ATALLO_OFFLINE='1'` before `node atallo.mjs web`. After stopping the server, run `Remove-Item Env:ATALLO_OFFLINE` to restore online access.

## Catalogue updates

The website and the local app use the same refresh rules. Atallo checks the Xunta after six hours, when the date changes in Madrid and as published opening and closing times pass. Always confirm important deadlines on the official page.

The [hosted app](https://atallo-cli.vercel.app/) updates even when your computer is off. A visible tab checks for a new publication every five minutes and when you return to it or reconnect. Choose **Buscar cambios** in the catalogue, calendar or history to check immediately. **Última comprobación** shows when Atallo last checked the source. If an application is open, Atallo keeps your answers in place and applies the new catalogue when you leave the procedure.

The local app starts with the catalogue in `web/` and saves updates in `.atallo/`, which Git ignores. Short queries can return the previous snapshot during a background refresh. Select **Actualizar agora** to refresh from the local web app. Run `node atallo.mjs actualizar` to wait for the result in the terminal.

<details>
<summary>Refresh schedule and data quality checks</summary>

- The local app checks at startup and while the server is running. It installs no permanent service.
- The updater rejects failed downloads, mismatched codes, editions or dates across languages, feeds below 500 entries and losses above 10% of the previous catalogue. It allows one writer at a time and can recover interrupted updates. An unreadable local catalogue falls back to the bundled copy.
- The official portal supplements the daily RDF feeds with forms, times and upcoming openings. Atallo checks the first two pages and rotates through three more. Listings and attachments may lag. `node atallo.mjs actualizar --completo` checks all pages of open and upcoming procedures.
- If published times conflict, Atallo shows only the date. If an announcement disappears while the application period may still be open, Atallo flags it for verification. Check the official page.

</details>

## Developer reference

### Static hosting on Vercel

Import the repository root with the **Other** preset. [vercel.json](vercel.json) skips installation and compilation and serves only [web/](web/). Images, fonts and PDF workers load directly as static files. The app uses no Vercel Functions, Image Optimization, analytics or Vercel Cron Jobs.

[Refresh Xunta catalogue](https://github.com/ej3mpl0/atallo-cli/actions/workflows/catalogue.yml) runs in GitHub Actions. Every 15 minutes it checks whether a refresh is due. [Scheduled runs can be delayed](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). Maintainers can select **Run workflow** on `main` to force a source check. The [workflow](.github/workflows/catalogue.yml) is restricted to this repository.

The [publisher](scripts/actualizar-web.mjs) validates the bilingual catalogue, services, documents and change history together. It commits only those public JSON files to `main`, which triggers a static Vercel deployment. A successful check can update the timestamp without adding a history entry. Failed checks leave the last published version available. The publisher never reads your local `.atallo/` directory.

In the hosted app, requirements link to the Xunta. For supported forms, open the original, save the blank PDF and select it in Atallo. Your browser checks the template before you edit. Run the [local app](#quick-start) for direct form downloads and linked terminal sessions.

<details>
<summary>Local HTTP API</summary>

Send `POST` requests with `Content-Type: application/json` from the same origin (scheme, host and port). Linked sessions use an `HttpOnly` cookie with `SameSite=Strict`.

| Endpoint | Example JSON body | Result |
| --- | --- | --- |
| `/api/buscar` | `{"q":"licenza de pesca","lang":"gl"}` | Matches, or the catalogue for an empty query |
| `/api/vincular` | `{"code":"…"}` | Redeem a one-time link |
| `/api/estado` | `{}` | Linked code, language and checked steps |
| `/api/progreso` | `{"id":"BS423A","checks":[true,false,false,false]}` | Updated checklist |
| `/api/cerrar` | `{}` | End the linked session |
| `/api/sincronizacion` | `{}` | Status and last check time |
| `/api/actualizar` | `{}` | Request a background refresh |
| `/api/requisitos` | `{"id":"BS423A","year":"2015","pub":"1","lang":"gl"}` | Public requirements as text |
| `/api/modelo` | `{"id":"BS423A","year":"2015","pub":"1","lang":"gl","number":"13252707"}` | Blank PDF for the selected edition and language |

</details>

<details>
<summary>Tests and search quality</summary>

Run from the repository root. On Windows, use `python` in place of `python3`.

```sh
node --test
node comparar.mjs
python3 -B -m unittest discover -s scripts
```

Tests cover search, sessions, PDFs, deadlines, iCalendar, updates, history, static hosting and MCP requests over stdio. `comparar.mjs` compares search results with a title-and-code baseline using [synthetic queries](consultas.json). It measures ranking only.

</details>

<details>
<summary>Maintaining the bundled data</summary>

Update a Git checkout with `git pull --ff-only`. The following maintenance commands write to `web/` and can take several minutes.

- `python3 actualizar.py` refreshes the bundled guide. To use local feeds, run `python3 actualizar.py es.xml gl.xml` (Spanish first).
- `python3 -m scripts.arquivo` rebuilds the initial index of closed procedures.
- `python3 scripts/documentos.py --completo` rebuilds the bilingual document index. Use `--carpeta` for `CODE-lang.html.gz` pages and `--modelos` for blank `CODE-lang.pdf` originals when computing fingerprints. Keep completed forms out of these directories.

</details>

## Sources and credits

- [Xunta de Galicia open data](https://abertos.xunta.gal/catalogo/administracion-publica/-/dataset/0035/guia-procedementos-servizos-xunta-galicia). Atallo combines and normalises selected records from the [Galician](https://www.xunta.gal/eservizos/-/rdf/) and [Spanish](https://www.xunta.gal/es/eservizos/-/rdf/) RDF feeds into JSON. The adapted data is available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- The [official guide](https://sede.xunta.gal/gl/guia-de-procedementos-e-servizos) supplies times, forms and service links. See [how to submit an application](https://sede.xunta.gal/gl/como-podo/presentar-unha-solicitude) and the [SIPMAR guide (PDF)](https://ficheiros-web.xunta.gal/sede/procedementos/PE405A/SIPMAR-guia-rapida-gal.pdf).
- Atallo uses [PDF.js](https://github.com/mozilla/pdf.js) (`pdfjs-dist`, [Apache 2.0](web/pdfjs-LICENSE.txt)) to render forms. See the [pdf-lib and dependency notices](web/pdf-lib-licenses.txt).
- [DM Sans](web/OFL-DMSans.txt) and [Source Serif 4](web/OFL-SourceSerif.txt) use the SIL Open Font License.
