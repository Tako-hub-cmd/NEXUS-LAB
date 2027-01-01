# Dear ImGui design tools

Optional. The web app does not need anything in this folder. It holds interface studies that were drawn
with Dear ImGui through [imgui-mcp](https://github.com/SaloQT/imgui-mcp), and their C++ export. They only
show the look of NEXUS LAB; no scene contains a function that touches another program.

| File | Purpose |
| --- | --- |
| `launch.sh` | Starts the MCP server, with a virtual display if there is none |
| `mcp_client.py` | Calls the server through the official MCP SDK |
| `design.py` | Draws the scenes `internal`, `external`, `shell`; writes PNG, JSON and raw C++ to `output/` |
| `postprocess.py` | Repairs and completes the exported C++, writes `cpp/` |
| `verify.py` | Checks widget creation, clicks, animation, screenshots and export |
| `cpp/` | Reusable C++17: `nexus_ui.h` (theme) and one file per scene. `cpp/test.sh` compiles and runs them |

The scenes are the first design round. The final interface follows a later mock-up and lives in `src/`.

## Set up

Needs CMake, a C++17 compiler, SDL2 and OpenGL headers, Xvfb (headless only) and [uv](https://docs.astral.sh/uv/).

```sh
git clone https://github.com/SaloQT/imgui-mcp ~/imgui-mcp      # tested: commit 9bb5a2f, version 1.1.0
cmake -S ~/imgui-mcp -B ~/imgui-mcp/build -DCMAKE_BUILD_TYPE=Release
cmake --build ~/imgui-mcp/build
export IMGUI_MCP_HOME=~/imgui-mcp
```

Do not run the repository's `setup.sh` if you only want this project configured: it also edits the
global settings of about a dozen editors and assistants.

`.mcp.json` in the project root registers the server as `imgui`. Claude Code asks once before it uses a
project server: start `claude` in this folder and approve it. Any other MCP client can use

```json
{ "mcpServers": { "imgui": { "command": "sh", "args": ["tools/imgui/launch.sh"] } } }
```

## Use

```sh
RUN="uv run --frozen --project $IMGUI_MCP_HOME python"
$RUN tools/imgui/verify.py                     # is everything working?
uvx --from fonttools python tools/imgui/fonts.py <Inter font> <lucide.ttf> tools/imgui/output/fonts
$RUN tools/imgui/design.py && $RUN tools/imgui/postprocess.py
tools/imgui/cpp/test.sh
```

## Known exporter defects (1.1.0)

`imgui_export_cpp` writes float literals like `3f`, which is not valid C++, and leaves out window positions,
flags, theme, draw layers, tables and colour buttons. `postprocess.py` adds them from the JSON export.
Labels contain Lucide icons from a private Unicode range, so load a font that includes them.
