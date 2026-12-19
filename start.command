#!/bin/zsh
# Double-click to start XYLON: runs the local server and opens the page.
cd "$(dirname "$0")"
python3 server.py &
SERVER_PID=$!
sleep 0.4
open "http://127.0.0.1:${PORT:-8765}"
wait $SERVER_PID
