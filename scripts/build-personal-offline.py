#!/usr/bin/env python3
"""Build one personal offline HTML using an already-owned private pack.
Never place the output or private input in the public repository.
"""
import argparse
import base64
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"

def js(value):
    # Prevent even an untrusted name or provenance from closing an inline script.
    return json.dumps(value, ensure_ascii=True, separators=(",", ":")).replace("<", "\\u003c")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--pack", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    out = args.output.resolve()
    if out.is_relative_to(ROOT):
        parser.error("The personal copy must be outside the public repository.")
    if args.pack.resolve().is_relative_to(ROOT):
        parser.error("Keep private visual packs outside the public repository.")
    pack = json.loads(args.pack.read_text(encoding="utf-8"))
    if pack.get("schema") != 1 or not isinstance(pack.get("images"), list) or not pack["images"]:
        parser.error("Invalid visual pack.")
    if args.pack.stat().st_size > 8_000_000:
        parser.error("Visual pack exceeds the single-file limit.")
    catalog = {f: (WEB / f).read_text(encoding="utf-8") for f in ("quests.json", "episodes.json", "booster-guides.json", "manifest.json")}
    catalog["visual-bundle.json"] = json.dumps(pack, ensure_ascii=False, separators=(",", ":"))
    assets = {p.relative_to(WEB).as_posix(): "data:image/" + ("webp" if p.suffix == ".webp" else "png") + ";base64," + base64.b64encode(p.read_bytes()).decode("ascii")
              for p in sorted((WEB / "assets").rglob("*")) if p.is_file() and p.suffix in (".png", ".webp")}
    markup = (WEB / "index.html").read_text(encoding="utf-8")
    css = (WEB / "styles.css").read_text(encoding="utf-8")
    if re.search(r"</style", css, re.I):
        raise ValueError("Unexpected inline CSS boundary")
    markup = markup.replace('<link rel="stylesheet" href="styles.css">', "<style>" + css + "</style>")
    files = re.findall(r'<script src="([^"]+)" defer></script>', markup)
    if not files or any(not re.fullmatch(r"[a-z0-9-]+\.js", f) for f in files):
        raise ValueError("Unexpected script declarations")
    markup = re.sub(r'<script src="[^"]+" defer></script>', "", markup)
    # Only the exact embedded data may be read. No network fallback.
    init = ("window.EdenPersonalOffline=true;\nwindow.EdenOfflineAssets=Object.freeze(" + js(assets) + ");\n"
            "(()=>{const files=Object.freeze(" + js(catalog) + ");window.fetch=async function(path){"
            "if(typeof path!=='string'||!Object.prototype.hasOwnProperty.call(files,path))"
            "return {ok:false,status:404};const raw=files[path];"
            "return {ok:true,status:200,text:async()=>raw,json:async()=>JSON.parse(raw)};};})();")
    scripts = ["<script>" + init + "</script>"]
    for f in files:
        source = (WEB / f).read_text(encoding="utf-8")
        if re.search(r"</script", source, re.I):
            raise ValueError(f"Unexpected inline script boundary in {f}")
        scripts.append("<script>\n" + source + "\n</script>")
    # Deny all network/resource requests while still displaying data URIs.
    markup = markup.replace("<head>", '<head>\n<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; connect-src \'none\'; font-src \'none\'; object-src \'none\'; form-action \'none\'; base-uri \'none\'">')
    markup = markup.replace("<title>Ragnarok Eden</title>", "<title>Ragnarok Eden · offline pessoal</title>")
    markup = markup.replace("</body>", "\n".join(scripts) + "\n</body>")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(markup, encoding="utf-8")
    print(f"Personal offline HTML: {len(assets)} raster assets + {len(pack['images'])} private records; {out.stat().st_size} bytes.")
if __name__ == "__main__":
    main()
