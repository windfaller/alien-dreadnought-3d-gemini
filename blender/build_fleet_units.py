#!/usr/bin/env python3
"""
Blender 4.0 High-Detail Fleet Units Builder (Cinema Overhaul)
Builds heavily detailed hard-surface & biomechanical fleet ships in battle_fleet_units.glb:
1. SHP_Alien_Cruiser      — High-detail Eclipse-Claw Heavy Bio-Cruiser (ribbed obsidian carapace, twin crescent wings, golden core)
2. SHP_Alien_Fighter      — Sleek Obsidian Mantis Interceptor
3. SHP_Terran_Battleship  — Heavily greebled Aegis-Titan Dreadnought (stepped citadel, sensor masts, 5 dual railgun turrets, radiator fins, 6 ion nozzles)
4. SHP_Terran_Fighter     — Sleek Valkyrie Delta Interceptor
"""

import os
import math
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
GLB_OUT = os.path.join(PROJECT_DIR, "public", "models", "battle_fleet_units.glb")
os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"


def make_mat(name: str, color, metallic=0.85, roughness=0.32):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return m


def apply_box_uv(bm: bmesh.types.BMesh, scale: float = 0.85):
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


def loft_sections(bm, sections, mat_idx=0, cap=True, smooth=False):
    n = len(sections[0])
    rings = [[bm.verts.new(p) for p in sec] for sec in sections]
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(n):
            kn = (k + 1) % n
            f = bm.faces.new([r0[k], r1[k], r1[kn], r0[kn]])
            f.material_index = mat_idx
            f.smooth = smooth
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
# 1. High-Detail Alien Escort Heavy Bio-Cruiser (SHP_Alien_Cruiser)
# ==============================================================================
def build_alien_cruiser(M):
    bm = bmesh.new()

    # Split-jaw predatory obsidian hull with open central reactor void!
    for sign_z in (-1.0, 1.0):
        jaw_secs = []
        for x, yi, yo, zi, zo in [
            (-1.60, 0.24, 0.38, 0.08, 0.34),
            (-0.75, 0.32, 0.52, 0.26, 0.54),
            ( 0.15, 0.30, 0.48, 0.24, 0.48),
            ( 1.15, 0.22, 0.36, 0.09, 0.32),
            ( 2.15, 0.12, 0.20, 0.08, 0.19),
            ( 2.75, 0.05, 0.08, 0.08, 0.11),
        ]:
            mz = (zi + zo) * 0.5
            pts = [
                Vector((x, -yi, sign_z * zi)),
                Vector((x,  yi, sign_z * zi)),
                Vector((x,  yo, sign_z * mz)),
                Vector((x,  yi * 0.5, sign_z * zo)),
                Vector((x, -yi * 0.5, sign_z * zo)),
                Vector((x, -yo, sign_z * mz)),
            ]
            if sign_z < 0:
                pts.reverse()
            jaw_secs.append(pts)
        loft_sections(bm, jaw_secs, mat_idx=0, cap=True)

        # Layered obsidian dorsal carapace ribs & spikes
        for k in range(7):
            px = -1.10 + k * 0.52
            t = k / 6.0
            pz = sign_z * (0.48 * (1.0 - abs(t - 0.3) * 0.65))
            add_box(bm, Vector((px, 0.0, pz)), Vector((0.38, 0.44 * (1.0 - t * 0.5), 0.09)), mat_idx=0, taper_x=0.8)
            add_box(
                bm,
                Vector((px - 0.05, 0.0, pz + sign_z * 0.09)),
                Vector((0.34, 0.05, 0.16 * (1.0 - t * 0.4))),
                mat_idx=1,
                rot_euler=Euler((0, sign_z * 0.38, 0)),
                taper_x=0.2,
            )

    # Captive golden reactor orb + golden ring in the cruiser's central void
    ret_c = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.22, matrix=Matrix.Translation(Vector((-0.25, 0, 0))))
    for v in ret_c["verts"]:
        for f in v.link_faces:
            f.material_index = 2
            f.smooth = True

    # Sweeping outer dorsal & ventral serrated bio-crescent blades
    for sign_z in (-1.0, 1.0):
        wing_secs = []
        for i in range(17):
            u = i / 16.0
            wx = -1.15 + (u ** 1.05) * 3.15 - math.sin(u * math.pi) * 0.32
            wz = sign_z * (0.36 + math.sin(u * math.pi * 0.85) * 1.18 + u * 0.45)
            taper = max(0.03, (1.0 - u * 0.86))
            th = 0.18 * taper
            wd = 0.16 * taper
            pts = [
                Vector((wx - th, -wd, wz)),
                Vector((wx + th, -wd * 0.5, wz)),
                Vector((wx + th,  wd * 0.5, wz)),
                Vector((wx - th,  wd, wz)),
            ]
            if sign_z < 0:
                pts.reverse()
            wing_secs.append(pts)
        loft_sections(bm, wing_secs, mat_idx=1, cap=True)

        for i in range(2, 14, 2):
            u = i / 16.0
            wx = -1.15 + (u ** 1.05) * 3.15 - math.sin(u * math.pi) * 0.32
            wz = sign_z * (0.36 + math.sin(u * math.pi * 0.85) * 1.18 + u * 0.45)
            taper = max(0.15, 1.0 - u * 0.75)
            add_box(bm, Vector((wx + 0.06, 0.0, wz - sign_z * 0.06)), Vector((0.10 * taper, 0.08 * taper, 0.05)), mat_idx=2)
            add_box(
                bm,
                Vector((wx - 0.08, 0.0, wz + sign_z * 0.10)),
                Vector((0.20 * taper, 0.04, 0.20 * taper)),
                mat_idx=1,
                rot_euler=Euler((0, sign_z * 0.42, 0)),
                taper_x=0.18,
            )

    # Golden accelerator rail core + 6 sleek biomechanical stern tendrils
    add_box(bm, Vector((1.25, 0.0, 0.0)), Vector((2.20, 0.12, 0.06)), mat_idx=2)
    add_box(bm, Vector((-1.65, 0.0, 0.0)), Vector((0.14, 0.28, 0.24)), mat_idx=3)
    for k in range(6):
        ang = (k / 6.0) * math.tau + 0.25
        t_secs = []
        for s in range(11):
            u = s / 10.0
            tx = -1.58 - u * 1.15
            tr = 0.24 * (1.0 - u * 0.45) + math.sin(u * 4.5 + k) * 0.06
            rad = (0.042 * (1.0 - u * 0.80) + 0.006) * (1.15 if s % 2 else 0.88)
            t_secs.append([
                Vector((tx, math.cos(ang) * tr + math.cos(a) * rad, math.sin(ang) * tr + math.sin(a) * rad))
                for a in [j * math.tau / 6 for j in range(6)]
            ])
        loft_sections(bm, t_secs, mat_idx=1, cap=True, smooth=True)

    return finish_obj(
        "SHP_Alien_Cruiser",
        bm,
        [M["alien_hull"], M["alien_claw"], M["alien_gold_glow"], M["alien_thruster"]],
        uv_scale=0.95,
    )


# ==============================================================================
# 2. Alien Obsidian Mantis Swarm Fighter (SHP_Alien_Fighter)
# ==============================================================================
def build_alien_fighter(M):
    bm = bmesh.new()
    add_box(bm, Vector((0.0, 0.0, 0.0)), Vector((0.62, 0.20, 0.15)), mat_idx=0, taper_x=0.4)
    add_box(bm, Vector((0.18, 0.0, 0.0)), Vector((0.20, 0.10, 0.08)), mat_idx=1)
    for sy in (-1.0, 1.0):
        add_box(
            bm,
            Vector((0.14, sy * 0.28, 0.0)),
            Vector((0.76, 0.14, 0.035)),
            mat_idx=0,
            rot_euler=Euler((0.16 * sy, 0.0, sy * -0.38)),
            taper_x=0.15,
        )
    add_box(bm, Vector((-0.32, 0.0, 0.0)), Vector((0.06, 0.10, 0.08)), mat_idx=2)
    return finish_obj("SHP_Alien_Fighter", bm, [M["alien_claw"], M["alien_gold_glow"], M["alien_thruster"]])


# ==============================================================================
# 3. High-Detail Greebled Terran Aegis-Titan Dreadnought (SHP_Terran_Battleship)
# ==============================================================================
def build_terran_battleship(M):
    bm = bmesh.new()

    # Main beveled heavy battleship spine (-2.80m to +3.20m = 6.0m base length)
    hull_secs = []
    for x, ry, rz in [
        (-2.80, 0.62, 0.46),
        (-2.10, 0.82, 0.58),
        (-0.50, 0.88, 0.62),
        ( 1.20, 0.70, 0.48),
        ( 2.50, 0.42, 0.30),
        ( 3.20, 0.18, 0.15),
    ]:
        hull_secs.append([
            Vector((x, -ry * 0.70, -rz)),
            Vector((x,  ry * 0.70, -rz)),
            Vector((x,  ry,        -rz * 0.30)),
            Vector((x,  ry,         rz * 0.30)),
            Vector((x,  ry * 0.68,  rz)),
            Vector((x, -ry * 0.68,  rz)),
            Vector((x, -ry,         rz * 0.30)),
            Vector((x, -ry,        -rz * 0.30)),
        ])
    loft_sections(bm, hull_secs, mat_idx=0, cap=True)

    # Twin Heavy Axial MAC Railgun Prongs with armored rib collars & recessed glowing accelerator channel!
    for sy in (-1.0, 1.0):
        add_box(bm, Vector((1.95, sy * 0.38, 0.08)), Vector((2.65, 0.28, 0.24)), mat_idx=0, taper_x=0.55)
        add_box(bm, Vector((1.95, sy * 0.38, -0.14)), Vector((2.50, 0.24, 0.16)), mat_idx=1, taper_x=0.55)
        # Glowing recessed cobalt MAC accelerator rail
        add_box(bm, Vector((1.90, sy * 0.51, 0.0)), Vector((2.20, 0.03, 0.05)), mat_idx=2)
        # 8 structural armor rib collars along forward prongs (crisp greeble silhouette!)
        for r_i in range(8):
            rx = 0.85 + r_i * 0.28
            sc = 1.0 - r_i * 0.05
            add_box(bm, Vector((rx, sy * 0.38, 0.0)), Vector((0.09, 0.32 * sc, 0.44 * sc)), mat_idx=1)

        # Heavy Broadside Sponsons, Hangar Bays & Ribbed Radiator Vanes
        add_box(bm, Vector((-0.55, sy * 0.98, -0.04)), Vector((2.45, 0.36, 0.40)), mat_idx=1, taper_x=0.78)
        add_box(bm, Vector((-0.55, sy * 0.92, 0.18)), Vector((1.85, 0.28, 0.12)), mat_idx=0, taper_x=0.82)
        # Recessed hangar bay glow strip
        add_box(bm, Vector((-0.55, sy * 1.15, -0.04)), Vector((1.25, 0.03, 0.08)), mat_idx=2)
        # 10 vertical broadside armor ribs (eliminates blocky flat look!)
        for g_i in range(10):
            gx = -1.55 + g_i * 0.22
            add_box(bm, Vector((gx, sy * 1.12, -0.04)), Vector((0.06, 0.12, 0.36)), mat_idx=0)
        # Swept ventral/dorsal stabilizer wings
        add_box(
            bm,
            Vector((-1.75, sy * 1.05, -0.35)),
            Vector((1.10, 0.55, 0.06)),
            mat_idx=1,
            rot_euler=Euler((sy * -0.35, 0.0, sy * -0.25)),
            taper_x=0.45,
        )

    # Multi-Tiered Imperial/UNSC Command Citadel & Sensor Masts
    add_box(bm, Vector((-0.75, 0.0, 0.68)), Vector((1.85, 0.68, 0.26)), mat_idx=1, taper_x=0.78)
    add_box(bm, Vector((-0.95, 0.0, 0.90)), Vector((1.20, 0.52, 0.24)), mat_idx=0, taper_x=0.80)
    add_box(bm, Vector((-1.08, 0.0, 1.12)), Vector((0.68, 0.84, 0.22)), mat_idx=1, taper_x=0.85)
    # Fine glowing cyan command bridge slit
    add_box(bm, Vector((-0.73, 0.0, 1.13)), Vector((0.05, 0.68, 0.05)), mat_idx=2)
    # Tall twin sensor/radar masts
    for sy in (-0.26, 0.26):
        add_box(bm, Vector((-1.18, sy, 1.42)), Vector((0.06, 0.04, 0.48)), mat_idx=1, taper_z=0.3)
        add_box(bm, Vector((-1.18, sy, 1.52)), Vector((0.24, 0.03, 0.03)), mat_idx=0)

    # Ventral keel spine + sensor dome
    add_box(bm, Vector((-0.40, 0.0, -0.68)), Vector((2.60, 0.36, 0.24)), mat_idx=1, taper_x=0.7)

    # 5 Dual-Barrel Heavy Railgun Turret Batteries (3 dorsal stepped, 2 ventral)
    for tx, tz in [(0.15, 0.62), (0.85, 0.56), (1.55, 0.48), (0.35, -0.58), (1.15, -0.50)]:
        sz = 1.0 if tz > 0 else -1.0
        add_box(bm, Vector((tx, 0.0, tz)), Vector((0.38, 0.34, 0.15)), mat_idx=0, taper_x=0.75)
        add_box(bm, Vector((tx - 0.04, 0.0, tz + sz * 0.08)), Vector((0.26, 0.24, 0.10)), mat_idx=1)
        for by in (-0.08, 0.08):
            add_box(bm, Vector((tx + 0.32, by, tz + sz * 0.04)), Vector((0.48, 0.035, 0.035)), mat_idx=1)
            add_box(bm, Vector((tx + 0.52, by, tz + sz * 0.04)), Vector((0.10, 0.025, 0.025)), mat_idx=2)

    # 6 Cylindrical Multi-Ring Stern Cobalt Ion Thruster Nozzles!
    nozzle_pts = [(-0.44, 0.22), (0.0, 0.24), (0.44, 0.22), (-0.44, -0.20), (0.0, -0.22), (0.44, -0.20)]
    for ny, nz in nozzle_pts:
        n_secs = []
        for nx, nr in [(-2.72, 0.16), (-2.96, 0.19), (-3.12, 0.15)]:
            n_secs.append([
                Vector((nx, ny + math.cos(a) * nr, nz + math.sin(a) * nr))
                for a in [j * math.tau / 10 for j in range(10)]
            ])
        loft_sections(bm, n_secs, mat_idx=1, cap=False)
        ret_n = bmesh.ops.create_icosphere(
            bm,
            subdivisions=1,
            radius=0.13,
            matrix=Matrix.Translation(Vector((-2.98, ny, nz))) @ Matrix.Scale(0.3, 4, Vector((1, 0, 0))),
        )
        for v in ret_n["verts"]:
            for f in v.link_faces:
                f.material_index = 2

    return finish_obj(
        "SHP_Terran_Battleship",
        bm,
        [M["terran_hull"], M["terran_slate"], M["terran_cyan_glow"]],
        uv_scale=0.95,
    )


# ==============================================================================
# 4. Terran Valkyrie Delta Interceptor (SHP_Terran_Fighter)
# ==============================================================================
def build_terran_fighter(M):
    bm = bmesh.new()
    add_box(bm, Vector((0.05, 0.0, 0.0)), Vector((0.92, 0.14, 0.11)), mat_idx=0, taper_x=0.18)
    add_box(bm, Vector((0.16, 0.0, 0.065)), Vector((0.26, 0.08, 0.05)), mat_idx=2, taper_x=0.5)
    for sy in (-1.0, 1.0):
        add_box(
            bm,
            Vector((-0.08, sy * 0.26, -0.01)),
            Vector((0.48, 0.42, 0.03)),
            mat_idx=0,
            rot_euler=Euler((0.0, 0.0, sy * 0.40)),
            taper_x=0.32,
        )
        add_box(
            bm,
            Vector((-0.28, sy * 0.11, 0.10)),
            Vector((0.24, 0.025, 0.17)),
            mat_idx=1,
            rot_euler=Euler((sy * 0.28, -0.22, 0.0)),
            taper_x=0.38,
        )
    add_box(bm, Vector((-0.42, 0.0, 0.0)), Vector((0.06, 0.11, 0.07)), mat_idx=2)
    return finish_obj("SHP_Terran_Fighter", bm, [M["terran_hull"], M["terran_slate"], M["terran_cyan_glow"]])


def main():
    reset_scene()
    M = {
        "alien_hull": make_mat("MAT_Dreadnought_ObsidianHull", (0.06, 0.075, 0.11), 0.88, 0.32),
        "alien_claw": make_mat("MAT_Dreadnought_ClawCarapace", (0.07, 0.08, 0.12), 0.90, 0.28),
        "alien_gold_glow": make_mat("MAT_Dreadnought_GoldCoreGlow", (1.0, 0.75, 0.22), 0.4, 0.2),
        "alien_thruster": make_mat("MAT_Dreadnought_PlasmaThruster", (1.0, 0.42, 0.08), 0.1, 0.2),
        "terran_hull": make_mat("MAT_Terran_TitaniumHull", (0.76, 0.81, 0.88), 0.72, 0.30),
        "terran_slate": make_mat("MAT_Terran_ArmorSlate", (0.20, 0.26, 0.36), 0.82, 0.34),
        "terran_cyan_glow": make_mat("MAT_Terran_CobaltGlow", (0.35, 0.85, 1.0), 0.2, 0.15),
    }

    units = [
        build_alien_cruiser(M),
        build_alien_fighter(M),
        build_terran_battleship(M),
        build_terran_fighter(M),
    ]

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
    total_polys = sum(len(u.data.polygons) for u in units)
    print(f"[High-Detail Fleet GLB] Saved -> {GLB_OUT} ({os.path.getsize(GLB_OUT)/1024:.1f} KB, {total_polys} polys)")


if __name__ == "__main__":
    main()
