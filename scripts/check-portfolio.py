from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]


def fail(message: str) -> None:
    print(f"FAIL: {message}")
    sys.exit(1)


def main() -> None:
    html_path = ROOT / "index.html"
    css_path = ROOT / "portfolio.css"
    portrait_path = ROOT / "portrait.jpg"

    if not html_path.exists():
        fail("index.html is missing")
    if not css_path.exists():
        fail("portfolio.css is missing")

    html = html_path.read_text(encoding="utf-8")
    css = css_path.read_text(encoding="utf-8")

    required_html = [
        "Sushma Ganapuram",
        "Building reliable AI systems.",
        'id="about"',
        'id="experience"',
        'id="work"',
        'id="lab"',
        'id="skills"',
        'id="writing"',
        'id="education"',
        'id="contact"',
        "Explore my work",
                "58%",
        "910 ms",
        "385 ms",
        "80%",
        "Vault-MCP",
        "PolyQuery",
        "PatriotHacks",
        "https://github.com/sush06",
        "https://linkedin.com/in/sushr06",
        "https://medium.com/@sushr06",
        "Sushma_Ganapuram_Resume.pdf",
        "portrait.jpg",
        "portfolio.css",
        "graph-lab.js",
        "forest-hero.js",
        "forest-3d.js",
        'id="forest"',
    ]
    for token in required_html:
        if token not in html:
            fail(f"index.html is missing {token}")

    forbidden_html = ["realm-map", "portfolio-map.js", "campus.webp", "map-character"]
    for token in forbidden_html:
        if token in html:
            fail(f"index.html still contains {token}")

    if not portrait_path.exists():
        fail("portrait.jpg is missing")

    required_css = ["#060d0a", "#d8b875", "prefers-reduced-motion"]
    for token in required_css:
        if token not in css:
            fail(f"portfolio.css is missing {token}")

    print("PASS")


if __name__ == "__main__":
    main()
