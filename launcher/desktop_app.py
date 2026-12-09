import functools
import http.server
import os
import shutil
import socket
import socketserver
import subprocess
import threading
import time
import urllib.request
import webview

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAME_DIR = os.path.join(BASE_DIR, "game")
COOP_SERVER = os.path.join(BASE_DIR, "launcher", "coop_server.js")


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def check_existing_coop_server(port=8080):
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/info", timeout=0.6) as resp:
            if resp.status == 200:
                return port
    except Exception:
        return None
    return None


def find_free_port(start=8080):
    for p in range(start, start + 40):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(("127.0.0.1", p)) != 0:
                return p
    return 0


def main():
    node_proc = None
    py_server = None
    port = check_existing_coop_server(8080)

    if port is None:
        node_bin = shutil.which("node")
        if node_bin and os.path.exists(COOP_SERVER):
            port = find_free_port(8080)
            creationflags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
            node_proc = subprocess.Popen(
                [node_bin, COOP_SERVER, str(port)],
                cwd=BASE_DIR,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                creationflags=creationflags,
            )
            for _ in range(30):
                if check_existing_coop_server(port) is not None:
                    break
                time.sleep(0.1)
        else:
            handler = functools.partial(QuietHandler, directory=GAME_DIR)
            py_server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
            port = py_server.server_address[1]
            threading.Thread(target=py_server.serve_forever, daemon=True).start()

    url = f"http://127.0.0.1:{port}/"
    webview.create_window(
        "HOLLOWCORE — GRUPO AQUINO",
        url,
        width=1280,
        height=720,
        min_size=(960, 600),
        background_color="#050b0c",
    )
    try:
        webview.start(gui="edgechromium")
    finally:
        if node_proc is not None:
            try:
                node_proc.terminate()
            except Exception:
                pass
        if py_server is not None:
            py_server.shutdown()
            py_server.server_close()


if __name__ == "__main__":
    main()
