#!/usr/bin/env python3
"""XYLON local server: serves this folder, plus the mix (../mixV1.wav) at /mixV1.wav with byte ranges
so the audio can seek. Local only (127.0.0.1). Port: PORT env var, default 8765."""

import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
AUDIO = os.path.abspath(os.path.join(ROOT, "..", "mixV1.wav"))
PORT = int(os.environ.get("PORT", "8765"))


class Server(ThreadingHTTPServer):
    # the page loads ~40 modules at once; the default queue of 5 drops (resets) some of them
    request_queue_size = 128
    daemon_threads = True


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".wav": "audio/wav"}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Accept-Ranges", "bytes")
        super().end_headers()

    def translate_path(self, path):
        if path.split("?", 1)[0] == "/mixV1.wav":
            return AUDIO
        return super().translate_path(path)

    def send_head(self):
        range_header = self.headers.get("Range", "")
        path = self.translate_path(self.path)
        if not range_header.startswith("bytes=") or not os.path.isfile(path):
            return super().send_head()
        size = os.path.getsize(path)
        left, _, right = range_header[6:].partition("-")
        try:
            start = int(left) if left else max(0, size - int(right or 0))
            end = min(int(right), size - 1) if left and right else size - 1
        except ValueError:  # multi-range or malformed: send the whole file
            return super().send_head()
        if start > end or start >= size:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.end_headers()
            return None
        handle = open(path, "rb")
        handle.seek(start)
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(end - start + 1))
        self.end_headers()
        self.range_left = end - start + 1
        return handle

    def copyfile(self, source, outputfile):
        left = getattr(self, "range_left", None)
        try:
            if left is None:
                return super().copyfile(source, outputfile)
            while left > 0:
                chunk = source.read(min(256 * 1024, left))
                if not chunk:
                    break
                outputfile.write(chunk)
                left -= len(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def log_message(self, format, *args):
        pass  # quiet


if __name__ == "__main__":
    if not os.path.isfile(AUDIO):
        raise SystemExit(f"Missing audio file: {AUDIO}")
    print(f"XYLON at http://127.0.0.1:{PORT}")
    Server(("127.0.0.1", PORT), Handler).serve_forever()
