#!/bin/sh
# Starts the imgui-mcp server for this project. The renderer needs a display, so
# a virtual one is used on headless machines.
set -eu
ROOT="${IMGUI_MCP_HOME:-/home/user/saloqt/imgui-mcp}"
if [ ! -x "$ROOT/build/imgui_mcp_app" ]; then
  echo "imgui-mcp is not built at $ROOT. See tools/imgui/README.md." >&2
  exit 1
fi
set -- uv run --frozen --project "$ROOT" python "$ROOT/server.py"
[ -z "${DISPLAY:-}" ] || exec "$@"
# xvfb-run folds stderr into stdout, which would corrupt the protocol stream,
# so the server's log is routed around it through descriptor 3.
exec xvfb-run -a sh -c 'exec "$@" 2>&3' sh "$@" 3>&2
