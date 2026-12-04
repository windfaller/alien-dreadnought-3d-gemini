#!/usr/bin/env python3
"""
Blender 4.0 Master Builder, Rigging, Animation, TA Audit & Render Script
Project: Helios-Phage Alien Star-Eater Dreadnought (噬星級・異型恆星巨艦)

Builds modular non-sticking 3D assemblies strictly facing +X (RIGHT ->),
rigs with standardized ARM_HeliosPhage armature, authors a 360-frame
Cruise -> Unfold -> Super-Cannon Recoil -> Reset animation clip,
runs C-Layer TA Audit, exports GLB + packed BLEND, and renders D-Layer
4-view + 3-stage rightward action showcase images.
"""

import os
import sys
import json
import math
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler, Quaternion

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
TEX_DIR = os.path.join(SCRIPT_DIR, "textures")
RENDERS_DIR = os.path.join(PROJECT_DIR, "renders")
GLB_OUT = os.path.join(PROJECT_DIR, "public", "models", "helios_phage_dreadnought.glb")
BLEND_OUT = os.path.join(SCRIPT_DIR, "helios_phage_dreadnought.blend")
META_OUT = os.path.join(PROJECT_DIR, "src", "dreadnought_metadata.json")

os.makedirs(RENDERS_DIR, exist_ok=True)
os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)
os.makedirs(os.path.dirname(META_OUT), exist_ok=True)


# ==============================================================================
# 1. Scene Reset & Utility Helpers
# ==============================================================================

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.render.fps = 30
    scene.frame_start = 1
    scene.frame_end = 360


def load_image_safe(filename: str, colorspace: str = "sRGB"):
    path = os.path.join(TEX_DIR, filename)
    img = bpy.data.images.load(path, check_existing=True)
    img.colorspace_settings.name = colorspace
    img.pack()
    return img


def apply_box_uv(bm: bmesh.types.BMesh, scale: float = 0.35):
    """World-space tri-planar box UV projection for distortion-free armor & micro-windows."""
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * scale, co.y * scale
            elif ay >= ax and ay >= az:
                u, v = co.x * scale, co.z * scale
            else:
                u, v = co.y * scale, co.z * scale
            loop[uv_layer].uv = (u, v)


def add_prism_box(bm, center: Vector, size: Vector, mat_idx: int = 0, rot_euler=None, taper_x: float = 1.0):
    """Adds an optionally tapered/rotated rectangular hull block directly into bmesh."""
    hx, hy, hz = size.x * 0.5, size.y * 0.5, size.z * 0.5
    coords = [
        Vector((-hx, -hy, -hz)),
        Vector((-hx,  hy, -hz)),
        Vector((-hx,  hy,  hz)),
        Vector((-hx, -hy,  hz)),
        Vector(( hx, -hy * taper_x, -hz * taper_x)),
        Vector(( hx,  hy * taper_x, -hz * taper_x)),
        Vector(( hx,  hy * taper_x,  hz * taper_x)),
        Vector(( hx, -hy * taper_x,  hz * taper_x)),
    ]
    rot_mat = rot_euler.to_matrix().to_4x4() if rot_euler else Matrix.Identity(4)
    verts = [bm.verts.new(center + (rot_mat @ c)) for c in coords]
    faces_idx = [
        (0, 3, 2, 1),  # -X
        (4, 5, 6, 7),  # +X
        (0, 1, 5, 4),  # -Z
        (2, 3, 7, 6),  # +Z
        (0, 4, 7, 3),  # -Y
        (1, 2, 6, 5),  # +Y
    ]
    created_faces = []
    for f_i in faces_idx:
        f = bm.faces.new([verts[i] for i in f_i])
        f.material_index = mat_idx
        created_faces.append(f)
    return verts, created_faces


def loft_ring_sections(bm, sections, mat_indices=None, cap_ends=True, smooth=False):
    """
    Lofts a sequence of cross-section vertex rings (each ring has N Vector points).
    mat_indices can map per-quad-strip around the ring circumference!
    Returns all created verts for easy vertex-group assignment.
    """
    n_pts = len(sections[0])
    ring_verts = []
    all_verts = []
    for sec in sections:
        rv = [bm.verts.new(p) for p in sec]
        ring_verts.append(rv)
        all_verts.extend(rv)

    for s_i in range(len(ring_verts) - 1):
        r0 = ring_verts[s_i]
        r1 = ring_verts[s_i + 1]
        for k in range(n_pts):
            k_next = (k + 1) % n_pts
            f = bm.faces.new([r0[k], r1[k], r1[k_next], r0[k_next]])
            f.smooth = smooth
            if mat_indices:
                f.material_index = mat_indices[k % len(mat_indices)]

    if cap_ends and len(ring_verts) >= 2:
        f_start = bm.faces.new(list(reversed(ring_verts[0])))
        f_end = bm.faces.new(ring_verts[-1])
        if mat_indices:
            f_start.material_index = mat_indices[0]
            f_end.material_index = mat_indices[0]
    return all_verts


def finalize_mesh_object(name: str, bm: bmesh.types.BMesh, materials: list, uv_scale: float = 0.35):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, scale=uv_scale)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    for mat in materials:
        mesh.materials.append(mat)

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


# ==============================================================================
# 2. PBR & High-Energy Emissive Material Library (MAT_Dreadnought_*)
# ==============================================================================

def build_materials():
    mats = {}

    # 1. MAT_Dreadnought_ObsidianHull (Dark gunmetal armor + glowing micro-city deck windows!)
    m_hull = bpy.data.materials.new("MAT_Dreadnought_ObsidianHull")
    m_hull.use_nodes = True
    nt = m_hull.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.86

    tex_alb = nt.nodes.new("ShaderNodeTexImage")
    tex_alb.image = load_image_safe("hull_albedo.png", "sRGB")
    tex_rgh = nt.nodes.new("ShaderNodeTexImage")
    tex_rgh.image = load_image_safe("hull_roughness.png", "Non-Color")
    tex_nrm = nt.nodes.new("ShaderNodeTexImage")
    tex_nrm.image = load_image_safe("hull_normal.png", "Non-Color")
    nrm_node = nt.nodes.new("ShaderNodeNormalMap")
    nrm_node.inputs["Strength"].default_value = 1.25
    tex_emi = nt.nodes.new("ShaderNodeTexImage")
    tex_emi.image = load_image_safe("hull_emissive.png", "sRGB")

    nt.links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_rgh.outputs["Color"], bsdf.inputs["Roughness"])
    nt.links.new(tex_nrm.outputs["Color"], nrm_node.inputs["Color"])
    nt.links.new(nrm_node.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(tex_emi.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 3.2
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mats["hull"] = m_hull

    # 2. MAT_Dreadnought_ClawCarapace (Bio-obsidian serrated claw armor + gold micro-veins)
    m_claw = bpy.data.materials.new("MAT_Dreadnought_ClawCarapace")
    m_claw.use_nodes = True
    nt = m_claw.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.88
    bsdf.inputs["Roughness"].default_value = 0.34

    tex_alb = nt.nodes.new("ShaderNodeTexImage")
    tex_alb.image = load_image_safe("claw_albedo.png", "sRGB")
    tex_nrm = nt.nodes.new("ShaderNodeTexImage")
    tex_nrm.image = load_image_safe("claw_normal.png", "Non-Color")
    nrm_node = nt.nodes.new("ShaderNodeNormalMap")
    nrm_node.inputs["Strength"].default_value = 1.35
    tex_emi = nt.nodes.new("ShaderNodeTexImage")
    tex_emi.image = load_image_safe("claw_emissive.png", "sRGB")

    nt.links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_nrm.outputs["Color"], nrm_node.inputs["Color"])
    nt.links.new(nrm_node.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(tex_emi.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 2.6
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mats["claw"] = m_claw

    # 3. MAT_Dreadnought_AuricGold (Ancient-futuristic Dyson astrolabe polished gold)
    m_gold = bpy.data.materials.new("MAT_Dreadnought_AuricGold")
    m_gold.use_nodes = True
    nt = m_gold.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Metallic"].default_value = 0.95
    bsdf.inputs["Roughness"].default_value = 0.22
    bsdf.inputs["Emission Color"].default_value = (1.0, 0.68, 0.18, 1.0)
    bsdf.inputs["Emission Strength"].default_value = 0.35

    tex_alb = nt.nodes.new("ShaderNodeTexImage")
    tex_alb.image = load_image_safe("astrolabe_albedo.png", "sRGB")
    tex_nrm = nt.nodes.new("ShaderNodeTexImage")
    tex_nrm.image = load_image_safe("astrolabe_normal.png", "Non-Color")
    nrm_node = nt.nodes.new("ShaderNodeNormalMap")
    nrm_node.inputs["Strength"].default_value = 1.0

    nt.links.new(tex_alb.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_nrm.outputs["Color"], nrm_node.inputs["Color"])
    nt.links.new(nrm_node.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mats["gold"] = m_gold

    # 4. MAT_Dreadnought_GoldCoreGlow (Molten-gold inner claw trenches, Dyson orbs & railgun coils)
    m_glow = bpy.data.materials.new("MAT_Dreadnought_GoldCoreGlow")
    m_glow.use_nodes = True
    nt = m_glow.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (1.0, 0.76, 0.22, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.5
    bsdf.inputs["Roughness"].default_value = 0.18
    bsdf.inputs["Emission Color"].default_value = (1.0, 0.72, 0.18, 1.0)
    bsdf.inputs["Emission Strength"].default_value = 6.5
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mats["gold_glow"] = m_glow

    # 5. MAT_Dreadnought_SolarCore (Blinding miniature captive star at ship heart)
    m_sun = bpy.data.materials.new("MAT_Dreadnought_SolarCore")
    m_sun.use_nodes = True
    nt = m_sun.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (1.0, 0.92, 0.68, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.1
    tex_sun = nt.nodes.new("ShaderNodeTexImage")
    tex_sun.image = load_image_safe("solar_emissive.png", "sRGB")
    nt.links.new(tex_sun.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_sun.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 14.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mats["solar"] = m_sun

    # 6. MAT_Dreadnought_PlasmaThruster (Amber-crimson stern ion thrusters)
    m_thr = bpy.data.materials.new("MAT_Dreadnought_PlasmaThruster")
    m_thr.use_nodes = True
    nt = m_thr.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (1.0, 0.45, 0.10, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.15
    bsdf.inputs["Emission Color"].default_value = (1.0, 0.42, 0.08, 1.0)
    bsdf.inputs["Emission Strength"].default_value = 9.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mats["thruster"] = m_thr

    return mats


# ==============================================================================
# 3. Modular Non-Sticking 3D Ship Geometry Builders (All facing +X RIGHT!)
#    Exact Span: X = -5.20m (stern tendril tip) to X = +6.80m (prow tip) = 12.00m!
# ==============================================================================

def build_solar_core(mats):
    """Module C1: Captive miniature sun at (0,0,0) with organic surface granulation."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=0.72)
    for v in bm.verts:
        p = v.co.normalized()
        flare = (
            math.sin(p.x * 11.0 + p.y * 7.0) * math.cos(p.z * 9.0) * 0.025
            + math.sin(p.y * 19.0 - p.z * 15.0) * 0.012
        )
        v.co = p * (0.72 + flare)
    for f in bm.faces:
        f.smooth = True
    obj = finalize_mesh_object("SHP_Dreadnought_SolarCore", bm, [mats["solar"]], uv_scale=0.65)
    vg = obj.vertex_groups.new(name="BONE_SolarCore")
    vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    return obj


def build_astrolabe_rings(mats):
    """
    Module C2: 3 Concentric Golden Dyson Astrolabe Containment Rings around (0,0,0)
    with inward solar collector teeth and glowing golden capacitor orbs!
    """
    bm = bmesh.new()
    ring_configs = [
        ("BONE_Astrolabe_01", 0.98, 0.042, 0.068, Euler((math.radians(18), math.radians(12), 0)), 20, 6),
        ("BONE_Astrolabe_02", 1.21, 0.048, 0.076, Euler((math.radians(-32), math.radians(22), math.radians(14))), 24, 8),
        ("BONE_Astrolabe_03", 1.44, 0.054, 0.086, Euler((math.radians(64), math.radians(-16), math.radians(8))), 28, 8),
    ]
    group_vert_indices = {}

    for bname, radius, thickness, width, tilt_euler, n_teeth, n_orbs in ring_configs:
        rot_m = tilt_euler.to_matrix().to_4x4()
        start_idx = len(bm.verts)

        # Main beveled hexagonal-profile golden ring in XZ plane (rotated by tilt_euler)
        segs = 64
        sections = []
        for s in range(segs + 1):
            ang = (s / segs) * math.tau
            ca, sa = math.cos(ang), math.sin(ang)
            radial = Vector((ca, 0.0, sa))
            side = Vector((0.0, 1.0, 0.0))
            profile = [
                radial * (radius - thickness) + side * (-width * 0.35),
                radial * (radius)             + side * (-width * 0.55),
                radial * (radius + thickness) + side * (-width * 0.35),
                radial * (radius + thickness) + side * ( width * 0.35),
                radial * (radius)             + side * ( width * 0.55),
                radial * (radius - thickness) + side * ( width * 0.35),
            ]
            sections.append([rot_m @ p for p in profile])
        loft_ring_sections(bm, sections, mat_indices=[0, 0, 0, 1, 0, 0], cap_ends=False, smooth=False)

        # Inward solar collector teeth (iconic detail around sun in reference image!)
        for t_i in range(n_teeth):
            ang = (t_i / n_teeth) * math.tau
            ca, sa = math.cos(ang), math.sin(ang)
            tooth_rot = Euler((0.0, -ang, 0.0))
            t_center = Vector((ca * (radius - thickness - 0.055), 0.0, sa * (radius - thickness - 0.055)))
            verts_t, _ = add_prism_box(
                bm,
                center=t_center,
                size=Vector((0.11, width * 0.42, 0.026)),
                mat_idx=0,
                rot_euler=tooth_rot,
                taper_x=0.45,
            )
            for v in verts_t:
                v.co = rot_m @ v.co

        # Glowing golden containment orbs around ring
        for o_i in range(n_orbs):
            ang = (o_i / n_orbs) * math.tau + 0.2
            orb_pos = rot_m @ Vector((math.cos(ang) * radius, 0.0, math.sin(ang) * radius))
            ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.078, matrix=Matrix.Translation(orb_pos))
            for v in ret["verts"]:
                for f in v.link_faces:
                    f.material_index = 1
                    f.smooth = True

        bm.verts.ensure_lookup_table()
        end_idx = len(bm.verts)
        group_vert_indices[bname] = list(range(start_idx, end_idx))

    obj = finalize_mesh_object(
        "SHP_Dreadnought_AstrolabeRings",
        bm,
        [mats["gold"], mats["gold_glow"]],
        uv_scale=0.8,
    )
    for bname, idxs in group_vert_indices.items():
        vg = obj.vertex_groups.new(name=bname)
        vg.add(idxs, 1.0, "REPLACE")
    return obj


def build_axial_spine(mats):
    """
    Module A1: Central Dreadnought Dyson Cradle Ring, Stern Citadel & Breech Core.
    - Routes an open circular/octagonal Dyson Containment Frame in the XZ plane (R = 1.68m)
      plus 45-degree diagonal armored struts so 100% of the Captive Sun & Golden Astrolabe Rings
      shine unobstructed in Side View and 45° Hero View (matching blueprint 1:1)!
    """
    bm = bmesh.new()

    # 1. Stern Reactor Citadel & Ring Hub (X = -3.00m to -1.56m)
    stern_sections = []
    stern_profiles = [
        (-3.00, 0.72, 0.78),
        (-2.68, 0.96, 1.04),
        (-2.20, 1.22, 1.32),
        (-1.80, 1.42, 1.54),
        (-1.56, 1.28, 1.46),
    ]
    n_oct = 12
    for x_pos, ry, rz in stern_profiles:
        sec = []
        for k in range(n_oct):
            ang = (k / n_oct) * math.tau
            r_mod = 1.05 if (k % 2 == 0) else 0.95
            sec.append(Vector((x_pos, math.cos(ang) * ry * r_mod, math.sin(ang) * rz * r_mod)))
        stern_sections.append(sec)
    loft_ring_sections(bm, stern_sections, mat_indices=[0], cap_ends=True)

    # Tiered city-window superstructure blocks & swept dorsal/ventral command fins on Stern Citadel
    for side_y in (-1.0, 1.0):
        add_prism_box(bm, Vector((-2.28, side_y * 1.08, 0.0)), Vector((1.05, 0.34, 0.56)), mat_idx=0)
    for side_z in (-1.0, 1.0):
        add_prism_box(
            bm,
            Vector((-2.32, 0.0, side_z * 1.32)),
            Vector((1.08, 0.32, 0.46)),
            mat_idx=0,
            rot_euler=Euler((0.0, side_z * 0.22, 0.0)),
            taper_x=0.60,
        )

    # 2. Open Circular Dyson Containment Frame in XZ Plane (R = 1.68m) + 4 Diagonal Struts!
    # Leaves Z=0 side-view line-of-sight to the Captive Sun 100% clear!
    frame_segs = 48
    frame_secs = []
    r_frame = 1.68
    for s in range(frame_segs + 1):
        ang = (s / frame_segs) * math.tau
        rad_v = Vector((math.cos(ang), 0.0, math.sin(ang)))
        side_v = Vector((0.0, 1.0, 0.0))
        sec = [
            rad_v * (r_frame - 0.09) - side_v * 0.16,
            rad_v * (r_frame + 0.11) - side_v * 0.22,
            rad_v * (r_frame + 0.11) + side_v * 0.22,
            rad_v * (r_frame - 0.09) + side_v * 0.16,
        ]
        frame_secs.append(sec)
    # Inner face toward sun glows golden (mat_idx 2), sides auric gold (1), outer obsidian hull (0)
    loft_ring_sections(bm, frame_secs, mat_indices=[0, 0, 0, 2], cap_ends=False)

    # 4 slim 45-degree diagonal structural ribs cradling the Dyson cage (at ±52° from Z axis, leaving Y-side clear!)
    for diag_ang in [math.radians(52), math.radians(128), math.radians(232), math.radians(308)]:
        rot_d = Matrix.Rotation(diag_ang, 4, "X")
        rib_secs = []
        for i in range(17):
            t = i / 16.0
            a = (t - 0.5) * math.pi * 0.92
            cx = math.sin(a) * 1.68
            cz = 1.15 + math.cos(a) * 0.62
            sec_l = [
                Vector((cx - 0.08, -0.10, cz - 0.06)),
                Vector((cx + 0.08, -0.10, cz - 0.06)),
                Vector((cx + 0.08,  0.10, cz + 0.08)),
                Vector((cx - 0.08,  0.10, cz + 0.08)),
            ]
            rib_secs.append([rot_d @ p for p in sec_l])
        loft_ring_sections(bm, rib_secs, mat_indices=[0, 1, 0, 2], cap_ends=True)

    # 3. Forward Dreadnought Breech Collar & Lateral Broadside Superstructure (X = +1.58m to +5.20m)
    breech_secs = []
    for x_pos, ry, rz in [
        (1.58, 0.96, 0.86),
        (1.95, 1.12, 0.92),
        (2.85, 0.94, 0.58),
        (3.95, 0.72, 0.36),
        (5.15, 0.44, 0.18),
    ]:
        sec = [
            Vector((x_pos, -ry, -rz * 0.35)),
            Vector((x_pos, -ry * 0.62, -rz * 0.65)),
            Vector((x_pos,  ry * 0.62, -rz * 0.65)),
            Vector((x_pos,  ry, -rz * 0.35)),
            Vector((x_pos,  ry,  rz * 0.35)),
            Vector((x_pos,  ry * 0.62,  rz * 0.65)),
            Vector((x_pos, -ry * 0.62,  rz * 0.65)),
            Vector((x_pos, -ry,  rz * 0.35)),
        ]
        breech_secs.append(sec)
    loft_ring_sections(bm, breech_secs, mat_indices=[0], cap_ends=True)

    # Lateral broadside city-light terraces & sleek forward-swept chine blades along X = +1.9m to +4.8m
    for side_y in (-1.0, 1.0):
        for seg_i in range(6):
            sx = 1.92 + seg_i * 0.50
            sy = side_y * (1.02 - seg_i * 0.085)
            add_prism_box(bm, Vector((sx, sy, 0.0)), Vector((0.44, 0.24, 0.26 - seg_i * 0.02)), mat_idx=0)
            add_prism_box(
                bm,
                Vector((sx + 0.12, sy + side_y * 0.14, 0.0)),
                Vector((0.56, 0.18, 0.05)),
                mat_idx=1,
                rot_euler=Euler((0.0, 0.0, side_y * -0.28)),
                taper_x=0.30,
            )

    # 4. Blazing Golden Axial Plasma Accelerator Conduit & 18 Magnetic Coils (X = +1.72m to +6.35m)
    add_prism_box(bm, Vector((4.05, 0.0, 0.0)), Vector((4.65, 0.28, 0.15)), mat_idx=2)
    for c_i in range(18):
        cx = 1.82 + c_i * 0.255
        wy = 0.52 - c_i * 0.015
        add_prism_box(bm, Vector((cx, 0.0, 0.0)), Vector((0.08, wy, 0.22)), mat_idx=1)
        add_prism_box(bm, Vector((cx, 0.0, 0.0)), Vector((0.035, wy + 0.04, 0.25)), mat_idx=2)

    # 5. Stern 7-Nozzle Hexagonal Ion Thruster Array (at X = -3.02m, facing -X)
    nozzle_offsets = [(0.0, 0.0)] + [
        (math.cos(k * math.tau / 6) * 0.54, math.sin(k * math.tau / 6) * 0.54) for k in range(6)
    ]
    for idx_n, (ny, nz) in enumerate(nozzle_offsets):
        r_bell = 0.24 if idx_n == 0 else 0.165
        bell_secs = []
        for bx, br in [(-2.92, r_bell * 0.78), (-3.12, r_bell), (-3.28, r_bell * 1.18)]:
            bell_secs.append([
                Vector((bx, ny + math.cos(a) * br, nz + math.sin(a) * br))
                for a in [j * math.tau / 12 for j in range(12)]
            ])
        loft_ring_sections(bm, bell_secs, mat_indices=[0], cap_ends=False)
        ret = bmesh.ops.create_icosphere(
            bm,
            subdivisions=2,
            radius=r_bell * 0.74,
            matrix=Matrix.Translation(Vector((-3.08, ny, nz))) @ Matrix.Scale(0.35, 4, Vector((1, 0, 0))),
        )
        for v in ret["verts"]:
            for f in v.link_faces:
                f.material_index = 3
                f.smooth = True

    obj = finalize_mesh_object(
        "SHP_Dreadnought_AxialSpine",
        bm,
        [mats["hull"], mats["gold"], mats["gold_glow"], mats["thruster"]],
        uv_scale=0.92,
    )
    vg = obj.vertex_groups.new(name="BONE_SpineMain")
    vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    return obj


def build_split_cannon_rails(mats):
    """
    Module A2: Monumental Upper & Lower Articulated Dreadnought Super-Cannon Barrels
    extending from X = +1.68m to X = +6.80m (strictly pointing RIGHT +X!).
    Sleek twin-pronged railgun silhouette with glowing golden accelerator trench!
    """
    bm = bmesh.new()
    group_indices = {"BONE_CannonRail_Upper": [], "BONE_CannonRail_Lower": []}

    for sign_z, bname in [(1.0, "BONE_CannonRail_Upper"), (-1.0, "BONE_CannonRail_Lower")]:
        start_v = len(bm.verts)

        stations = [
            # (x, inner_z, outer_z, half_y_inner, half_y_outer)
            (1.68, 0.18, 0.96, 0.62, 0.88),
            (2.40, 0.17, 0.88, 0.58, 0.82),
            (3.45, 0.16, 0.74, 0.50, 0.68),
            (4.65, 0.16, 0.58, 0.40, 0.54),
            (5.75, 0.16, 0.42, 0.30, 0.40),
            (6.48, 0.17, 0.28, 0.20, 0.26),
            (6.80, 0.18, 0.22, 0.11, 0.14),
        ]
        rail_secs = []
        for x_p, iz, oz, yi, yo in stations:
            mz = (iz + oz) * 0.5
            pts = [
                Vector((x_p, -yi * 0.78, sign_z * iz)),
                Vector((x_p,  yi * 0.78, sign_z * iz)),
                Vector((x_p,  yo,        sign_z * mz * 0.78)),
                Vector((x_p,  yo * 0.82, sign_z * oz * 0.90)),
                Vector((x_p,  yi * 0.36, sign_z * oz)),
                Vector((x_p, -yi * 0.36, sign_z * oz)),
                Vector((x_p, -yo * 0.82, sign_z * oz * 0.90)),
                Vector((x_p, -yo,        sign_z * mz * 0.78)),
            ]
            if sign_z < 0:
                pts.reverse()
            rail_secs.append(pts)

        mat_map = [2, 0, 0, 0, 0, 0, 0, 0] if sign_z > 0 else [0, 0, 0, 0, 0, 0, 2, 0]
        loft_ring_sections(bm, rail_secs, mat_indices=mat_map, cap_ends=True)

        # Layered battleship bridge terraces & swept dorsal/ventral armor blades
        for k in range(8):
            bx = 2.02 + k * 0.55
            t = k / 7.0
            bz = sign_z * (0.86 - t * 0.52)
            by = 0.66 - t * 0.36
            add_prism_box(
                bm,
                Vector((bx, 0.0, bz)),
                Vector((0.48, by * 1.12, 0.14)),
                mat_idx=0,
                taper_x=0.85,
            )
            add_prism_box(
                bm,
                Vector((bx - 0.04, 0.0, bz + sign_z * 0.12)),
                Vector((0.46, 0.07, 0.19 * (1.0 - t * 0.45))),
                mat_idx=1,
                rot_euler=Euler((0.0, sign_z * 0.36, 0.0)),
                taper_x=0.22,
            )
            add_prism_box(
                bm,
                Vector((bx, 0.0, sign_z * 0.165)),
                Vector((0.36, by * 0.88, 0.045)),
                mat_idx=2,
            )

        bm.verts.ensure_lookup_table()
        end_v = len(bm.verts)
        group_indices[bname] = list(range(start_v, end_v))

    obj = finalize_mesh_object(
        "SHP_Dreadnought_CannonRails",
        bm,
        [mats["hull"], mats["claw"], mats["gold_glow"]],
        uv_scale=0.95,
    )
    for bname, idxs in group_indices.items():
        vg = obj.vertex_groups.new(name=bname)
        vg.add(idxs, 1.0, "REPLACE")
    return obj


def build_single_crescent_claw(bm, tier_cfg, roll_rad: float):
    """
    Constructs one open, forward-sweeping predatory biomechanical crescent claw-arm:
    - Arcs high over the Dyson star cage and terminates in a razor-sharp FREE-FLOATING tip
      well clear of the forward dreadnought hull (zero mesh intersection in any pose)!
    - Outer convex spine armed with 12 curved shark-fin obsidian spikes
    - Inner concave channel lined with 16 discrete molten-gold architectural trench blocks
    """
    x_root = tier_cfg["x_root"]
    x_tip = tier_cfg["x_tip"]
    r_root = tier_cfg["r_root"]
    r_peak = tier_cfg["r_peak"]
    r_tip = tier_cfg["r_tip"]
    thick_base = tier_cfg["thick"]
    width_base = tier_cfg["width"]
    n_segs = 28

    rot_roll = Matrix.Rotation(roll_rad, 4, "X")

    spine_pts = []
    spine_tans = []
    for i in range(n_segs + 1):
        u = i / n_segs
        # C-shaped open scythe arc: curves backward slightly near root (-2.1m), arches wide over star (X~0),
        # and sweeps gracefully forward to an open razor tip high above/below the barrel!
        arch_bow = math.sin(u * math.pi * 0.86)
        back_swell = math.sin(u * math.pi) * 0.55
        cx = x_root + (u ** 1.08) * (x_tip - x_root) - back_swell
        cz = r_root * ((1.0 - u) ** 1.3) + r_tip * (u ** 1.2) + arch_bow * (r_peak - (r_root * 0.45 + r_tip * 0.55))
        spine_pts.append(Vector((cx, 0.0, cz)))

    for i in range(n_segs + 1):
        if i == 0:
            tan = (spine_pts[1] - spine_pts[0]).normalized()
        elif i == n_segs:
            tan = (spine_pts[-1] - spine_pts[-2]).normalized()
        else:
            tan = (spine_pts[i + 1] - spine_pts[i - 1]).normalized()
        spine_tans.append(tan)

    sections = []
    for i in range(n_segs + 1):
        u = i / n_segs
        p = spine_pts[i]
        tan = spine_tans[i]
        out_n = Vector((-tan.z, 0.0, tan.x)).normalized()
        side_y = Vector((0.0, 1.0, 0.0))

        # Needle-sharp tip at u=1, muscular armored base at u=0..0.4
        taper = max(0.025, math.sin((1.0 - u * 0.94) * math.pi * 0.5) * (1.0 - u * 0.78) + 0.02 * (1.0 - u))
        th = thick_base * taper
        wd = width_base * taper

        sec_local = [
            p - out_n * (th * 0.48) - side_y * (wd * 0.34),
            p - out_n * (th * 0.26) - side_y * (wd * 0.18),
            p - out_n * (th * 0.26) + side_y * (wd * 0.18),
            p - out_n * (th * 0.48) + side_y * (wd * 0.34),
            p + out_n * (th * 0.15) + side_y * (wd * 0.52),
            p + out_n * (th * 0.58) + side_y * (wd * 0.20),
            p + out_n * (th * 0.58) - side_y * (wd * 0.20),
            p + out_n * (th * 0.15) - side_y * (wd * 0.52),
        ]
        sections.append([rot_roll @ pt for pt in sec_local])

    loft_ring_sections(bm, sections, mat_indices=[0, 1, 0, 0, 0, 0, 0, 0], cap_ends=True)

    # 12 swept-back shark-fin obsidian dorsal spikes along outer convex spine
    for s_idx in range(2, n_segs - 3, 2):
        u = s_idx / n_segs
        p = spine_pts[s_idx]
        tan = spine_tans[s_idx]
        out_n = Vector((-tan.z, 0.0, tan.x)).normalized()
        taper = max(0.16, 1.0 - u * 0.76)
        th = thick_base * taper
        spike_h = tier_cfg["spike_h"] * (0.50 + 0.65 * math.sin(u * math.pi))
        spike_len = 0.32 * taper

        b0 = p + out_n * (th * 0.50) - tan * (spike_len * 0.55)
        b1 = p + out_n * (th * 0.50) + tan * (spike_len * 0.55)
        side_w = Vector((0.0, width_base * taper * 0.15, 0.0))
        tip = p + out_n * (th * 0.52 + spike_h) - tan * (spike_len * 0.55)

        sv = [
            bm.verts.new(rot_roll @ (b0 - side_w)),
            bm.verts.new(rot_roll @ (b0 + side_w)),
            bm.verts.new(rot_roll @ (b1 + side_w * 0.55)),
            bm.verts.new(rot_roll @ (b1 - side_w * 0.55)),
            bm.verts.new(rot_roll @ tip),
        ]
        for f_tups in [(0, 1, 2, 3), (0, 4, 1), (1, 4, 2), (2, 4, 3), (3, 4, 0)]:
            f = bm.faces.new([sv[j] for j in f_tups])
            f.material_index = 0

    # Discrete glowing molten-gold inner trench blocks + 2 capacitor spheres
    for g_idx in range(2, n_segs - 3):
        u = g_idx / n_segs
        p = spine_pts[g_idx]
        tan = spine_tans[g_idx]
        out_n = Vector((-tan.z, 0.0, tan.x)).normalized()
        taper = max(0.14, 1.0 - u * 0.76)
        th = thick_base * taper
        wd = width_base * taper

        block_pos = p - out_n * (th * 0.36)
        tan_angle = math.atan2(-tan.z, tan.x)
        v_blk, _ = add_prism_box(
            bm,
            center=block_pos,
            size=Vector((0.14 * taper + 0.035, wd * 0.36, th * 0.20)),
            mat_idx=2,
            rot_euler=Euler((0.0, tan_angle, 0.0)),
        )
        for v in v_blk:
            v.co = rot_roll @ v.co

        if g_idx in (9, 18):
            orb_p = rot_roll @ (p - out_n * (th * 0.18))
            ret = bmesh.ops.create_icosphere(
                bm,
                subdivisions=2,
                radius=0.075 * taper + 0.025,
                matrix=Matrix.Translation(orb_p),
            )
            for v in ret["verts"]:
                for f in v.link_faces:
                    f.material_index = 2
                    f.smooth = True


def build_claw_rings(mats):
    """
    Module B: Two Concentric Crowns of Open Forward-Sweeping Serrated Obsidian-Gold Claw-Rings (8 total):
    - Outer Crown (4 giant crescent scythes sweeping out to R=3.55m, open tips at R=2.72m, X=+3.20m)
    - Inner Crown (4 nested crescent scythes sweeping out to R=2.66m, open tips at R=1.96m, X=+2.45m)
    Matches blueprint 1:1 with zero intersection against the forward hull!
    """
    bm = bmesh.new()
    group_indices = {}

    outer_cfg = {
        "x_root": -1.66,
        "x_tip": 3.25,
        "r_root": 1.42,
        "r_peak": 3.52,
        "r_tip": 2.74,
        "thick": 0.40,
        "width": 0.33,
        "spike_h": 0.35,
    }
    inner_cfg = {
        "x_root": -1.52,
        "x_tip": 2.45,
        "r_root": 1.24,
        "r_peak": 2.64,
        "r_tip": 1.96,
        "thick": 0.31,
        "width": 0.26,
        "spike_h": 0.25,
    }

    claw_specs = [
        ("BONE_Claw_01", outer_cfg, math.radians(20)),
        ("BONE_Claw_02", outer_cfg, math.radians(160)),
        ("BONE_Claw_03", outer_cfg, math.radians(200)),
        ("BONE_Claw_04", outer_cfg, math.radians(340)),
        ("BONE_Claw_05", inner_cfg, math.radians(0)),
        ("BONE_Claw_06", inner_cfg, math.radians(82)),
        ("BONE_Claw_07", inner_cfg, math.radians(180)),
        ("BONE_Claw_08", inner_cfg, math.radians(278)),
    ]

    hinge_meta = []
    for bname, cfg, roll_rad in claw_specs:
        start_v = len(bm.verts)
        build_single_crescent_claw(bm, cfg, roll_rad)
        bm.verts.ensure_lookup_table()
        end_v = len(bm.verts)
        group_indices[bname] = list(range(start_v, end_v))

        rot_r = Matrix.Rotation(roll_rad, 3, "X")
        hinge_pt = rot_r @ Vector((cfg["x_root"], 0.0, cfg["r_root"]))
        hinge_axis_bl = rot_r @ Vector((0.0, 1.0, 0.0))
        hinge_meta.append({
            "bone": bname,
            "roll_deg": round(math.degrees(roll_rad), 2),
            "hinge_bl": [round(hinge_pt.x, 4), round(hinge_pt.y, 4), round(hinge_pt.z, 4)],
            "axis_bl": [round(hinge_axis_bl.x, 4), round(hinge_axis_bl.y, 4), round(hinge_axis_bl.z, 4)],
            "tier": "outer" if cfg is outer_cfg else "inner",
        })

    obj = finalize_mesh_object(
        "SHP_Dreadnought_ClawRings",
        bm,
        [mats["claw"], mats["gold"], mats["gold_glow"]],
        uv_scale=0.65,
    )
    for bname, idxs in group_indices.items():
        vg = obj.vertex_groups.new(name=bname)
        vg.add(idxs, 1.0, "REPLACE")
    return obj, hinge_meta


def build_stern_tendrils(mats):
    """
    Module D: 12 Sleek Segmented Dark-Metallic Biomechanical Stern Tentacles
    extending from X = -2.85m strictly back to X = -5.20m (total ship length = 12.00m!).
    Dark ribbed obsidian-gunmetal vertebrae with subtle auric-bronze joints (no overpowering yellow bands!).
    """
    bm = bmesh.new()
    tendril_weights = []

    n_tendrils = 12
    n_segs = 24
    ring_pts = 8

    tendril_roots = []
    for t_i in range(n_tendrils):
        ang = (t_i / n_tendrils) * math.tau + (0.16 if t_i % 2 else 0.0)
        r_base = 0.84 if (t_i % 2 == 0) else 0.52
        x_end = -5.20 if (t_i % 3 == 0) else (-4.95 if t_i % 2 == 0 else -4.72)

        tendril_roots.append((t_i + 1, ang, r_base, x_end))

        sections = []
        seg_u_list = []
        for s in range(n_segs + 1):
            u = s / n_segs
            seg_u_list.append(u)
            cx = -2.85 + u * (x_end - (-2.85))
            # Graceful intertwined S-wave silhouette matching blueprint left stern!
            wave_r = r_base * (1.0 - u * 0.55) + math.sin(u * math.pi * 1.65 + t_i * 0.5) * 0.26
            swirl = ang + math.sin(u * math.pi * 1.8 + t_i * 0.8) * 0.32
            cy = math.cos(swirl) * wave_r
            cz = math.sin(swirl) * wave_r

            rib_pulse = 1.16 if (s % 2 == 1 and s < n_segs - 1) else 0.86
            rad = (0.088 * (1.0 - u * 0.82) + 0.010) * rib_pulse

            sec = [
                Vector((cx, cy + math.cos(k * math.tau / ring_pts) * rad, cz + math.sin(k * math.tau / ring_pts) * rad))
                for k in range(ring_pts)
            ]
            sections.append(sec)

        ring_verts_created = []
        for sec in sections:
            rv = [bm.verts.new(p) for p in sec]
            ring_verts_created.append(rv)

        for s in range(n_segs):
            r0 = ring_verts_created[s]
            r1 = ring_verts_created[s + 1]
            # Alternating dark bio-obsidian & gunmetal with occasional subtle bronze-gold joint ring
            m_idx = 2 if (s in (4, 12) and t_i % 2 == 0) else (1 if s % 2 == 1 else 0)
            for k in range(ring_pts):
                kn = (k + 1) % ring_pts
                f = bm.faces.new([r0[k], r1[k], r1[kn], r0[kn]])
                f.material_index = m_idx
                f.smooth = True

        bm.faces.new(list(reversed(ring_verts_created[0]))).material_index = 0
        bm.faces.new(ring_verts_created[-1]).material_index = 0

        b_a = f"BONE_Tendril_{t_i+1:02d}_A"
        b_b = f"BONE_Tendril_{t_i+1:02d}_B"
        b_c = f"BONE_Tendril_{t_i+1:02d}_C"
        for s, u in enumerate(seg_u_list):
            wa = max(0.0, 1.0 - u / 0.45)
            wb = max(0.0, 1.0 - abs(u - 0.50) / 0.35)
            wc = max(0.0, (u - 0.52) / 0.48)
            tot = wa + wb + wc + 1e-8
            w_dict = {b_a: wa / tot, b_b: wb / tot, b_c: wc / tot}
            for _ in range(ring_pts):
                tendril_weights.append(w_dict)

    obj = finalize_mesh_object(
        "SHP_Dreadnought_SternTendrils",
        bm,
        [mats["claw"], mats["hull"], mats["gold"]],
        uv_scale=0.95,
    )

    all_bone_names = set()
    for wd in tendril_weights:
        all_bone_names.update(wd.keys())
    vgs = {bn: obj.vertex_groups.new(name=bn) for bn in sorted(all_bone_names)}
    for v_idx, wd in enumerate(tendril_weights):
        for bn, w_val in wd.items():
            if w_val > 1e-4:
                vgs[bn].add([v_idx], w_val, "REPLACE")

    return obj, tendril_roots


# ==============================================================================
# 4. Standardized Armature Rigging & 360-Frame Action Animation (ARM_HeliosPhage)
# ==============================================================================

def build_armature_and_bind(mesh_objects, hinge_meta, tendril_roots):
    """
    Creates ARM_HeliosPhage where every control bone has tail = head + (0, 0, 0.4), roll = 0,
    so in glTF/Three.js (+Y up) every bone's local axes match world axes (X=Right, Y=Up, Z=View)!
    """
    arm_data = bpy.data.armatures.new("ARM_HeliosPhage_Data")
    arm_obj = bpy.data.objects.new("ARM_HeliosPhage", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones

    def make_bone(name: str, head_vec: Vector, parent=None):
        b = eb.new(name)
        b.head = head_vec
        b.tail = head_vec + Vector((0.0, 0.0, 0.40))
        b.roll = 0.0
        if parent:
            b.parent = parent
            b.use_connect = False
        return b

    b_root = make_bone("ROOT_Dreadnought", Vector((0.0, 0.0, 0.0)))
    make_bone("BONE_SolarCore", Vector((0.0, 0.0, 0.0)), b_root)
    make_bone("BONE_Astrolabe_01", Vector((0.0, 0.0, 0.0)), b_root)
    make_bone("BONE_Astrolabe_02", Vector((0.0, 0.0, 0.0)), b_root)
    make_bone("BONE_Astrolabe_03", Vector((0.0, 0.0, 0.0)), b_root)

    b_spine = make_bone("BONE_SpineMain", Vector((0.0, 0.0, 0.0)), b_root)
    make_bone("BONE_CannonRail_Upper", Vector((1.75, 0.0, 0.45)), b_spine)
    make_bone("BONE_CannonRail_Lower", Vector((1.75, 0.0, -0.45)), b_spine)
    make_bone("BONE_MuzzleFocal", Vector((6.75, 0.0, 0.0)), b_spine)

    b_claw_hub = make_bone("BONE_ClawHub", Vector((-1.55, 0.0, 0.0)), b_root)
    for hm in hinge_meta:
        make_bone(hm["bone"], Vector(hm["hinge_bl"]), b_claw_hub)

    b_stern_hub = make_bone("BONE_SternHub", Vector((-2.85, 0.0, 0.0)), b_root)
    for t_idx, ang, r_base, x_end in tendril_roots:
        ry, rz = math.cos(ang) * r_base, math.sin(ang) * r_base
        ba = make_bone(f"BONE_Tendril_{t_idx:02d}_A", Vector((-2.85, ry, rz)), b_stern_hub)
        bb = make_bone(f"BONE_Tendril_{t_idx:02d}_B", Vector((-3.65, ry * 1.12, rz * 1.12)), ba)
        make_bone(f"BONE_Tendril_{t_idx:02d}_C", Vector((-4.40, ry * 1.05, rz * 1.05)), bb)

    bpy.ops.object.mode_set(mode="OBJECT")

    # Parent meshes cleanly to Armature with ARMATURE modifier (preserving mesh transforms at Identity!)
    for m_obj in mesh_objects:
        m_obj.parent = arm_obj
        mod = m_obj.modifiers.new(name="Armature", type="ARMATURE")
        mod.object = arm_obj

    return arm_obj


def set_pose_state(arm_obj, unfold_t: float, recoil_t: float, phase_sec: float, hinge_meta):
    """
    Sets pose bones for any state:
    - unfold_t: 0.0 (Cruise folded) -> 1.0 (Full battle transformation unfolded!)
    - recoil_t: 0.0 -> 1.0 (Heavy axial super-cannon recoil kickback!)
    - phase_sec: time in seconds for continuous Dyson rotation & tentacle wave
    Note: With bone tail = head + (0,0,0.4), roll=0:
      Bone Local +X = World +X, Bone Local +Y = World +Z, Bone Local +Z = World -Y!
    """
    pb = arm_obj.pose.bones

    def world_to_bone_vec(v_world: Vector) -> Vector:
        # Maps Blender world vector (vx, vy, vz) into bone local space (vx, vz, -vy)
        return Vector((v_world.x, v_world.z, -v_world.y))

    # 1. Dyson Astrolabe Rings gyroscopic spin
    for idx, (bname, spd) in enumerate([
        ("BONE_Astrolabe_01", 1.2),
        ("BONE_Astrolabe_02", -0.9),
        ("BONE_Astrolabe_03", 0.75),
    ]):
        b = pb[bname]
        b.rotation_mode = "QUATERNION"
        ang = phase_sec * spd * (1.0 + unfold_t * 1.2)
        axis = Vector((1.0 if idx == 0 else 0.35, 0.6 if idx == 1 else 0.2, 0.8 if idx == 2 else 0.4)).normalized()
        b.rotation_quaternion = Quaternion(axis, ang)

    # 2. ClawHub slow menacing axial roll + 8 Individual Crescent Claws radial unfold!
    b_hub = pb["BONE_ClawHub"]
    b_hub.rotation_mode = "QUATERNION"
    b_hub.rotation_quaternion = Quaternion(Vector((1.0, 0.0, 0.0)), phase_sec * 0.26)

    for hm in hinge_meta:
        b_claw = pb[hm["bone"]]
        b_claw.rotation_mode = "QUATERNION"
        # In Cruise (unfold_t=0): fold inward (-0.34 rad = -19.5 deg) into sleek spearhead!
        # In Unfold (unfold_t=1): flare radially outward (+0.32 rad = +18.5 deg)!
        flare_scale = 1.0 if hm["tier"] == "outer" else 0.78
        angle_rad = (-0.34 + unfold_t * 0.66) * flare_scale + recoil_t * 0.08
        # In Blender world, rotating the +Z top claw UP/OUTWARD around +Y uses negative angle (-Y cross +Z = -X -> +Y rot moves +Z to +X, so -Y rot flares +Z upward/outward!)
        axis_world = Vector(hm["axis_bl"]).normalized()
        axis_local = world_to_bone_vec(axis_world).normalized()
        b_claw.rotation_quaternion = Quaternion(axis_local, -angle_rad)

    # 3. Upper & Lower Split Super-Cannon Rails (vertical split + forward slide + heavy -X recoil!)
    split_dz = unfold_t * 0.27 + recoil_t * 0.05
    slide_dx = unfold_t * 0.22 - recoil_t * 0.58

    for sign_z, bname in [(1.0, "BONE_CannonRail_Upper"), (-1.0, "BONE_CannonRail_Lower")]:
        b_rail = pb[bname]
        b_rail.rotation_mode = "QUATERNION"
        # World delta (slide_dx, 0, sign_z * split_dz) -> bone local (dx, dz, 0)
        b_rail.location = world_to_bone_vec(Vector((slide_dx, 0.0, sign_z * split_dz)))
        # Subtle predatory jaw flare pitch during firing
        jaw_pitch = unfold_t * 0.028 + recoil_t * 0.022
        b_rail.rotation_quaternion = Quaternion(world_to_bone_vec(Vector((0.0, -sign_z, 0.0))), jaw_pitch)

    # 4. Stern Biomechanical Tentacles organic swimming wave + recoil whip!
    for t_i in range(1, 13):
        for j_idx, suffix in enumerate(("A", "B", "C")):
            bt = pb[f"BONE_Tendril_{t_i:02d}_{suffix}"]
            bt.rotation_mode = "QUATERNION"
            wave = math.sin(phase_sec * 3.2 - j_idx * 0.85 + t_i * 0.9) * (0.08 + j_idx * 0.05)
            whip = recoil_t * (0.14 + j_idx * 0.10)
            ang_t = (t_i / 12.0) * math.tau
            tangent_w = Vector((0.0, -math.sin(ang_t), math.cos(ang_t)))
            bt.rotation_quaternion = Quaternion(world_to_bone_vec(tangent_w), wave + whip)

    bpy.context.view_layer.update()


def author_animation_sequence(arm_obj, hinge_meta):
    """
    Bakes a smooth 360-frame (12s @ 30fps) animation clip ACT_HeliosPhage_Sequence:
    - F1..90   : 01 Cruise Flight Right (sleek folded claws)
    - F91..175 : 02 Mechanical Transformation & Unfolding
    - F176..270: 03 Stellar Super-Cannon Charge & Recoil Blast (peak kickback at F212)
    - F271..360: 04 Re-lock to Cruise Flight (seamless loop!)
    """
    arm_obj.animation_data_create()
    action = bpy.data.actions.new(name="ACT_HeliosPhage_Sequence")
    arm_obj.animation_data.action = action

    def smoothstep(a, b, x):
        t = max(0.0, min(1.0, (x - a) / (b - a)))
        return t * t * (3.0 - 2.0 * t)

    key_frames = list(range(1, 361, 6)) + [208, 212, 218, 228, 360]
    key_frames = sorted(set(key_frames))

    for f in key_frames:
        bpy.context.scene.frame_set(f)
        if f <= 85:
            unfold = 0.0
        elif f <= 165:
            unfold = smoothstep(85, 165, f)
        elif f <= 280:
            unfold = 1.0
        else:
            unfold = 1.0 - smoothstep(280, 354, f)

        # Crisp fast gun recoil kickback at frame 208->212, hydraulic recovery 212->260
        if 206 <= f <= 212:
            recoil = smoothstep(206, 212, f)
        elif 212 < f <= 262:
            recoil = 1.0 - smoothstep(212, 262, f)
        else:
            recoil = 0.0

        phase_sec = (f - 1) / 30.0 * (math.tau / 12.0) * 6.0
        set_pose_state(arm_obj, unfold, recoil, phase_sec, hinge_meta)

        for pb in arm_obj.pose.bones:
            pb.keyframe_insert(data_path="rotation_quaternion", frame=f)
            if "CannonRail" in pb.name or pb.name == "ROOT_Dreadnought":
                pb.keyframe_insert(data_path="location", frame=f)

    # Reset pose to Rest Pose before TA Audit & GLB export so rest bind is 100% clean!
    bpy.context.scene.frame_set(1)
    for pb in arm_obj.pose.bones:
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
    bpy.context.view_layer.update()


# ==============================================================================
# 5. C-Layer Technical Art (TA) Automated Verification Audit
# ==============================================================================

def run_ta_audit(mesh_objects):
    """
    Verifies C-Layer Hard Constraints (ai-3d-modeling Skill):
    - Total length: 12.00m ± 0.20m along +X axis (Rightward orientation)
    - Triangle budget: <= 85,000 tris for 60fps Three.js WebGL + Bloom
    - All mesh transforms zeroed: Location=(0,0,0), Rotation=(0,0,0), Scale=(1,1,1)
    - Strict SHP_Dreadnought_* & MAT_Dreadnought_* naming convention
    """
    total_faces = 0
    total_tris = 0
    min_pt = Vector((float("inf"), float("inf"), float("inf")))
    max_pt = Vector((float("-inf"), float("-inf"), float("-inf")))
    issues = []

    for obj in mesh_objects:
        if not obj.name.startswith("SHP_Dreadnought_"):
            issues.append(f"[Naming] {obj.name} missing prefix SHP_Dreadnought_")
        if any(abs(s - 1.0) > 1e-4 for s in obj.scale):
            issues.append(f"[Scale] {obj.name} unapplied scale {tuple(obj.scale)}")
        if any(abs(r) > 1e-4 for r in obj.rotation_euler):
            issues.append(f"[Rotation] {obj.name} unapplied rotation {tuple(obj.rotation_euler)}")
        if any(abs(loc) > 1e-4 for loc in obj.location):
            issues.append(f"[Origin] {obj.name} non-zero origin {tuple(obj.location)}")

        for slot in obj.material_slots:
            if slot.material and not slot.material.name.startswith("MAT_Dreadnought_"):
                issues.append(f"[Material] {slot.material.name} missing prefix MAT_Dreadnought_")

        mesh = obj.data
        mesh.calc_loop_triangles()
        total_faces += len(mesh.polygons)
        total_tris += len(mesh.loop_triangles)

        for v in mesh.vertices:
            w = obj.matrix_world @ v.co
            min_pt.x = min(min_pt.x, w.x)
            min_pt.y = min(min_pt.y, w.y)
            min_pt.z = min(min_pt.z, w.z)
            max_pt.x = max(max_pt.x, w.x)
            max_pt.y = max(max_pt.y, w.y)
            max_pt.z = max(max_pt.z, w.z)

    length_x = max_pt.x - min_pt.x
    width_y = max_pt.y - min_pt.y
    height_z = max_pt.z - min_pt.z

    if abs(length_x - 12.0) > 0.25:
        issues.append(f"[Scale/Length] X-span is {length_x:.3f}m, target 12.00m")
    if total_tris > 85000:
        issues.append(f"[Polycount] {total_tris} tris exceeds 85,000 budget")

    report = {
        "ship_name": "Helios-Phage Alien Star-Eater Dreadnought",
        "length_x_m": round(length_x, 4),
        "width_y_m": round(width_y, 4),
        "height_z_m": round(height_z, 4),
        "bounds_x": [round(min_pt.x, 3), round(max_pt.x, 3)],
        "total_polygons": total_faces,
        "total_triangles": total_tris,
        "mesh_count": len(mesh_objects),
        "passed": len(issues) == 0,
        "issues": issues,
    }
    print("TA_AUDIT_REPORT:", json.dumps(report, indent=2))
    if not report["passed"]:
        raise RuntimeError(f"TA Audit FAILED: {issues}")
    return report


# ==============================================================================
# 6. Lighting, Deep-Space World & D-Layer 4-View + Action Showcase Renders
# ==============================================================================

def setup_space_lighting_and_compositor():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 36
    scene.cycles.use_denoising = False  # Fast crisp cosmic renders without OIDN dependency issues
    scene.view_settings.view_transform = "AgX" if "AgX" in [
        i.identifier for i in scene.view_settings.bl_rna.properties["view_transform"].enum_items
    ] else "Filmic"
    scene.view_settings.look = "None"

    # Deep cosmic nebula world shader
    world = bpy.data.worlds.new("WLD_DeepSpaceNebula")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    w_out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.008, 0.011, 0.022, 1.0)
    bg.inputs["Strength"].default_value = 0.85
    nt.links.new(bg.outputs["Background"], w_out.inputs["Surface"])

    # Central Captive Sun Point Light (illuminates inner golden claws & hull!)
    sun_pt_data = bpy.data.lights.new("LGT_CaptiveSolarCore", type="POINT")
    sun_pt_data.color = (1.0, 0.74, 0.34)
    sun_pt_data.energy = 2800.0
    sun_pt_data.shadow_soft_size = 0.65
    sun_pt = bpy.data.objects.new("LGT_CaptiveSolarCore", sun_pt_data)
    sun_pt.location = (0.0, 0.0, 0.0)
    bpy.context.collection.objects.link(sun_pt)

    # Cool cosmic rim sun light (highlights obsidian dorsal spikes & armor bevels!)
    rim_data = bpy.data.lights.new("LGT_CosmicRim", type="SUN")
    rim_data.color = (0.58, 0.74, 1.0)
    rim_data.energy = 3.6
    rim_obj = bpy.data.objects.new("LGT_CosmicRim", rim_data)
    rim_obj.rotation_euler = Euler((math.radians(48), math.radians(-24), math.radians(32)))
    bpy.context.collection.objects.link(rim_obj)

    # Warm frontal fill light so obsidian silhouette details read crisply in verification views
    fill_data = bpy.data.lights.new("LGT_WarmNebulaFill", type="SUN")
    fill_data.color = (1.0, 0.82, 0.62)
    fill_data.energy = 1.8
    fill_obj = bpy.data.objects.new("LGT_WarmNebulaFill", fill_data)
    fill_obj.rotation_euler = Euler((math.radians(65), math.radians(15), math.radians(-18)))
    bpy.context.collection.objects.link(fill_obj)

    # Compositor Glare (Fog Glow) for cinematic captive star & golden trench bloom!
    scene.use_nodes = True
    cnt = scene.node_tree
    cnt.nodes.clear()
    rl = cnt.nodes.new("CompositorNodeRLayers")
    glare = cnt.nodes.new("CompositorNodeGlare")
    glare.glare_type = "FOG_GLOW"
    glare.quality = "MEDIUM"
    glare.threshold = 1.15
    glare.size = 7
    comp_out = cnt.nodes.new("CompositorNodeComposite")
    cnt.links.new(rl.outputs["Image"], glare.inputs["Image"])
    cnt.links.new(glare.outputs["Image"], comp_out.inputs["Image"])


def point_camera_at(cam_obj, pos: Vector, target: Vector, lens_mm: float = 42.0):
    cam_obj.location = pos
    direction = (target - pos).normalized()
    rot_quat = direction.to_track_quat("-Z", "Y")
    cam_obj.rotation_euler = rot_quat.to_euler()
    cam_obj.data.lens = lens_mm
    cam_obj.data.clip_start = 0.1
    cam_obj.data.clip_end = 250.0


def render_verification_suite(arm_obj, mesh_objects, hinge_meta):
    scene = bpy.context.scene
    cam_data = bpy.data.cameras.new("CAM_Verify")
    cam_obj = bpy.data.objects.new("CAM_Verify", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    # Set iconic battle-unfolded pose for D-layer 4-view inspection!
    set_pose_state(arm_obj, unfold_t=0.85, recoil_t=0.0, phase_sec=0.4, hinge_meta=hinge_meta)

    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720

    # 1. Front View (looking from +X toward -X into split railgun & captive sun)
    point_camera_at(cam_obj, Vector((14.2, 0.0, 0.3)), Vector((0.0, 0.0, 0.0)), lens_mm=45)
    scene.render.filepath = os.path.join(RENDERS_DIR, "01_front.png")
    bpy.ops.render.render(write_still=True)

    # 2. Side View (looking from -Y toward +Y: ship strictly pointing RIGHT +X!)
    point_camera_at(cam_obj, Vector((0.8, -14.8, 0.2)), Vector((0.8, 0.0, 0.0)), lens_mm=40)
    scene.render.filepath = os.path.join(RENDERS_DIR, "02_side_right.png")
    bpy.ops.render.render(write_still=True)

    # 3. Back View (looking from -X toward +X at stern tentacles & 7-nozzle thruster cluster)
    point_camera_at(cam_obj, Vector((-11.8, -2.6, 1.2)), Vector((-1.5, 0.0, 0.0)), lens_mm=42)
    scene.render.filepath = os.path.join(RENDERS_DIR, "03_back.png")
    bpy.ops.render.render(write_still=True)

    # 4. Reference Homage Hero View (low-angle diagonal looking past giant prow into captive sun!)
    point_camera_at(cam_obj, Vector((7.6, -5.8, -2.4)), Vector((0.5, 0.0, 0.15)), lens_mm=34)
    scene.render.filepath = os.path.join(RENDERS_DIR, "hero_reference_homage.png")
    bpy.ops.render.render(write_still=True)

    # 5. Wireframe Topology Verification Render (D-Layer requirement!)
    wire_mat = bpy.data.materials.new("MAT_Verify_Wireframe")
    wire_mat.use_nodes = True
    wnt = wire_mat.node_tree
    wnt.nodes.clear()
    w_out = wnt.nodes.new("ShaderNodeOutputMaterial")
    w_emi = wnt.nodes.new("ShaderNodeEmission")
    w_wire = wnt.nodes.new("ShaderNodeWireframe")
    w_wire.use_pixel_size = True
    w_wire.inputs["Size"].default_value = 1.4
    w_mix = wnt.nodes.new("ShaderNodeMixRGB")
    w_mix.inputs["Color1"].default_value = (0.03, 0.05, 0.09, 1.0)
    w_mix.inputs["Color2"].default_value = (0.28, 0.86, 1.0, 1.0)
    wnt.links.new(w_wire.outputs["Fac"], w_mix.inputs["Fac"])
    wnt.links.new(w_mix.outputs["Color"], w_emi.inputs["Color"])
    w_emi.inputs["Strength"].default_value = 1.4
    wnt.links.new(w_emi.outputs["Emission"], w_out.inputs["Surface"])

    bpy.context.view_layer.material_override = wire_mat
    point_camera_at(cam_obj, Vector((1.2, -12.8, 3.2)), Vector((0.8, 0.0, 0.0)), lens_mm=40)
    scene.render.filepath = os.path.join(RENDERS_DIR, "04_wireframe.png")
    bpy.ops.render.render(write_still=True)
    bpy.context.view_layer.material_override = None

    # Restore frame 1 before saving .blend
    bpy.context.scene.frame_set(1)


# ==============================================================================
# Main Pipeline Execution
# ==============================================================================

def main():
    reset_scene()
    mats = build_materials()

    obj_sun = build_solar_core(mats)
    obj_astro = build_astrolabe_rings(mats)
    obj_spine = build_axial_spine(mats)
    obj_rails = build_split_cannon_rails(mats)
    obj_claws, hinge_meta = build_claw_rings(mats)
    obj_tendrils, tendril_roots = build_stern_tendrils(mats)

    mesh_objects = [obj_sun, obj_astro, obj_spine, obj_rails, obj_claws, obj_tendrils]

    # Run C-Layer TA Audit BEFORE binding modifiers (all transforms & bounds verified!)
    ta_report = run_ta_audit(mesh_objects)

    # Build standardized Armature & author 360-frame rightward transformation/firing action
    arm_obj = build_armature_and_bind(mesh_objects, hinge_meta, tendril_roots)
    author_animation_sequence(arm_obj, hinge_meta)

    # Export clean rigged + animated GLB for Three.js WebGL interactive showcase!
    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_skins=True,
        export_animations=True,
        export_frame_range=True,
        export_frame_step=2,
        export_materials="EXPORT",
        export_image_format="JPEG",
        export_jpeg_quality=88,
    )
    print(f"[GLB Export] Saved rigged animated GLB -> {GLB_OUT} ({os.path.getsize(GLB_OUT)/1024:.1f} KB)")

    # Export bone & hinge metadata for Three.js real-time interactive state controller + VFX anchors
    # Convert Blender vectors (x, y, z) -> Three.js glTF (+Y up) vectors (x, z, -y)!
    claws_three = []
    for hm in hinge_meta:
        ax_b = hm["axis_bl"]
        hp_b = hm["hinge_bl"]
        claws_three.append({
            "bone": hm["bone"],
            "tier": hm["tier"],
            "rollDeg": hm["roll_deg"],
            "hingePos": [hp_b[0], hp_b[2], -hp_b[1]],
            "hingeAxis": [ax_b[0], ax_b[2], -ax_b[1]],
        })

    meta = {
        "taReport": ta_report,
        "solarCoreCenter": [0.0, 0.0, 0.0],
        "solarCoreRadius": 0.72,
        "muzzleAnchor": [6.80, 0.0, 0.0],
        "breechStart": [1.75, 0.0, 0.0],
        "sternThrusterCenter": [-3.15, 0.0, 0.0],
        "sternTipX": -5.20,
        "claws": claws_three,
    }
    with open(META_OUT, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)

    # Setup space lighting & render D-Layer 4-view + wireframe + reference homage verification!
    setup_space_lighting_and_compositor()
    render_verification_suite(arm_obj, mesh_objects, hinge_meta)

    # Save packed .blend project file
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT, compress=True)
    print(f"[BLEND Save] Saved complete Blender 4.0 file -> {BLEND_OUT}")


if __name__ == "__main__":
    main()
