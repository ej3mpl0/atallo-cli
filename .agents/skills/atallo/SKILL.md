---
name: atallo
description: Use Atallo to find Xunta de Galicia procedures by question or code, check deadlines and earlier calls, and explain how to prepare and file through the official service. Supports Galician and Spanish via local MCP or the offline CLI.
---

# Atallo

Atallo is an independent guide. Use the user's language for the answer. Search in Galician (`gl`, default) or Spanish (`es`) and preserve official names, codes and links.

## Choose a local interface

Use the connected Atallo MCP tools when available. The client launches `node mcp.mjs` over stdio. The server reads a local snapshot without contacting the Xunta. Restart it after a separate catalogue update to load new data. Send only public keywords or procedure codes. Strip names, ID numbers, addresses, contact details, account data and case references. Keep credentials, Chave365 or SMS codes, certificates, signed files and personal PDFs out of chat, tool arguments and shell history.

Without MCP, run the matching command from the Atallo checkout containing `atallo.mjs` with Node.js 22 or 24. Set `ATALLO_OFFLINE=1` for the child process to prevent automatic refreshes. In a POSIX shell prefix the command with `ATALLO_OFFLINE=1`. In PowerShell set `$env:ATALLO_OFFLINE='1'` in a temporary shell. Pass user-derived terms as a single literal argument. If neither interface is available, say what you could not verify.

| Purpose | MCP tool and example arguments | Offline CLI with the environment set |
| --- | --- | --- |
| Find candidates | `atallo_search` `{"query":"Quero pescar","limit":2}` | `node atallo.mjs buscar "Quero pescar" --limite=2 --json` |
| Check filing routes | `atallo_procedure` `{"code":"PE405A","lang":"es"}` | `node atallo.mjs ficha PE405A --es --json` |
| Prepare a blank checklist | `atallo_prepare` `{"code":"PR004A"}` | `node atallo.mjs preparar PR004A --json` |
| Look up a month | `atallo_calendar` `{"month":"2026-12"}` | `node atallo.mjs calendario 2026-12 --limite=5 --json` |
| Review changes | `atallo_changes` `{"limit":3}` | `node atallo.mjs cambios --limite=3 --json` |
| Find past listings | `atallo_archive` `{"query":"formación","lang":"es"}` | `node atallo.mjs archivo "formación" --es --limite=5 --json` |

Omit the search query to browse (`node atallo.mjs catalogo --limite=5 --json`). Omit the month for upcoming dates. MCP lists take `limit` (1–20, default 5) and zero-based `offset`. Compare `total` with the returned page. MCP counts individual changes, whereas the CLI groups detections by snapshot. `arquivo` and `archivo` are equivalent CLI commands.

## Guide the user

- Start with the exact code if known. Otherwise inspect the matches. For “Quero pescar”, ask river or sea before choosing MT806A or PE405A. A search ranking does not establish eligibility. An entry with `official: false`, such as PADRON, is an orientation shortcut. Use PR004A only after checking that no dedicated procedure or form applies.
- Give the code, title, source date when available, published period in Europe/Madrid and the official `url`. Distinguish an unknown closing date from confirmed availability. Preserve warnings about unconfirmed times or openings. A detection timestamp records when Atallo noticed a change. Removal alone cannot establish closure. Treat `archived: true` as historical reference only.
- Use `steps` for preparation and `finishSteps` for the handoff. Distinguish the online service (`startUrl`), blank application form (`formUrl`), printable form (`printUrl`) and annexes by stage. Keep absent links absent. Direct the user to the official page to confirm current requirements, fees and deadlines. If MCP reports `paperListed: true`, also check who may file on paper and where.
- For a draft, keep placeholders blank and label it as unsubmitted. Atallo cannot authenticate, sign, pay or file for the user. A prepared PDF or payment alone does not establish submission. The user completes the official process and keeps the receipt. Never claim that an application has been filed.
