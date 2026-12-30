"""只在本机提供当前目录的静态文件，固定端口以保留浏览器数据。"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser


class StaticFiles(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".json": "application/json",
        ".css": "text/css",
        ".svg": "image/svg+xml",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    root = Path(__file__).resolve().parent
    handler = partial(StaticFiles, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", 8765), handler) as server:
        address = "http://127.0.0.1:{}/".format(server.server_port)
        print("刷题小站已启动。如果浏览器没有自动打开，请访问 " + address, flush=True)
        print("练习时请保留此窗口。按 Ctrl+C 或关闭窗口即可停止。", flush=True)
        try:
            webbrowser.open(address)
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    try:
        main()
    except OSError as err:
        raise SystemExit("启动失败，请先关闭已运行的刷题窗口或检查端口 8765。 " + str(err))
