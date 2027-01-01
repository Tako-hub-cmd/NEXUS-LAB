#!/bin/sh
# Compile test for the exported C++: cpp/test.sh [build directory]
set -eu
HERE="$(cd "$(dirname "$0")" && pwd)"
V="${IMGUI_MCP_HOME:-/home/user/saloqt/imgui-mcp}/vendor"
OUT="${1:-$(mktemp -d)}"
c++ -std=c++17 -O0 -Wall -I"$V" -I"$HERE" "$HERE"/*.cpp "$V"/imgui.cpp "$V"/imgui_draw.cpp "$V"/imgui_tables.cpp "$V"/imgui_widgets.cpp -o "$OUT/nexus_ui_test"
"$OUT/nexus_ui_test"
