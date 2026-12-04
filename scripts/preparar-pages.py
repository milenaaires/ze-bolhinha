"""Stage the playable prototype as ignored MkDocs static content."""

from pathlib import Path
import shutil


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "prototipo"
DESTINATION = ROOT / "docs" / "jogo" / "demo"
INCLUDES = ("index.html", "artifact.html", "regras.html", "cartas.html", "cartas.pdf", "css", "js")


def main() -> None:
    DESTINATION.mkdir(parents=True, exist_ok=True)
    for name in INCLUDES:
        source = SOURCE / name
        destination = DESTINATION / name
        if not source.exists():
            raise FileNotFoundError(f"Arquivo do protótipo não encontrado: {source}")
        if source.is_dir():
            if destination.exists():
                shutil.rmtree(destination)
            shutil.copytree(source, destination)
        else:
            shutil.copy2(source, destination)
    print(f"Protótipo copiado para {DESTINATION.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
