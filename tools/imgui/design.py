"""NEXUS LAB interface design, rendered with Dear ImGui through imgui-mcp.

Usage: design.py [scene ...]   scenes: internal, external, shell
Writes PNG screenshots and the exported C++ to tools/imgui/output.
"""
import asyncio
import json
import math
import sys
from pathlib import Path

from mcp_client import HERE, connect

OUT = HERE / "output"
FONTS = OUT / "fonts"
W, H = 1280, 760

ICON = dict(eye=0xE0BA, radar=0xE497, aim=0xE0AC, users=0xE1A4, save=0xE14D, shield=0xE1FF, settings=0xE154, search=0xE151,
            chevron=0xE06F, dash=0xE1C1, play=0xE13C, pause=0xE12E, restart=0xE148, box=0xE061, person=0xE21E, target=0xE180,
            sliders=0xE29A, minus=0xE11C, close=0xE1B2, folder=0xE247, plus=0xE13D, activity=0xE038, monitor=0xE11D)
I = {k: chr(v) for k, v in ICON.items()}


def c(hex_, a=1.0):
    return [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)] + [a]


BG, BG2, PANEL, UP, LINE = "#080A0D", "#0D1117", "#11161D", "#171D26", "#252D38"
TEXT, DIM, MUTE = "#E5EAF0", "#84909E", "#596575"
RED, RED2, GREEN, YELLOW, BLUE = "#E5484D", "#FF5A60", "#48C78E", "#E8B34B", "#5299D8"

COLORS = {
    "Text": c(TEXT), "TextDisabled": c(DIM), "WindowBg": c(PANEL, 0), "ChildBg": c(PANEL, 0), "PopupBg": c(UP), "Border": c(LINE),
    "FrameBg": c(UP), "FrameBgHovered": c("#1E2631"), "FrameBgActive": c("#232C38"), "CheckMark": c(TEXT), "CheckboxSelectedBg": c("#B93A3F"), "SliderGrab": c(RED),
    "SliderGrabActive": c(RED2), "Button": c(UP), "ButtonHovered": c("#1E2631"), "ButtonActive": c("#232C38"), "Header": c(UP),
    "HeaderHovered": c("#1B222C"), "HeaderActive": c("#232C38"), "Separator": c(LINE), "Tab": c(PANEL, 0), "TabHovered": c(UP),
    "TabSelected": c(UP), "TabSelectedOverline": c(RED), "TableHeaderBg": c(BG2), "TableBorderStrong": c(LINE),
    "TableBorderLight": c(LINE, 0.6), "TableRowBgAlt": c(UP, 0.35), "PlotLines": c(RED), "ScrollbarBg": c(BG, 0), "ScrollbarGrab": c(LINE),
}
STYLE = {"FrameRounding": 2, "WindowRounding": 0, "GrabRounding": 1, "TabRounding": 2, "ChildRounding": 2, "PopupRounding": 2, "GrabMinSize": 8,
         "FramePadding": [8, 3], "ItemSpacing": [8, 7], "WindowPadding": [0, 0], "FrameBorderSize": 1, "WindowBorderSize": 0,
         "ScrollbarSize": 8, "CellPadding": [8, 5]}


# --- drawing vocabulary -----------------------------------------------------
def rect(x, y, w, h, col, a=1.0):
    return {"type": "rect_filled", "p1": [x, y], "p2": [x + w, y + h], "color": c(col, a)}


def frame(x, y, w, h, col=LINE, a=1.0, t=1.0):
    return {"type": "rect", "p1": [x, y], "p2": [x + w, y + h], "color": c(col, a), "thickness": t}


def line(x0, y0, x1, y1, col=LINE, a=1.0, t=1.0):
    return {"type": "line", "p1": [x0, y0], "p2": [x1, y1], "color": c(col, a), "thickness": t}


def text(x, y, s, col=TEXT, a=1.0):
    return {"type": "text", "p1": [x, y], "text": s, "color": c(col, a)}


def circle(x, y, r, col=LINE, a=1.0, t=1.0, fill=False):
    return {"type": "circle_filled" if fill else "circle", "p1": [x, y], "p2": [r, r], "color": c(col, a), "thickness": t, "num_segments": 48}


def poly(pts, col, a=1.0, t=1.0):
    return [line(*p, *q, col, a, t) for p, q in zip(pts, pts[1:])]


def logo(x, y, s=1.0):
    """The mark: an N whose top right corner is an aiming bracket."""
    return [*poly([(x, y + 16 * s), (x, y), (x + 13 * s, y + 16 * s), (x + 13 * s, y + 7 * s)], TEXT, t=2.2 * s),
            *poly([(x + 9 * s, y), (x + 17 * s, y), (x + 17 * s, y + 6 * s)], RED, t=2 * s)]


def group(x, y, w, h, title):
    return [rect(x, y, w, h, PANEL), frame(x, y, w, h), line(x + 1, y + 29, x + w - 1, y + 29, LINE, 0.7), text(x + 12, y + 8, title)]


# --- widgets ----------------------------------------------------------------
class Scene:
    def __init__(self, canvas):
        self.m, self.n = canvas, 0

    def uid(self, kind):
        self.n += 1
        return f"{kind}_{self.n}"

    async def window(self, wid, x, y, w, h, flags=()):
        await self.m.call("create_window", id=wid, title=wid, x=x, y=y, w=w, h=h,
                          flags=["no_title_bar", "no_resize", "no_move", "no_collapse", *flags])

    async def draw(self, wid, cmds, layer="bg"):
        for i in range(0, len(cmds), 500):
            await self.m.call("draw", window=wid, id=layer, commands=cmds[i:i + 500])

    async def add(self, wid, kind, **kw):
        await self.m.call("add_widget", window=wid, id=kw.pop("id", None) or self.uid(kind), widget_type=kind, **kw)

    async def checks(self, wid, items):
        for label, on in items:
            await self.add(wid, "checkbox", label=label, checked=on)

    async def slider(self, wid, label, v, lo, hi, fmt="%.0f"):
        await self.add(wid, "text_disabled", content=label)
        await self.add(wid, "slider_float", label=f"##{label}", value=v, min=lo, max=hi, format=fmt)

    async def nav(self, wid, x, y, w, items, active=0):
        await self.window(wid, x + 8, y, w - 16, len(items) * 34 + 8)
        for i, (icon, label) in enumerate(items):
            await self.add(wid, "selectable", label=f"  {I[icon]}    {label}", checked=i == active)
            await self.add(wid, "dummy", size=[1, 3])
        await self.draw(wid, [rect(x + 8, y + active * 34, 2, 17, RED)], "active")

    async def tabs(self, wid, x, y, w, labels):
        # Window taller than the bar: the lower part is transparent and never draws.
        await self.window(wid, x, y, w, 60)
        await self.add(wid, "tab_bar", id=f"{wid}_bar", children=[{"id": f"{wid}_{i}", "widget_type": "tab_item", "label": t} for i, t in enumerate(labels)])

    async def combo(self, wid, label, items, sel=0):
        await self.add(wid, "text_disabled", content=label)
        await self.add(wid, "combo", label=f"##{label}", items=items, selected=sel)

    async def color(self, wid, label, hex_):
        await self.add(wid, "color_button", label=f"##{label}", color=c(hex_), size=[26, 16])
        await self.add(wid, "same_line")
        await self.add(wid, "dummy", size=[2, 1])
        await self.add(wid, "same_line")
        await self.add(wid, "text_disabled", content=label)

    async def body(self, wid, x, y, w, h):
        """Content area of a group. Dear ImGui gives items 65% of the window by default, so the
        window is widened until an item spans the visible width."""
        await self.window(wid, x, y, w / .65, h)


def soldier(cx, top, h, col=TEXT, box=GREEN):
    """ESP preview figure; proportions follow the in-app skeleton."""
    u = h / 1.82
    P = lambda x, y: (cx + x * u, top + (1.82 - y) * u)
    j = dict(head=P(0, 1.68), neck=P(0, 1.5), chest=P(0.01, 1.28), hip=P(0, 0.94), ls=P(-.2, 1.44), le=P(-.3, 1.2), lh=P(-.08, 1.16),
             rs=P(.2, 1.44), re=P(.31, 1.18), rh=P(.1, 1.1), lt=P(-.1, .9), lk=P(-.16, .49), lf=P(-.2, .07), rt=P(.1, .9), rk=P(.15, .48), rf=P(.19, .07))
    body = "#2A323D"
    out = []
    for a, b, t in [("neck", "hip", .33), ("ls", "le", .12), ("le", "lh", .1), ("rs", "re", .12), ("re", "rh", .1), ("lt", "lk", .17), ("lk", "lf", .13),
                    ("rt", "rk", .17), ("rk", "rf", .13), ("ls", "rs", .14)]:
        out += [line(*j[a], *j[b], body, 1, t * u), circle(*j[a], t * u / 2, body, fill=True), circle(*j[b], t * u / 2, body, fill=True)]
    out.append(circle(*j["head"], .125 * u, body, fill=True))
    for a, b in [("head", "neck"), ("neck", "hip"), ("neck", "ls"), ("ls", "le"), ("le", "lh"), ("neck", "rs"), ("rs", "re"), ("re", "rh"),
                 ("hip", "lt"), ("lt", "lk"), ("lk", "lf"), ("hip", "rt"), ("rt", "rk"), ("rk", "rf")]:
        out.append(line(*j[a], *j[b], col, .95, 1.5))
    x0, y0, x1, y1 = cx - .4 * u, top - .02 * u, cx + .4 * u, top + 1.84 * u
    k = .2 * u
    for x, y, sx, sy in [(x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1)]:
        out += [line(x, y, x + k * sx, y, box, 1, 1.6), line(x, y, x, y + k * sy, box, 1, 1.6)]
    out += [rect(x0 - 8, y0, 3, y1 - y0, "#000000", .6), rect(x0 - 8, y0 + (y1 - y0) * .22, 3, (y1 - y0) * .78, GREEN)]
    return out, (x0, y0, x1, y1)


def radar(cx, cy, r, rot=0.4):
    out = [circle(cx, cy, r, BG2, fill=True)]
    for k in (1, .66, .33):
        out.append(circle(cx, cy, r * k, LINE))
    out += [line(cx - r, cy, cx + r, cy, LINE, .7), line(cx, cy - r, cx, cy + r, LINE, .7)]
    fan = [math.radians(d) for d in range(-40, 41, 10)]
    at = lambda a: [cx + math.sin(a) * r, cy - math.cos(a) * r]
    out += [{"type": "triangle_filled", "p1": [cx, cy], "p2": at(a), "p3": at(b), "color": c(TEXT, .05)} for a, b in zip(fan, fan[1:])]
    for x, y, col, yaw in [(-.35, -.52, RED, .4), (.28, -.7, RED, 2.5), (.62, -.12, RED, 4), (-.72, .1, RED, 1.2), (-.2, .38, BLUE, 0), (.3, .45, BLUE, .6), (.5, .7, BLUE, 5.6)]:
        px, py = cx + x * r, cy + y * r
        out += [line(px, py, px + math.sin(yaw) * 10, py - math.cos(yaw) * 10, col, .8, 1.5), circle(px, py, 3.5, col, fill=True)]
    out.append({"type": "triangle_filled", "p1": [cx, cy - 7], "p2": [cx - 5, cy + 5], "p3": [cx + 5, cy + 5], "color": c(TEXT)})
    return out


def backdrop():
    """Neutral stand-in for the 3D view; the real one is rendered by the simulation."""
    out = [{"type": "rect_gradient", "p1": [0, 0], "p2": [W, H * .55], "color": c("#3A444F"), "color2": c("#3A444F"), "color3": c("#6E757A"), "color4": c("#6E757A")},
           {"type": "rect_gradient", "p1": [0, H * .55], "p2": [W, H], "color": c("#4C5053"), "color2": c("#4C5053"), "color3": c("#25282C"), "color4": c("#25282C")}]
    for x, y, w, h, col in [(0, 250, 190, 190, "#4D555B"), (980, 210, 300, 240, "#474F56"), (560, 330, 180, 100, "#565E63"), (1090, 360, 190, 130, "#5A3A35")]:
        out.append(rect(x, y, w, h, col))
    return out


NAV = [("eye", "Visuals"), ("radar", "Radar"), ("aim", "Aim"), ("users", "Players"), ("save", "Configs"), ("settings", "Settings")]


async def internal(m):
    s = Scene(m)
    X, Y, MW, MH = 190, 90, 900, 576
    await s.window("scene", 0, 0, W, H)
    await s.draw("scene", backdrop())
    await s.window("menu", X, Y, MW, MH)
    nav_w, head = 150, 46
    d = [rect(X, Y, MW, MH, BG2, .97), rect(X, Y, nav_w, MH, BG, .6), frame(X, Y, MW, MH), line(X + nav_w, Y + 2, X + nav_w, Y + MH - 32),
         line(X + nav_w, Y + head, X + MW, Y + head), rect(X, Y, MW, 2, RED), *logo(X + 16, Y + 17), text(X + 44, Y + 12, "NEXUS LAB"),
         text(X + 44, Y + 28, "Internal", MUTE), line(X, Y + MH - 32, X + MW, Y + MH - 32), circle(X + 20, Y + MH - 16, 3, GREEN, fill=True),
         text(X + 30, Y + MH - 24, "Running", DIM), text(X + nav_w + 14, Y + MH - 24, "Compound 07", DIM), text(X + nav_w + 118, Y + MH - 24, "10 bots", DIM),
         text(X + nav_w + 186, Y + MH - 24, "Config: Default", DIM), text(X + MW - 94, Y + MH - 24, "INS to close", MUTE)]
    await s.draw("menu", d)
    await s.nav("nav", X, Y + 62, nav_w, NAV)
    await s.tabs("tabs", X + nav_w + 14, Y + 18, 520, ["Player ESP", "Indicators", "Colors", "Crosshair"])

    gx, gy, gw, pad = X + nav_w + 14, Y + head + 14, 232, 12
    col2, col3 = gx + gw + 12, gx + 2 * (gw + 12)
    pw = X + MW - 14 - col3
    await s.draw("menu", [*group(gx, gy, gw, 222, "Player ESP"), *group(gx, gy + 234, gw, 222, "Filters"),
                          *group(col2, gy, gw, 292, "Bounding box"), *group(col2, gy + 304, gw, 152, "Skeleton"), *group(col3, gy, pw, 456, "Preview")], "groups")
    iw = gw - 2 * pad
    await s.body("g1", gx + pad, gy + 40, iw, 190)
    await s.checks("g1", [("Enable ESP", True), ("Names", True), ("Health bar", True), ("Distance", True)])
    await s.slider("g1", "Max distance", 120, 10, 150, "%.0f m")
    await s.body("g2", gx + pad, gy + 274, iw, 164)
    await s.checks("g2", [("Enemies", True), ("Friendlies", True), ("Visible only", False)])
    await s.slider("g2", "Text size", 11, 8, 18, "%.0f px")
    await s.body("g3", col2 + pad, gy + 40, iw, 248)
    await s.checks("g3", [("Enable boxes", True), ("Color by visibility", True)])
    await s.combo("g3", "Style", ["Corner box", "2D box", "Filled box", "Outlined box"])
    await s.slider("g3", "Opacity", 95, 10, 100, "%.0f %%")
    await s.slider("g3", "Thickness", 1.5, .5, 5, "%.1f px")
    await s.body("g4", col2 + pad, gy + 344, iw, 108)
    await s.checks("g4", [("Enable skeleton", True), ("Joint markers", False)])
    await s.color("g4", "Line color", TEXT)
    fig, (x0, y0, x1, y1) = soldier(col3 + pw / 2, gy + 72, 290)
    await s.draw("menu", [*fig, text((x0 + x1) / 2 - 20, y0 - 20, "Kestrel"), text((x0 + x1) / 2 - 13, y1 + 5, "24 m", YELLOW)], "preview")
    await s.body("pv", col3 + pad, gy + 420, pw - 2 * pad, 30)
    await s.add("pv", "combo", label="##state", items=["Target visible", "Target behind cover"], selected=0)
    return ["nav", "tabs", "g1", "g2", "g3", "g4", "pv"]


def os_window(x, y, w, h, title, icon=None):
    """External mode uses neutral desktop-style windows instead of the overlay panel."""
    return [rect(x, y, w, h, PANEL), rect(x, y, w, 30, UP), frame(x, y, w, h), line(x, y + 30, x + w, y + 30),
            *([text(x + 10, y + 8, I[icon], DIM)] if icon else []), text(x + (32 if icon else 12), y + 7, title), text(x + w - 46, y + 8, I["minus"], DIM), text(x + w - 24, y + 8, I["close"], DIM)]


async def external(m):
    s = Scene(m)
    await s.window("desk", 0, 0, W, H)
    dots = [rect(x, y, 1, 1, LINE, .8) for x in range(20, W, 40) for y in range(20, H - 40, 40)]
    await s.draw("desk", [rect(0, 0, W, H, BG)])
    await s.draw("desk", dots)
    gx, gy, gw, gh = 14, 14, 850, 508
    fig, _ = soldier(gx + 420, gy + 180, 190)
    clip = [{**k, "p1": [gx + k["p1"][0] * gw / W, gy + 31 + k["p1"][1] * (gh - 31) / H], "p2": [gx + k["p2"][0] * gw / W, gy + 31 + k["p2"][1] * (gh - 31) / H]} for k in backdrop()]
    await s.draw("desk", [*os_window(gx, gy, gw, gh, "Simulation   Compound 07", "monitor"), *clip, *fig,
                          *[line(gx + gw / 2 + a, gy + 270 + b, gx + gw / 2 + a * 2.4, gy + 270 + b * 2.4, TEXT, .9, 1.5) for a, b in ((-5, 0), (5, 0), (0, -5), (0, 5))],
                          text(gx + gw - 92, gy + gh - 32, "30 / 150"), text(gx + 16, gy + gh - 32, "100 HP", GREEN)], "game")
    cx, cw = 878, 388
    await s.draw("desk", [*os_window(cx, 14, cw, 316, "Control panel", "sliders"), line(cx, 78, cx + cw, 78)], "ctl")
    await s.tabs("ctabs", cx + 10, 50, 370, ["Visuals", "Radar", "Aim", "Configs"])
    half = (cw - 36) / 2
    await s.body("c1", cx + 12, 90, half, 236)
    await s.checks("c1", [("Player ESP", True), ("Boxes", True), ("Skeleton", True), ("Names", True), ("Distance", True)])
    await s.slider("c1", "Max distance", 120, 10, 150, "%.0f m")
    await s.body("c2", cx + 24 + half, 90, half, 236)
    await s.combo("c2", "Box style", ["Corner box"])
    await s.slider("c2", "Opacity", 95, 10, 100, "%.0f %%")
    for n, h in (("Visible", GREEN), ("Hidden", RED), ("Friendly", BLUE)):
        await s.color("c2", n, h)
    ry = 344
    await s.draw("desk", [*os_window(cx, ry, cw, 366, "Radar", "radar"), *radar(cx + cw / 2, ry + 180, 136), text(cx + 12, ry + 42, "35 m", DIM), text(cx + cw - 82, ry + 42, "Heading 342", DIM)], "radar")
    await s.body("rc", cx + 12, ry + 330, cw - 24, 30)
    await s.add("rc", "slider_float", label="##range", value=35, min=10, max=80, format="Range %.0f m")
    py = 536
    await s.draw("desk", os_window(gx, py, gw, 174, "Players", "users"), "players")
    await s.window("pt", gx + 1, py + 31, gw - 2, 142)
    await s.add("pt", "table", label="players", columns=7, flags=(1 << 6) | (1 << 7) | (1 << 21), headers=["ID", "Name", "Team", "Health", "Distance", "Visibility", "Behavior"],
                rows=[["N-01", "Kestrel", "Bravo", "100", "24.1 m", "Visible", "Combat"], ["N-02", "Vektor", "Bravo", "74", "31.8 m", "Behind cover", "Patrol"],
                      ["N-03", "Halden", "Alpha", "100", "12.6 m", "Outside view", "Stationary"], ["N-04", "Brandt", "Bravo", "41", "47.0 m", "Behind cover", "Patrol"]])
    await s.draw("desk", [rect(0, H - 36, W, 36, BG2), line(0, H - 36, W, H - 36), *logo(16, H - 26, .95), text(44, H - 26, "External"),
                          *[k for i, (ic, t) in enumerate((("monitor", "Simulation"), ("sliders", "Control panel"), ("radar", "Radar"), ("users", "Players")))
                            for k in (rect(130 + i * 136, H - 30, 128, 24, UP), rect(130 + i * 136, H - 7, 128, 1, RED), text(140 + i * 136, H - 25, I[ic], DIM), text(162 + i * 136, H - 25, t))],
                          circle(W - 156, H - 18, 3, GREEN, fill=True), text(W - 144, H - 26, "Synchronized", DIM), text(W - 50, H - 26, "60 fps", DIM)], "bar")
    return ["ctabs", "c1", "c2", "rc", "pt"]


async def shell(m):
    s = Scene(m)
    nav_w, top = 188, 44
    await s.window("app", 0, 0, W, H)
    await s.draw("app", [rect(0, 0, W, H, BG), rect(0, 0, nav_w, H, BG2), rect(0, 0, W, top, BG2), line(nav_w, top, nav_w, H), line(0, top, W, top),
                         *logo(18, 14), text(46, 14, "NEXUS LAB"), text(124, 14, "1.0.0", MUTE), circle(nav_w + 20, 22, 3, GREEN, fill=True), text(nav_w + 30, 14, "Simulation running", DIM),
                         text(nav_w + 176, 14, "Internal mode", DIM), text(W - 250, 14, "Default", DIM), text(W - 166, 14, "60 fps", DIM), text(W - 34, 14, I["settings"], DIM)])
    await s.nav("nav", 8, 58, nav_w - 16, [("dash", "Dashboard"), ("play", "Live Simulation"), ("eye", "Visuals"), ("radar", "Radar"), ("aim", "Aim Lab"), ("users", "Players"),
                                             ("save", "Config Manager"), ("shield", "Detection Lab"), ("settings", "Settings")])
    x, y, fw, fh = nav_w + 16, top + 16, 690, 400
    fig, _ = soldier(x + 320, y + 130, 180)
    bg = [{**k, "p1": [x + k["p1"][0] * fw / W, y + k["p1"][1] * fh / H], "p2": [x + k["p2"][0] * fw / W, y + k["p2"][1] * fh / H]} for k in backdrop()]
    rx, rw = x + fw + 14, W - 16 - (x + fw + 14)
    status = [("Application", "Ready", GREEN), ("Simulation", "Running", GREEN), ("Mode", "Internal", TEXT), ("Map", "Compound 07", TEXT), ("Players", "11", TEXT), ("Active bots", "10", TEXT), ("Frame rate", "60 fps", TEXT), ("Configuration", "Default", TEXT)]
    rows = [k for i, (a, b, col) in enumerate(status) for k in (text(rx + 12, y + 40 + i * 26, a, DIM), text(rx + 150, y + 40 + i * 26, b, col), line(rx + 12, y + 60 + i * 26, rx + rw - 12, y + 60 + i * 26, LINE, .5))]
    await s.draw("app", [*bg, *fig, frame(x, y, fw, fh), *group(rx, y, rw, 256, "System status"), *rows, *group(rx, y + 270, rw, H - 16 - y - 270, "Radar"), *radar(rx + rw / 2, y + 270 + 196, 148)], "feed")
    by = y + fh + 14
    await s.draw("app", [*group(x, by, 300, H - 16 - by, "Quick actions"), *group(x + 314, by, fw - 314, H - 16 - by, "Recent activity")], "low")
    await s.window("qa", x + 12, by + 42, 280, 200)
    for i, (ic, t) in enumerate((("play", "Start"), ("pause", "Pause"), ("restart", "Restart"), ("monitor", "Open live"), ("eye", "Visuals"), ("radar", "Radar"), ("shield", "Detection"))):
        await s.add("qa", "button", label=f"{I[ic]}  {t}##{i}", size=[134, 32], enabled=t != "Start")
        if i % 2 == 0 and i < 6:
            for kind, kw in (("same_line", {}), ("dummy", {"size": [8, 1]}), ("same_line", {})):
                await s.add("qa", kind, **kw)
    await s.window("log", x + 314 + 1, by + 32, fw - 316, 200)
    await s.add("log", "table", label="log", columns=2, flags=(1 << 7) | (1 << 21), rows=[["14:02:11", "Configuration Default loaded"], ["14:02:09", "Radar activated"], ["14:02:08", "Bot N-10 Brandt spawned"],
                                                                                 ["14:02:08", "Simulation initialized"], ["14:02:06", "Application started"]])
    return ["nav", "qa", "log"]


SCENES = {"internal": internal, "external": external, "shell": shell}


async def main(names):
    OUT.mkdir(exist_ok=True)
    for name in names:
        async with connect() as m:
            await m.call("set_viewport_size", width=W, height=H)
            await m.call("load_font", id="ui", path=str(FONTS / "inter.otf"), size_pixels=14)
            await m.call("load_font", id="icons", path=str(FONTS / "icons.ttf"), size_pixels=15, glyph_ranges="unicode", merge_into="ui")
            await m.call("set_font", id="ui")
            await m.call("set_background", color=c(BG)[:3])
            for k, v in COLORS.items():
                await m.call("set_theme_color", col_name=k, color=v)
            for k, v in STYLE.items():
                await m.call("set_style_var", var_name=k, value=v)
            order = await SCENES[name](m)
            for i, wid in enumerate(order or []):
                await m.call("set_window_layer", window=wid, layer=i + 1)
            await asyncio.sleep(.5)
            await m.shot(OUT / f"{name}.png")
            await m.call("export_cpp", path=str(OUT / f"{name}.cpp"))
            (OUT / f"{name}.json").write_text(await m.call("export_json"))
            print(name, "ok")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1:] or list(SCENES)))
