import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

from scripts.empaquetar_skill import empaquetar


class SkillPortatil(unittest.TestCase):
    def test_descargas_publicadas_comparten_motor_y_version(self):
        project = Path(__file__).resolve().parents[1]
        version = json.loads((project / ".agents/skills/atallo/assets/atallo-mcpb.json").read_text(encoding="utf-8"))["version"]
        downloads = project / "web/descargas" / ("v" + version)
        with ZipFile(downloads / "atallo.mcpb") as ext, ZipFile(downloads / "atallo-skill.zip") as skill:
            manifest = json.loads(ext.read("manifest.json"))
            self.assertEqual(manifest["version"], version)
            self.assertIn("version:'" + version + "'", ext.read("server/mcp.mjs").decode())
            for entry in manifest["tools"]:
                self.assertIn(entry["name"], skill.read("atallo/SKILL.md").decode())
            server = {n.removeprefix("server/") for n in ext.namelist() if n.startswith("server/")}
            prefix = "atallo/scripts/runtime/"
            self.assertEqual(server, {n.removeprefix(prefix) for n in skill.namelist() if n.startswith(prefix)})
            for name in server:
                self.assertEqual(ext.read("server/" + name), skill.read(prefix + name), name)

    def test_extension_incluye_solo_el_servidor_publico(self):
        with TemporaryDirectory() as root:
            dest = Path(root) / "atallo.mcpb"
            empaquetar(dest, mcpb=True)
            with ZipFile(dest) as bundle:
                manifest = json.loads(bundle.read("manifest.json"))
                server = manifest["server"]
                self.assertEqual(server["type"], "node")
                self.assertEqual(server["mcp_config"], {
                    "command": "node", "args": ["${__dirname}/" + server["entry_point"]],
                })
                self.assertIn(server["entry_point"], bundle.namelist())
                self.assertIn("CC BY-SA 4.0", bundle.read("README.md").decode())
                icon = bundle.read(manifest["icon"])
                self.assertEqual(icon[:8], b"\x89PNG\r\n\x1a\n")
                self.assertEqual(icon[16:24], (512).to_bytes(4, "big") * 2)
                self.assertEqual({name for name in bundle.namelist() if not name.startswith("server/")},
                                 {"README.md", "manifest.json", "marca.png"})
                self.assertNotIn(".atallo", "".join(bundle.namelist()))

    def test_solo_archivos_publicos_y_mismo_zip(self):
        with TemporaryDirectory() as root:
            first, second = (Path(root) / name for name in ("uno.zip", "dos.zip"))
            empaquetar(first)
            empaquetar(second)
            self.assertEqual(first.read_bytes(), second.read_bytes())
            with self.assertRaises(FileExistsError):
                empaquetar(first)
            with ZipFile(first) as bundle:
                files = bundle.namelist()
                self.assertIn("atallo/SKILL.md", files)
                self.assertIn("atallo/agents/openai.yaml", files)
                self.assertIn("atallo/scripts/runtime/mcp.mjs", files)
                self.assertIn("CC BY-SA 4.0", bundle.read("atallo/references/uso.md").decode())
                for name in files:
                    self.assertTrue(name.startswith("atallo/"))
                    self.assertFalse(any(piece.startswith(".") for piece in name.split("/")))
                    self.assertTrue(name.endswith((".mjs", ".json", ".md", ".yaml")) or name == "atallo/assets/marca.png")
                self.assertEqual(
                    {Path(f).name for f in files if f.endswith(".json")},
                    {"catalogo.json", "guias.json", "documentos.json", "servizos.json", "cambios.json", "arquivo.json"},
                )

    @unittest.skipUnless(shutil.which("node"), "Node.js necesario para ejecutar la Skill")
    def test_uso_fuera_del_repositorio_y_servidor_incluido(self):
        with TemporaryDirectory(prefix="skill de Atallo ") as root:
            base = Path(root)
            dest = base / "skill.zip"
            empaquetar(dest)
            with ZipFile(dest) as bundle:
                bundle.extractall(base)
            script = base / "atallo/scripts/atallo.mjs"
            opts = dict(cwd=root, text=True, encoding="utf-8", capture_output=True, timeout=15, check=True)
            command = ["node", str(script)]
            args = {"query": "Quero pescar"}
            run = subprocess.run(command + ["guide", "-"], input=json.dumps(args), **opts)
            self.assertEqual(run.stderr, "")
            result = json.loads(run.stdout)
            self.assertEqual(result["kind"], "clarify")
            self.assertEqual({i["id"] for i in result["items"]}, {"MT806A", "PE405A"})
            calls = [
                ("aids", {"lang": "es", "answers": {"areas": ["vivenda"]}}),
                ("journey", {"route": "desemprego"}),
                ("radar", {"codes": ["BS423A"]}),
                ("calendar", {"topic": "vivenda"}),
            ]
            aids, journey, radar, calendar = [
                json.loads(subprocess.run(command + [name, "-"], input=json.dumps(options), **opts).stdout)
                for name, options in calls
            ]
            self.assertEqual(aids["questions"][0]["id"], "obxectivo")
            self.assertEqual(journey["questions"][0]["id"], "demanda")
            self.assertEqual(radar["items"][0]["id"], "BS423A")
            self.assertTrue(calendar["topicCalendarUrl"].endswith("/axenda/vivenda-gl.ics"))
            config = json.loads(subprocess.run(command + ["--config"], **opts).stdout)
            entry = config["mcpServers"]["atallo"]
            self.assertEqual(Path(entry["args"][0]).resolve(), script.parent.resolve() / "runtime/mcp.mjs")
            request = {
                "id": 1, "jsonrpc": "2.0", "method": "tools/call",
                "params": {
                    "_meta": {"io.modelcontextprotocol/protocolVersion": "2026-07-28",
                              "io.modelcontextprotocol/clientCapabilities": {}},
                    "name": "atallo_guide", "arguments": args,
                },
            }
            for server in ([entry["command"], *entry["args"]], [*command, "mcp"]):
                mcp = subprocess.run(server, input=json.dumps(request) + "\n", **opts)
                self.assertEqual(mcp.stderr, "")
                self.assertEqual(json.loads(mcp.stdout)["result"]["structuredContent"], result)
