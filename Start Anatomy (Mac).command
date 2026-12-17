#!/bin/bash
# Double-click to start the anatomy course. Close this window to stop it.
cd "$(dirname "$0")"
PORT=8765
( sleep 1; open "http://localhost:$PORT/" ) &
python3 -m http.server $PORT --bind 127.0.0.1
