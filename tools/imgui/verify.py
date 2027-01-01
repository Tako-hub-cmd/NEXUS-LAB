"""End-to-end check of the imgui-mcp integration: rendering, input, animation and C++ export."""
import asyncio
import json

from design import COLORS, OUT, STYLE
from mcp_client import connect


def find(state, wid):
    if isinstance(state, dict):
        if state.get("id") == wid:
            return state
        state = list(state.values())
    for v in state if isinstance(state, list) else ():
        if isinstance(v, (dict, list)) and (hit := find(v, wid)):
            return hit
    return None


async def main():
    async with connect() as m:
        for k, v in COLORS.items():
            await m.call("set_theme_color", col_name=k, color=v)
        for k, v in STYLE.items():
            await m.call("set_style_var", var_name=k, value=v)
        await m.call("create_window", id="w", title="NEXUS LAB", x=40, y=40, w=420, h=300)
        for a in (dict(id="esp", widget_type="checkbox", label="Enable ESP", checked=False), dict(id="dist", widget_type="slider_float", label="Max distance", value=10, min=10, max=150),
                  dict(id="style", widget_type="combo", label="Style", items=["Corner box", "2D box"], selected=0), dict(id="go", widget_type="button", label="Apply")):
            await m.call("add_widget", window="w", **a)
        await asyncio.sleep(.2)
        await m.shot(OUT / "verify_before.png")
        await m.call("click_widget", window="w", id="esp")
        await m.call("animate", window="w", widget="dist", property="value", **{"from": 10, "to": 120}, duration=.3, ease="ease_out")
        await asyncio.sleep(.7)
        state = json.loads(await m.call("export_json"))["json"]
        await m.shot(OUT / "verify_after.png")
        esp, dist = find(state, "esp"), find(state, "dist")
        print("state", json.dumps(esp)[:300])
        assert esp.get("checked") is True, "click did not toggle the checkbox"
        assert "120" in json.dumps(dist), dist
        assert (OUT / "verify_before.png").read_bytes() != (OUT / "verify_after.png").read_bytes()
        await m.call("export_cpp", path=str(OUT / "verify.cpp"))
        print("click, animation, screenshot, export: ok")


asyncio.run(main())
