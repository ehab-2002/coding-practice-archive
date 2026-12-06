from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from datetime import datetime
import json, os, re, secrets, subprocess, sys

BASE = Path(__file__).resolve().parents[1]
DATA = BASE / "solutions"
TOKEN_FILE = BASE / ".tracker_token"

def slug(value):
    value = re.sub(r"[^a-zA-Z0-9]+", "-", str(value).strip()).strip("-").lower()
    return value[:90] or "untitled"

if TOKEN_FILE.exists():
    TOKEN = TOKEN_FILE.read_text(encoding="utf-8").strip()
else:
    TOKEN = secrets.token_urlsafe(24)
    TOKEN_FILE.write_text(TOKEN, encoding="utf-8")
    try: os.chmod(TOKEN_FILE, 0o600)
    except OSError: pass

class Handler(BaseHTTPRequestHandler):
    def _send(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Tracker-Token")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self._send(200, {"ok": True})

    def do_POST(self):
        if self.path != "/solutions":
            return self._send(404, {"error":"Not found"})
        if self.headers.get("X-Tracker-Token", "") != TOKEN:
            return self._send(401, {"error":"Invalid tracker token"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > 2_000_000:
                return self._send(400, {"error":"Invalid payload size"})
            data = json.loads(self.rfile.read(length))
            required = ["platform", "title", "url", "code"]
            if any(not str(data.get(k, "")).strip() for k in required):
                return self._send(400, {"error":"Missing platform, title, URL, or code"})
            platform = slug(data["platform"])
            title = slug(data["title"])
            language = str(data.get("language", "Unknown")).lower()
            extmap = {"python":"py","python3":"py","pandas":"py","sql":"sql","mysql":"sql",
                      "postgresql":"sql","ms sql server":"sql","javascript":"js","java":"java",
                      "c++":"cpp","scala":"scala","unknown":"txt"}
            ext = extmap.get(language, re.sub(r"[^a-z0-9]", "", language)[:8] or "txt")
            stamp = datetime.now().strftime("%Y%m%d")
            folder = DATA / platform / title
            folder.mkdir(parents=True, exist_ok=True)
            solution_path = folder / f"solution.{ext}"
            if solution_path.exists():
                solution_path = folder / f"solution_{stamp}.{ext}"
            solution_path.write_text(data["code"].rstrip() + "\n", encoding="utf-8")
            metadata = {
                "platform": data["platform"], "title": data["title"], "url": data["url"],
                "difficulty": data.get("difficulty", "Unknown"),
                "language": data.get("language", "Unknown"),
                "capture_reason": data.get("capture_reason", "manual"),
                "captured_at": data.get("captured_at", datetime.now().isoformat()),
                "solution_file": solution_path.name
            }
            (folder / "metadata.json").write_text(json.dumps(metadata, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")
            summary = (f"# {data['title']}\n\n"
                       f"- Platform: {data['platform']}\n"
                       f"- Difficulty: {metadata['difficulty']}\n"
                       f"- Language: {metadata['language']}\n"
                       f"- URL: {data['url']}\n\n"
                       f"## Notes\n\nAdd your own explanation, approach, and complexity analysis here.\n")
            (folder / "problem.md").write_text(summary, encoding="utf-8")
            git_dir = BASE / ".git"
            if git_dir.exists():
                subprocess.run(["git","add",str(folder.relative_to(BASE))],cwd=BASE,check=True)
                subprocess.run(["git","commit","-m",f"Add {data['platform']}: {data['title']}"],cwd=BASE,check=True)
                subprocess.run(["git","push"],cwd=BASE,check=True)
            self._send(200, {"ok":True,"path":str(folder.relative_to(BASE)),"pushed":git_dir.exists()})
        except subprocess.CalledProcessError as e:
            self._send(500, {"error":"Saved locally, but Git push failed. Check Git remote/authentication."})
        except Exception as e:
            self._send(400, {"error":str(e)})

    def log_message(self, fmt, *args):
        print("[Tracker]", fmt % args)

print("Coding Practice local backend")
print("Tracker token (paste into extension):", TOKEN)
print("Listening only on 127.0.0.1:8765. Keep this window open.")
HTTPServer(("127.0.0.1", 8765), Handler).serve_forever()
