"""Models the 3D chess set and renders it, one picture per piece, colour and finish.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -t 6 \
        -P scripts/render-pieces.py -- OUT_FOLDER [finish,finish] [pieces, e.g. kn] [w or b]

Each piece is described as a solid ("how far is this point from the surface?"), turned into
a mesh, then photographed by one camera under one set of lights. One unit is one square.
Colours come from src/lib/themes.ts, so the set follows the app's own finishes.
"""

import math
import os
import re
import subprocess
import sys

import bpy
import numpy as np
import openvdb

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index("--") + 1 :]
OUT = os.path.abspath(ARGS[0])
WANT = ARGS[1].split(",") if len(ARGS) > 1 and ARGS[1] != "all" else None
PIECES = ARGS[2] if len(ARGS) > 2 else "pnbrqk"
SIDES = ARGS[3] if len(ARGS) > 3 else "wb"

STEP = 0.0065  # size of a building block
PITCH = math.radians(33)  # how far the camera looks down
VIEW = 1.2  # squares across the picture: a bit over one, so shadows aren't cut off
SIZE = 0.93  # how much of its square a king fills
RENDER, FINAL, SAMPLES = 512, 256, 40

# ── Solids ───────────────────────────────────────────────

axis = lambda a, b: np.arange(a, b, STEP, dtype=np.float32)
LOW = (-0.45, -0.45, -0.03)
X, Y, Z = np.meshgrid(axis(-0.45, 0.45), axis(-0.45, 0.45), axis(-0.03, 1.12), indexing="ij")
R = np.sqrt(X * X + Y * Y)


def join(a, b, k=0.02):
    """Two solids as one, with the seam softened by k."""
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def cut(a, b, k=0.012):
    return -join(-a, b, k)


def disc(r, lo, hi, soft=0.03):
    dx, dz = R - (r - soft), np.abs(Z - (lo + hi) / 2) - ((hi - lo) / 2 - soft)
    return np.hypot(np.maximum(dx, 0), np.maximum(dz, 0)) + np.minimum(np.maximum(dx, dz), 0) - soft


def box(x, y, z, w, d, h, soft=0.015):
    q = [np.abs(X - x) - w / 2 + soft, np.abs(Y - y) - d / 2 + soft, np.abs(Z - z) - h / 2 + soft]
    out = np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q))
    return out + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - soft


def ball(x, y, z, r, tall=1.0):
    return (np.sqrt((X - x) ** 2 + (Y - y) ** 2 + ((Z - z) / tall) ** 2) - r) * min(1, tall)


def turned(points):
    """A stem turned on a lathe: (height, radius) pairs joined by a smooth curve."""
    zs, rs = zip(*points)
    t = np.linspace(0, 1, 200)
    zz = np.linspace(zs[0], zs[-1], 200)
    rr = np.interp(zz, zs, rs)
    for _ in range(3):
        rr = np.convolve(np.pad(rr, 12, mode="edge"), np.ones(25) / 25, "valid")
    side = (R - np.interp(Z, zz, rr)) * 0.9
    return np.maximum(side, np.maximum(zs[0] - Z, Z - zs[-1]))


def foot(r):
    base = disc(r, 0, 0.105, 0.045)
    return join(base, disc(r * 0.8, 0.07, 0.165, 0.03), 0.012)


def pawn():
    s = join(foot(0.275), turned([(0.12, 0.2), (0.2, 0.135), (0.36, 0.085)]), 0.03)
    s = join(s, disc(0.158, 0.325, 0.375, 0.022), 0.012)
    return join(s, ball(0, 0, 0.485, 0.15), 0.012)


def rook():
    s = join(foot(0.315), turned([(0.12, 0.25), (0.22, 0.19), (0.46, 0.17)]), 0.03)
    s = join(s, disc(0.225, 0.4, 0.45, 0.02), 0.012)
    top = cut(disc(0.262, 0.44, 0.69, 0.028), disc(0.165, 0.575, 0.9, 0.02))
    for i in range(3):
        a = math.radians(i * 60)
        across = np.abs(-X * math.sin(a) + Y * math.cos(a)) - 0.042
        top = cut(top, np.maximum(across, 0.6 - Z))
    return join(s, top, 0.012)


def bishop():
    s = join(foot(0.3), turned([(0.12, 0.23), (0.22, 0.135), (0.47, 0.085)]), 0.03)
    s = join(s, disc(0.178, 0.43, 0.485, 0.025), 0.012)
    z = np.clip((Z - 0.47) / 0.38, 0, 1)
    mitre = 0.172 * np.sqrt(np.clip(np.sin(math.pi * z**0.78), 0, 1)) * (1 - 0.22 * z)
    head = np.maximum((R - mitre) * 0.7, np.maximum(0.47 - Z, Z - 0.85))
    slit = np.abs((X - 0.035) * 0.86 - (Z - 0.7) * 0.5) - 0.021
    head = cut(head, np.maximum(slit, 0.655 - Z), 0.01)
    s = join(s, head, 0.012)
    return join(s, ball(0, 0, 0.865, 0.052), 0.012)


def royal(r, top):
    s = join(foot(r), turned([(0.12, 0.26), (0.22, 0.165), (top, 0.108)]), 0.03)
    return join(s, disc(0.2, top - 0.05, top + 0.005, 0.025), 0.012)


def queen():
    s = royal(0.335, 0.46)
    cup = turned([(0.45, 0.115), (0.53, 0.14), (0.7, 0.235)])
    cup = cut(cup, ball(0, 0, 0.8, 0.17), 0.015)
    s = join(s, cup, 0.012)
    s = join(s, ball(0, 0, 0.65, 0.135), 0.012)
    s = join(s, ball(0, 0, 0.815, 0.06), 0.02)
    for i in range(8):
        a = math.radians(i * 45 + 22.5)
        s = join(s, ball(0.222 * math.cos(a), 0.222 * math.sin(a), 0.715, 0.055), 0.02)
    return s


def king():
    """Shorter in the body than the queen, so the cross can be big enough to see on a phone."""
    s = royal(0.345, 0.4)
    s = join(s, turned([(0.39, 0.125), (0.46, 0.15), (0.57, 0.205)]), 0.012)
    s = join(s, disc(0.218, 0.55, 0.605, 0.024), 0.012)
    s = join(s, ball(0, 0, 0.585, 0.165, 0.45), 0.012)
    s = join(s, box(0, 0, 0.795, 0.12, 0.1, 0.34, 0.02), 0.02)
    return join(s, box(0, 0, 0.825, 0.33, 0.1, 0.12, 0.02), 0.012)


# The horse, seen from the side and looking left.
HORSE = [
    (-0.2, 0.12), (-0.215, 0.25), (-0.17, 0.36), (-0.125, 0.45), (-0.2, 0.455), (-0.285, 0.41),
    (-0.355, 0.425), (-0.385, 0.49), (-0.355, 0.57), (-0.26, 0.655), (-0.19, 0.75), (-0.1, 0.815),
    (0.02, 0.815), (0.13, 0.745), (0.205, 0.62), (0.235, 0.46), (0.225, 0.3), (0.215, 0.12),
]  # fmt: skip
MANE = [
    (-0.12, 0.8), (-0.06, 0.875), (0.06, 0.87), (0.175, 0.79), (0.255, 0.66), (0.29, 0.5),
    (0.285, 0.34), (0.24, 0.24), (0.185, 0.27), (0.19, 0.42), (0.16, 0.57), (0.09, 0.69), (-0.02, 0.75),
]  # fmt: skip


def flat(points):
    """Distance to an outline drawn in the X-Z plane, below zero inside it."""
    p = np.array(points)
    n = len(p)
    curve = []
    for i in range(n):  # a smooth curve through every point
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % n], p[(i + 2) % n]
        for t in np.linspace(0, 1, 8, endpoint=False):
            curve.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    x, z = X[:, 0, :], Z[:, 0, :]
    best = np.full(x.shape, 9.0)
    inside = np.zeros(x.shape, bool)
    for (ax, az), (bx, bz) in zip(curve, curve[1:] + curve[:1]):
        ex, ez = bx - ax, bz - az
        t = np.clip(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez + 1e-12), 0, 1)
        best = np.minimum(best, np.hypot(x - ax - ex * t, z - az - ez * t))
        crosses = (az > z) != (bz > z)
        inside ^= crosses & (x < ex * (z - az) / (ez if abs(ez) > 1e-9 else 1e-9) + ax)
    return np.where(inside, -best, best).astype(np.float32)


def puffed(points, width, edge):
    """An outline given body, as if blown up: `width` half-thickness, rounded over `edge`."""
    d = flat(points)
    e = np.clip(-d / edge, 0, 1)
    w = width * np.sqrt(1 - (1 - e) ** 2)
    solid = np.abs(Y) - w[:, None, :]
    return np.where(d[:, None, :] > 0, np.hypot(d[:, None, :], np.abs(Y)), solid * 0.6)


def knight():
    x, z = X[:, 0, :], Z[:, 0, :]
    muzzle = np.clip((-0.12 - x) / 0.22, 0, 1) * (z > 0.38)
    width = 0.125 + 0.07 * np.clip((0.45 - z) / 0.3, 0, 1) - 0.035 * muzzle
    s = puffed(HORSE, width, 0.13)
    s = join(s, puffed(MANE, 0.06, 0.05), 0.012)
    side = np.abs(Y)
    s = join(s, np.sqrt((X + 0.13) ** 2 + (side - 0.05) ** 2 + (Z - 0.55) ** 2) - 0.105, 0.05)  # cheek
    # Ears: two leaning cones, hollowed in front.
    t = np.clip((Z - 0.76) / 0.145, 0, 1)
    ear = np.hypot(X + 0.085 - 0.02 * t, side - 0.075 - 0.012 * t) - 0.056 * (1 - t) ** 0.55
    ear = np.maximum(ear * 0.8, np.maximum(0.74 - Z, Z - 0.905))
    s = join(s, ear, 0.02)
    # Grooves between the locks of the mane.
    for i in range(5):
        a = math.radians(72 - i * 27)
        cx, cz = -0.02 + 0.29 * math.cos(a), 0.5 + 0.36 * math.sin(a)
        dx, dz = math.cos(a - 0.45), math.sin(a - 0.45)
        along = (X - cx) * dx + (Z - cz) * dz
        off = np.abs(-(X - cx) * dz + (Z - cz) * dx)
        s = cut(s, np.hypot(off, np.maximum(np.abs(along) - 0.09, 0) + np.maximum(0.03 - side, 0)) - 0.011, 0.014)
    s = cut(s, np.sqrt((X + 0.345) ** 2 + (side - 0.088) ** 2 + (Z - 0.52) ** 2) - 0.02, 0.012)  # nostril
    lip = np.abs((Z - 0.462) - 0.25 * (X + 0.36)) - 0.007
    s = cut(s, np.maximum(lip, np.maximum(X + 0.25, 0.04 - side)), 0.012)  # mouth
    return join(np.maximum(s, 0.1 - Z), foot(0.315), 0.025)


def eyes():
    return np.sqrt((X + 0.185) ** 2 + (Y + 0.116) ** 2 + (Z - 0.62) ** 2) - 0.034


SHAPES = {"p": pawn, "r": rook, "b": bishop, "q": queen, "k": king, "n": knight}


def mesh(name, solid):
    grid = openvdb.FloatGrid()
    grid.copyFromArray(np.clip(solid, -4 * STEP, 4 * STEP).astype(np.float32))
    points, quads = grid.convertToQuads(isovalue=0)
    m = bpy.data.meshes.new(name)
    m.from_pydata(points * STEP + np.array(LOW), [], quads[:, ::-1].tolist())
    m.validate()
    m.shade_smooth()
    ob = bpy.data.objects.new(name, m)
    bpy.context.scene.collection.objects.link(ob)
    smooth = ob.modifiers.new("smooth", "SMOOTH")
    smooth.factor, smooth.iterations = 0.5, 6
    return ob


# ── Colours and materials ────────────────────────────────


def finishes():
    text = open(os.path.join(HERE, "../src/lib/themes.ts")).read()
    text = text[text.index("export const FINISHES") :]
    text = text[: text.index("\n];")]
    out = {}
    for block in re.split(r"\n  \{\n", text)[1:]:
        name = re.search(r'id: "(\w+)"', block)[1]
        out[name] = {
            c: dict(re.findall(r'(\w+): "(#\w{6})"', re.search(rf"\n    {c}: \{{(.*)\}}", block)[1]))
            for c in "wb"
        }
    return out


def linear(hexed):
    c = np.array([int(hexed[i : i + 2], 16) / 255 for i in (1, 3, 5)])
    return (*np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4), 1.0)


def material(name, colour, **extra):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = colour
    for key, value in {"Roughness": 0.34, "Coat Weight": 0.5, "Coat Roughness": 0.12, **extra}.items():
        b.inputs[key].default_value = value
    return m


def wood(m, colour, depth):
    """Rings running up through the piece, as if it was cut from one block."""
    t = m.node_tree
    kinds = ("TexCoord", "Mapping", "TexWave", "ValToRGB")
    at, stretch, rings, ramp = (t.nodes.new(f"ShaderNode{n}") for n in kinds)
    stretch.inputs["Location"].default_value = (0.25, 0.3, 0)
    stretch.inputs["Rotation"].default_value = (0.12, 0.2, 0)
    stretch.inputs["Scale"].default_value = (1, 1, 0.16)
    rings.wave_type, rings.rings_direction = "RINGS", "Z"
    for key, value in {"Scale": 4.2, "Distortion": 3, "Detail": 3, "Detail Scale": 1.4}.items():
        rings.inputs[key].default_value = value
    deep = [c * depth**i for c, i in zip(colour, (1, 1.35, 1.9))]
    ramp.color_ramp.elements[0].color = (*deep, 1)
    ramp.color_ramp.elements[1].color = colour
    ramp.color_ramp.elements[1].position = 0.75
    t.links.new(at.outputs["Object"], stretch.inputs[0])
    t.links.new(stretch.outputs[0], rings.inputs[0])
    t.links.new(rings.outputs["Fac"], ramp.inputs[0])
    t.links.new(ramp.outputs[0], t.nodes["Principled BSDF"].inputs["Base Color"])


SPECIAL = {
    ("gold", "w"): {"Metallic": 0.72, "Roughness": 0.24, "Coat Weight": 0.3, "Emission Color": (1, 0.5, 0.06, 1), "Emission Strength": 0.2},
    ("gold", "b"): {"Roughness": 0.15, "Coat Weight": 1.0},
    ("ice", "w"): {"Roughness": 0.12, "Coat Weight": 1.0, "Subsurface Weight": 0.5, "Subsurface Scale": 0.1},
    ("ice", "b"): {"Roughness": 0.12, "Coat Weight": 1.0},
}

# ── The studio ───────────────────────────────────────────


def studio():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.render.resolution_x = sc.render.resolution_y = RENDER
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "Standard"  # so a finish keeps its own colour

    cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = VIEW / SIZE
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.rotation_euler = (math.pi / 2 - PITCH, 0, 0)
    look = np.array([0, math.cos(PITCH), -math.sin(PITCH)])
    up = np.array([0, math.sin(PITCH), math.cos(PITCH)])
    # The middle of every foot lands on the same spot, low in the square.
    cam.location = -look * 5 + up * 0.332

    def lamp(name, at, size, power, colour=(1, 1, 1)):
        data = bpy.data.lights.new(name, "AREA")
        data.size, data.energy, data.color = size, power, colour
        ob = bpy.data.objects.new(name, data)
        ob.location = at
        aim = bpy.data.objects.new(name + " aim", None)
        aim.location = (0, 0, 0.4)
        sc.collection.objects.link(aim)
        sc.collection.objects.link(ob)
        c = ob.constraints.new("TRACK_TO")
        c.target, c.track_axis, c.up_axis = aim, "TRACK_NEGATIVE_Z", "UP_Y"
        return ob

    lamp("key", (-1.7, -1.5, 3.6), 1.2, 125, (1, 0.97, 0.92))
    lamp("fill", (2.6, -2.2, 1.4), 2.5, 10, (0.9, 0.95, 1))
    lamp("rim", (1.6, 2.6, 2.6), 1.2, 95)
    world = bpy.data.worlds.new("world")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.8, 0.85, 1, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 0.27
    sc.world = world

    bpy.ops.mesh.primitive_plane_add(size=6)
    ground = bpy.context.object
    ground.is_shadow_catcher = True
    ground.visible_glossy = False
    return sc


def finish_picture(path, line):
    """Thin outline in the finish's own line colour, then down to size."""
    img = bpy.data.images.load(path)
    img.colorspace_settings.name = "Non-Color"
    a = np.empty(RENDER * RENDER * 4, np.float32)
    img.pixels.foreach_get(a)
    a = a.reshape(RENDER, RENDER, 4)
    bpy.data.images.remove(img)
    body = np.empty((RENDER, RENDER), np.float32)
    solid = bpy.data.images.load(path.replace(".png", ".mask.png"))
    solid.colorspace_settings.name = "Non-Color"
    flatmask = np.empty(RENDER * RENDER * 4, np.float32)
    solid.pixels.foreach_get(flatmask)
    bpy.data.images.remove(solid)
    body[:] = flatmask.reshape(RENDER, RENDER, 4)[..., 3]
    wide, reach = body.copy(), OUTLINE
    for dy in range(-reach, reach + 1):
        for dx in range(-reach, reach + 1):
            if 0 < dx * dx + dy * dy <= reach * reach + 1:
                wide = np.maximum(wide, np.roll(body, (dy, dx), (0, 1)))
    # The shadow fades out before it reaches the next square's piece.
    v, u = np.mgrid[0:RENDER, 0:RENDER] / RENDER * VIEW - VIEW / 2
    far = np.clip((np.hypot(u, (v + 0.27) * 1.3) - 0.3) / 0.27, 0, 1)
    a[..., 3] *= np.maximum(body, (1 - far) ** 1.5)
    rgb, alpha = a[..., :3] * a[..., 3:], a[..., 3]
    ink = np.array([int(line[i : i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)
    under = wide * 0.85
    out_a = alpha + under * (1 - alpha)
    # Inside the piece its own picture wins; the outline only shows around it.
    out = rgb + ink * (under * (1 - alpha))[..., None]
    k = RENDER // FINAL
    shrink = lambda v: v.reshape(FINAL, k, FINAL, k, -1).mean((1, 3))
    out, out_a = shrink(out), shrink(out_a[..., None])
    done = np.concatenate([out / np.maximum(out_a, 1e-4), out_a], -1)
    done = np.clip(done, 0, 1).astype(np.float32)
    img = bpy.data.images.new("out", FINAL, FINAL, alpha=True)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(done.ravel())
    img.filepath_raw, img.file_format = path, "PNG"
    img.save()
    bpy.data.images.remove(img)
    os.remove(path.replace(".png", ".mask.png"))


OUTLINE = 3  # in render pixels


def main():
    sc = studio()
    ground = bpy.data.objects["Plane"]
    sets = {}
    for t in PIECES:
        obs = [mesh(t, SHAPES[t]())]
        if t == "n":
            obs.append(mesh("eyes", eyes()))
            for ob in obs:
                ob.rotation_euler[2] = math.radians(24)  # turned a little to face you
        sets[t] = obs
        for ob in obs:
            ob.hide_render = True
    for name, tones in finishes().items():
        if WANT and name not in WANT:
            continue
        os.makedirs(os.path.join(OUT, name), exist_ok=True)
        for c in SIDES:
            tone = tones[c]
            skin = material(f"{name}-{c}", linear(tone["body"]), **SPECIAL.get((name, c), {}))
            if name == "boxwood":
                wood(skin, linear(tone["body"]), 0.84 if c == "w" else 0.6)
            eye = material("eye", linear(tone["line"] if c == "w" else tones["w"]["body"]), Roughness=0.1)
            for t, obs in sets.items():
                for ob in obs:
                    ob.hide_render = False
                    ob.data.materials.clear()
                    ob.data.materials.append(eye if ob.name == "eyes" else skin)
                path = os.path.join(OUT, name, f"{c}{t}.png")
                sc.render.filepath = path
                bpy.ops.render.render(write_still=True)
                ground.hide_render = True
                samples, sc.cycles.samples = sc.cycles.samples, 8
                sc.render.filepath = path.replace(".png", ".mask.png")
                bpy.ops.render.render(write_still=True)
                sc.cycles.samples, ground.hide_render = samples, False
                for ob in obs:
                    ob.hide_render = True
                finish_picture(path, tone["line"])
                webp = path.replace(".png", ".webp")
                subprocess.run(["cwebp", "-quiet", "-q", "82", "-alpha_q", "90", "-m", "6", path, "-o", webp], check=True)
                print("made", webp, os.path.getsize(webp))


main()
