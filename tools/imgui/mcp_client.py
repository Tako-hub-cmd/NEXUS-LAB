"""Thin client for imgui-mcp: every call goes through the official MCP SDK over stdio."""
import os
import struct
import zlib
from contextlib import asynccontextmanager
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

HERE = Path(__file__).resolve().parent


class Canvas:
    def __init__(self, session: ClientSession):
        self.session = session

    async def call(self, tool: str, **args):
        result = await self.session.call_tool(f"imgui_{tool}", args)
        text = result.content[0].text if result.content else ""
        if result.isError:
            raise RuntimeError(f"imgui_{tool}: " + " ".join(text.split())[:300])
        return text

    async def shot(self, path: Path) -> None:
        bmp = path.with_suffix(".bmp")
        await self.call("screenshot", path=str(bmp))
        bmp_to_png(bmp, path)
        bmp.unlink()


@asynccontextmanager
async def connect():
    env = {k: os.environ[k] for k in ("PATH", "HOME", "DISPLAY", "IMGUI_MCP_HOME") if k in os.environ}
    params = StdioServerParameters(command="sh", args=[str(HERE / "launch.sh")], env=env)
    with open(os.devnull, "w") as quiet:
        async with stdio_client(params, errlog=quiet) as (r, w), ClientSession(r, w) as session:
            await session.initialize()
            yield Canvas(session)


def bmp_to_png(src: Path, dst: Path) -> None:
    data = src.read_bytes()
    offset, = struct.unpack_from("<I", data, 10)
    w, h = struct.unpack_from("<ii", data, 18)
    bpp, = struct.unpack_from("<H", data, 28)
    n = bpp // 8
    stride = (w * n + 3) & ~3
    rows = bytearray()
    for y in range(abs(h)):
        row = data[offset + stride * (abs(h) - 1 - y if h > 0 else y):][: w * n]
        rgb = bytearray(w * 3)
        rgb[0::3], rgb[1::3], rgb[2::3] = row[2::n], row[1::n], row[0::n]
        rows += b"\0" + rgb

    def chunk(kind: bytes, body: bytes) -> bytes:
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))

    dst.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, abs(h), 8, 2, 0, 0, 0))
                    + chunk(b"IDAT", zlib.compress(bytes(rows), 6)) + chunk(b"IEND", b""))
