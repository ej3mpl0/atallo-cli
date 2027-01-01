"""Crea unha Skill portátil ou un paquete MCPB cos datos públicos do repositorio."""
import argparse
from io import BytesIO
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
SKILL = Path(".agents/skills/atallo")
FILES = ("SKILL.md", "agents/openai.yaml", "assets/marca.png", "scripts/atallo.mjs", "references/uso.md")
RUNTIME = (
    "mcp.mjs", "mcp-tools.mjs", "mcp-prompts.mjs", "consultas.mjs", "actualidade.mjs",
    "web/motor.mjs", "web/lingua.mjs", "web/orientacion.mjs", "web/pesca.mjs",
    "web/itinerario.mjs", "web/documentos.mjs", "web/calendario.mjs", "web/arquivo.mjs", "web/revision.mjs",
    "web/preguntas.mjs", "web/plans.mjs", "web/radar.mjs", "web/subscricions.mjs",
    "web/guias.json", "web/catalogo.json", "web/servizos.json", "web/documentos.json",
    "web/arquivo.json", "web/cambios.json",
)


def empaquetar(destino, *, mcpb=False):
    # Lista pechada e marca de tempo fixa. Non percorrer .atallo, o directorio
    # de traballo nin os ficheiros que poida engadir o usuario á Skill.
    if mcpb:
        prefix = "server/"
        paths = [
            (SKILL / "assets/atallo-mcpb.json", "manifest.json"),
            (SKILL / "assets/marca.png", "marca.png"),
            (SKILL / "references/uso.md", "README.md"),
        ]
    else:
        prefix = "atallo/scripts/runtime/"
        paths = [(SKILL / name, "atallo/" + name) for name in FILES]
    paths.extend((Path(name), prefix + name) for name in RUNTIME)
    buf = BytesIO()
    with ZipFile(buf, "w") as archive:
        for path, name in paths:
            src = ROOT / path
            if src.resolve(strict=True) != src:
                raise ValueError(f"Non se admiten ligazóns simbólicas en {path}")
            entry = ZipInfo(name)
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, src.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
    with destino.open("xb") as output:
        output.write(buf.getbuffer())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mcpb", action="store_true", help="Crear a extensión de escritorio de MCP")
    parser.add_argument("destino", type=Path, nargs="?")
    args = parser.parse_args()
    dest = args.destino or Path("atallo.mcpb" if args.mcpb else "atallo-skill.zip")
    try:
        empaquetar(dest, mcpb=args.mcpb)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print(dest.resolve())
