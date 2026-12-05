#!/usr/bin/env python3
"""
Blender 4.0 Fleet Units Builder — Helios-Phage Armada vs. Aegis Terran Coalition
Builds 4 clean, CSP-safe (zero embedded blob image) 3D unit meshes in battle_fleet_units.glb:
1. SHP_Alien_Cruiser      — Eclipse-Claw Heavy Bio-Cruiser (faces +X)
2. SHP_Alien_Fighter      — Obsidian Mantis Swarm Fighter (faces +X)
3. SHP_Terran_Battleship  — Aegis-Titan Railgun Dreadnought (faces +X in local space; rotated in scene)
4. SHP_Terran_Fighter     — Valkyrie Delta Interceptor (faces +X in local space)

Also renders renders/05_fleet_roster.png for visual TA verification!
"""

import os
import math
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
GLB_OUT = os.path.join(PROJECT_DIR, "public", "models", "battle_fleet_units.glb")
RENDERS_DIR = os.path.join(PROJECT_DIR, "renders")
os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)
os.makedirs(RENDERS_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"


def make_mat(name: str, color, metallic=0.8, roughness=0.3, emission=None, emi_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emi_strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return m


def apply_box_uv(bm: bmesh.types.BMesh, scale: float = 0.8):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            c = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv_layer].uv = (c.x * scale, c.y * scale)
            elif ay >= ax and ay >= az:
                loop[uv_layer].uv = (c.x * scale, c.z * scale)
            else:
                loop[uv_layer].uv = (c.y * scale, c.z * scale)


def add_box(bm, center: Vector, size: Vector, mat_idx=0, rot_euler=None, taper_x=1.0, taper_z=1.0):
    hx, hy, hz = size.x * 0.5, size.y * 0.5, size.z * 0.5
    pts = [
        Vector((-hx, -hy, -hz)),
        Vector((-hx,  hy, -hz)),
        Vector((-hx,  hy,  hz)),
        Vector((-hx, -hy,  hz)),
        Vector(( hx, -hy * taper_x, -hz * taper_x * taper_z)),
        Vector(( hx,  hy * taper_x, -hz * taper_x * taper_z)),
        Vector(( hx,  hy * taper_x,  hz * taper_x * taper_z)),
        Vector(( hx, -hy * taper_x,  hz * taper_x * taper_z)),
    ]
    rm = rot_euler.to_matrix().to_4x4() if rot_euler else Matrix.Identity(4)
    verts = [bm.verts.new(center + (rm @ p)) for p in pts]
    for idxs in [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (0, 4, 7, 3), (1, 2, 6, 5)]:
        f = bm.faces.new([verts[i] for i in idxs])
        f.material_index = mat_idx
    return verts


def loft_sections(bm, sections, mat_idx=0, cap=True):
    n = len(sections[0])
    rings = [[bm.verts.new(p) for p in sec] for sec in sections]
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(n):
            kn = (k + 1) % n
            f = bm.faces.new([r0[k], r1[k], r1[kn], r0[kn]])
            f.material_index = mat_idx
    if cap and len(rings) >= 2:
        bm.faces.new(list(reversed(rings[0]))).material_index = mat_idx
        bm.faces.new(rings[-1]).material_index = mat_idx


def finish_obj(name: str, bm: bmesh.types.BMesh, mats: list, uv_scale=0.85):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, uv_scale)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in mats:
        mesh.materials.append(m)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


# ==============================================================================
# 1. Alien Escort Heavy Bio-Cruiser (SHP_Alien_Cruiser, ~4.2m long, faces +X)
# ==============================================================================
def build_alien_cruiser(M):
    bm = bmesh.new()

    # Sleek obsidian predatory spine with split prow & glowing golden energy core
    hull_secs = []
    for x, ry, rz in [
        (-1.65, 0.28, 0.30),
        (-1.05, 0.48, 0.44),
        (-0.20, 0.56, 0.48),
        ( 0.85, 0.42, 0.34),
        ( 1.85, 0.24, 0.18),
        ( 2.45, 0.08, 0.07),
    ]:
        hull_secs.append([
            Vector((x, -ry, -rz * 0.4)),
            Vector((x, -ry * 0.5, -rz)),
            Vector((x,  ry * 0.5, -rz)),
            Vector((x,  ry, -rz * 0.4)),
            Vector((x,  ry,  rz * 0.4)),
            Vector((x,  ry * 0.5,  rz)),
            Vector((x, -ry * 0.5,  rz)),
            Vector((x, -ry,  rz * 0.4)),
        ])
    loft_sections(bm, hull_secs, mat_idx=0, cap=True)

    # Central miniature golden reactor core + vertical bio-crescent scythe wings!
    ret_core = bmesh.ops.create_icosphere(
        bm, subdivisions=2, radius=0.30, matrix=Matrix.Translation(Vector((-0.15, 0, 0)))
    )
    for v in ret_core["verts"]:
        for f in v.link_faces:
            f.material_index = 2

    # Tiered obsidian battleship armor plates & dorsal spikes along cruiser spine
    for k in range(5):
        px = -0.95 + k * 0.62
        t = k / 4.0
        add_box(bm, Vector((px, 0.0, 0.36 * (1.0 - t * 0.45))), Vector((0.50, 0.48 * (1.0 - t * 0.4), 0.12)), mat_idx=0, taper_x=0.82)
        add_box(bm, Vector((px, 0.0, -0.36 * (1.0 - t * 0.45))), Vector((0.50, 0.48 * (1.0 - t * 0.4), 0.12)), mat_idx=0, taper_x=0.82)
        for sy in (-1.0, 1.0):
            add_box(
                bm,
                Vector((px + 0.1, sy * (0.48 - t * 0.18), 0.0)),
                Vector((0.52, 0.22, 0.05)),
                mat_idx=1,
                rot_euler=Euler((0, 0, sy * -0.32)),
                taper_x=0.3,
            )

    for sign_z in (-1.0, 1.0):
        wing_secs = []
        for i in range(13):
            u = i / 12.0
            wx = -0.85 + u * 2.55 - math.sin(u * math.pi) * 0.25
            wz = sign_z * (0.32 + math.sin(u * math.pi * 0.85) * 0.92 + u * 0.35)
            th = 0.16 * (1.0 - u * 0.78)
            wd = 0.15 * (1.0 - u * 0.75)
            pts = [
                Vector((wx - th, -wd, wz)),
                Vector((wx + th, -wd * 0.6, wz)),
                Vector((wx + th,  wd * 0.6, wz)),
                Vector((wx - th,  wd, wz)),
            ]
            if sign_z < 0:
                pts.reverse()
            wing_secs.append(pts)
        loft_sections(bm, wing_secs, mat_idx=1, cap=True)

        # Glowing golden inner conduit blocks + outer spikes
        for k in range(2, 10, 2):
            u = k / 12.0
            wx = -0.85 + u * 2.55 - math.sin(u * math.pi) * 0.25
            wz = sign_z * (0.32 + math.sin(u * math.pi * 0.85) * 0.92 + u * 0.35)
            add_box(bm, Vector((wx + 0.08, 0.0, wz - sign_z * 0.08)), Vector((0.14, 0.09, 0.08)), mat_idx=2)
            add_box(
                bm,
                Vector((wx - 0.10, 0.0, wz + sign_z * 0.12)),
                Vector((0.18, 0.05, 0.18)),
                mat_idx=1,
                rot_euler=Euler((0, sign_z * 0.4, 0)),
                taper_x=0.2,
            )

    # Forward golden plasma lance slot
    add_box(bm, Vector((1.25, 0.0, 0.0)), Vector((2.10, 0.14, 0.08)), mat_idx=2)

    # 4 short biomechanical stern tendrils + amber thruster
    add_box(bm, Vector((-1.70, 0.0, 0.0)), Vector((0.18, 0.34, 0.34)), mat_idx=3)
    for k in range(4):
        ang = (k / 4.0) * math.tau + 0.4
        t_secs = []
        for s in range(9):
            u = s / 8.0
            tx = -1.60 - u * 0.95
            tr = 0.24 * (1.0 - u * 0.4) + math.sin(u * 4.0 + k) * 0.06
            rad = 0.045 * (1.0 - u * 0.75) + 0.008
            t_secs.append([
                Vector((tx, math.cos(ang) * tr + math.cos(a) * rad, math.sin(ang) * tr + math.sin(a) * rad))
                for a in [j * math.tau / 6 for j in range(6)]
            ])
        loft_sections(bm, t_secs, mat_idx=1, cap=True)

    return finish_obj(
        "SHP_Alien_Cruiser",
        bm,
        [M["alien_hull"], M["alien_claw"], M["alien_gold_glow"], M["alien_thruster"]],
        uv_scale=0.9,
    )


# ==============================================================================
# 2. Alien Obsidian Mantis Swarm Fighter (SHP_Alien_Fighter, ~0.9m, faces +X)
# ==============================================================================
def build_alien_fighter(M):
    bm = bmesh.new()
    # Central bio-pod
    add_box(bm, Vector((0.0, 0.0, 0.0)), Vector((0.58, 0.22, 0.18)), mat_idx=0, taper_x=0.45)
    # Glowing golden eye/core
    add_box(bm, Vector((0.16, 0.0, 0.0)), Vector((0.24, 0.12, 0.10)), mat_idx=1)
    # Forward-swept twin scythe mandibles
    for sy in (-1.0, 1.0):
        add_box(
            bm,
            Vector((0.12, sy * 0.28, 0.0)),
            Vector((0.72, 0.16, 0.045)),
            mat_idx=0,
            rot_euler=Euler((0.18 * sy, 0.0, sy * -0.36)),
            taper_x=0.18,
        )
        add_box(
            bm,
            Vector((-0.10, sy * 0.18, 0.08)),
            Vector((0.36, 0.04, 0.16)),
            mat_idx=0,
            rot_euler=Euler((sy * -0.35, 0.25, 0.0)),
            taper_x=0.25,
        )
    # Stern amber thruster glow
    add_box(bm, Vector((-0.30, 0.0, 0.0)), Vector((0.08, 0.12, 0.10)), mat_idx=2)
    return finish_obj("SHP_Alien_Fighter", bm, [M["alien_claw"], M["alien_gold_glow"], M["alien_thruster"]])


# ==============================================================================
# 3. Terran Coalition Aegis-Titan Battleship (SHP_Terran_Battleship, ~5.6m, faces +X)
# ==============================================================================
def build_terran_battleship(M):
    bm = bmesh.new()

    # Angular titanium-white & slate armored dreadnought hull
    hull_secs = []
    for x, ry, rz in [
        (-2.55, 0.56, 0.44),
        (-1.80, 0.72, 0.54),
        (-0.40, 0.78, 0.56),
        ( 1.15, 0.62, 0.44),
        ( 2.35, 0.38, 0.28),
        ( 2.95, 0.16, 0.14),
    ]:
        hull_secs.append([
            Vector((x, -ry * 0.75, -rz)),
            Vector((x,  ry * 0.75, -rz)),
            Vector((x,  ry,        -rz * 0.25)),
            Vector((x,  ry,         rz * 0.25)),
            Vector((x,  ry * 0.72,  rz)),
            Vector((x, -ry * 0.72,  rz)),
            Vector((x, -ry,         rz * 0.25)),
            Vector((x, -ry,        -rz * 0.25)),
        ])
    loft_sections(bm, hull_secs, mat_idx=0, cap=True)

    # Twin forward armored hammerhead/railgun prongs (iconic Terran UNSC/Legend-style prow!)
    for sy in (-1.0, 1.0):
        add_box(bm, Vector((1.85, sy * 0.34, 0.0)), Vector((2.30, 0.28, 0.34)), mat_idx=0, taper_x=0.58)
        # Cobalt-blue railgun accelerator strip along flank!
        add_box(bm, Vector((1.75, sy * 0.49, 0.0)), Vector((1.95, 0.04, 0.08)), mat_idx=2)
        # Heavy broadside armor sponsons / hangar bays
        add_box(bm, Vector((-0.45, sy * 0.92, -0.05)), Vector((2.15, 0.34, 0.36)), mat_idx=1, taper_x=0.78)
        add_box(bm, Vector((-0.45, sy * 1.10, -0.05)), Vector((1.45, 0.05, 0.12)), mat_idx=2)

    # Stepped Command Bridge Citadel Tower
    add_box(bm, Vector((-0.85, 0.0, 0.66)), Vector((1.35, 0.52, 0.32)), mat_idx=1, taper_x=0.82)
    add_box(bm, Vector((-0.95, 0.0, 0.92)), Vector((0.78, 0.68, 0.24)), mat_idx=0, taper_x=0.85)
    # Glowing cobalt-cyan bridge windows!
    add_box(bm, Vector((-0.55, 0.0, 0.94)), Vector((0.08, 0.56, 0.09)), mat_idx=2)

    # Dorsal & Ventral Dual-Barrel Heavy Railgun Turrets
    for tx, tz in [(0.45, 0.56), (1.35, 0.45), (0.65, -0.52)]:
        sign_z = 1.0 if tz > 0 else -1.0
        add_box(bm, Vector((tx, 0.0, tz)), Vector((0.42, 0.36, 0.18)), mat_idx=1, taper_x=0.75)
        for by in (-0.09, 0.09):
            add_box(bm, Vector((tx + 0.36, by, tz + sign_z * 0.03)), Vector((0.52, 0.045, 0.045)), mat_idx=2)

    # Quad Stern Cobalt-Blue Ion Engine Thrusters
    for sy in (-0.36, 0.36):
        for sz in (-0.22, 0.22):
            add_box(bm, Vector((-2.62, sy, sz)), Vector((0.24, 0.26, 0.22)), mat_idx=1)
            add_box(bm, Vector((-2.75, sy, sz)), Vector((0.08, 0.20, 0.16)), mat_idx=2)

    return finish_obj(
        "SHP_Terran_Battleship",
        bm,
        [M["terran_hull"], M["terran_slate"], M["terran_cyan_glow"]],
        uv_scale=0.8,
    )


# ==============================================================================
# 4. Terran Valkyrie Delta Interceptor (SHP_Terran_Fighter, ~0.95m, faces +X)
# ==============================================================================
def build_terran_fighter(M):
    bm = bmesh.new()
    # Sleek needle fuselage
    add_box(bm, Vector((0.05, 0.0, 0.0)), Vector((0.88, 0.16, 0.13)), mat_idx=0, taper_x=0.22)
    # Glowing cyan cockpit canopy
    add_box(bm, Vector((0.16, 0.0, 0.075)), Vector((0.28, 0.09, 0.06)), mat_idx=2, taper_x=0.5)
    # Swept delta wings
    for sy in (-1.0, 1.0):
        add_box(
            bm,
            Vector((-0.08, sy * 0.28, -0.01)),
            Vector((0.46, 0.44, 0.035)),
            mat_idx=0,
            rot_euler=Euler((0.0, 0.0, sy * 0.38)),
            taper_x=0.35,
        )
        # Canted twin tail fins
        add_box(
            bm,
            Vector((-0.28, sy * 0.12, 0.11)),
            Vector((0.24, 0.03, 0.18)),
            mat_idx=1,
            rot_euler=Euler((sy * 0.28, -0.22, 0.0)),
            taper_x=0.4,
        )
    # Twin cobalt afterburners
    add_box(bm, Vector((-0.41, 0.0, 0.0)), Vector((0.06, 0.13, 0.08)), mat_idx=2)
    return finish_obj("SHP_Terran_Fighter", bm, [M["terran_hull"], M["terran_slate"], M["terran_cyan_glow"]])


def render_roster_preview(objs):
    """Arrange copies briefly to render renders/05_fleet_roster.png then restore origins!"""
    offsets = [
        Vector((-4.2, 0.0, 1.4)),
        Vector((-4.2, 0.0, -1.5)),
        Vector(( 3.4, 0.0, 1.4)),
        Vector(( 3.4, 0.0, -1.5)),
    ]
    scales = [1.0, 2.4, 0.85, 2.4]
    rots = [0.0, 0.0, math.pi, math.pi]

    for o, off, sc, rz in zip(objs, offsets, scales, rots):
        o.location = off
        o.scale = (sc, sc, sc)
        o.rotation_euler = (0.0, 0.0, rz)

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = False
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 640

    world = bpy.data.worlds.new("WLD_Roster")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.012, 0.016, 0.030, 1.0)

    sun = bpy.data.lights.new("LGT_Key", type="SUN")
    sun.energy = 4.2
    sun_o = bpy.data.objects.new("LGT_Key", sun)
    sun_o.rotation_euler = Euler((math.radians(52), math.radians(-18), math.radians(24)))
    bpy.context.collection.objects.link(sun_o)

    rim = bpy.data.lights.new("LGT_Rim", type="SUN")
    rim.color = (0.55, 0.78, 1.0)
    rim.energy = 2.6
    rim_o = bpy.data.objects.new("LGT_Rim", rim)
    rim_o.rotation_euler = Euler((math.radians(48), math.radians(32), math.radians(-140)))
    bpy.context.collection.objects.link(rim_o)

    cam_d = bpy.data.cameras.new("CAM_Roster")
    cam_d.lens = 42
    cam_o = bpy.data.objects.new("CAM_Roster", cam_d)
    cam_o.location = Vector((-0.3, -14.2, 2.8))
    direction = (Vector((-0.3, 0.0, 0.0)) - cam_o.location).normalized()
    cam_o.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(cam_o)
    scene.camera = cam_o

    scene.render.filepath = os.path.join(RENDERS_DIR, "05_fleet_roster.png")
    bpy.ops.render.render(write_still=True)


def main():
    reset_scene()
    M = {
        "alien_hull": make_mat("MAT_Dreadnought_ObsidianHull", (0.06, 0.075, 0.11), 0.86, 0.34, (1.0, 0.72, 0.22), 0.25),
        "alien_claw": make_mat("MAT_Dreadnought_ClawCarapace", (0.07, 0.08, 0.12), 0.88, 0.30),
        "alien_gold_glow": make_mat("MAT_Dreadnought_GoldCoreGlow", (1.0, 0.75, 0.22), 0.4, 0.2, (1.0, 0.72, 0.18), 5.5),
        "alien_thruster": make_mat("MAT_Dreadnought_PlasmaThruster", (1.0, 0.42, 0.08), 0.1, 0.2, (1.0, 0.42, 0.08), 6.5),
        "terran_hull": make_mat("MAT_Terran_TitaniumHull", (0.76, 0.81, 0.88), 0.68, 0.32),
        "terran_slate": make_mat("MAT_Terran_ArmorSlate", (0.20, 0.26, 0.36), 0.78, 0.38),
        "terran_cyan_glow": make_mat("MAT_Terran_CobaltGlow", (0.35, 0.85, 1.0), 0.2, 0.15, (0.28, 0.82, 1.0), 6.5),
    }

    u1 = build_alien_cruiser(M)
    u2 = build_alien_fighter(M)
    u3 = build_terran_battleship(M)
    u4 = build_terran_fighter(M)
    units = [u1, u2, u3, u4]

    # Export clean origin-centered GLB first!
    for o in bpy.data.objects:
        o.select_set(o in units)

    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        use_selection=True,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_cameras=False,
        export_lights=False,
    )
    print(f"[Fleet Units GLB] Saved -> {GLB_OUT} ({os.path.getsize(GLB_OUT)/1024:.1f} KB)")

    if "--render" in os.sys.argv:
        render_roster_preview(units)


if __name__ == "__main__":
    main()
