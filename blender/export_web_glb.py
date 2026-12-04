#!/usr/bin/env python3
"""
Exports a clean, CSP-safe (zero embedded image/blob textures) rigged GLB
from helios_phage_dreadnought.blend for Three.js synchronous CanvasTexture binding.
Preserves all 6 SHP_Dreadnought_* meshes, world-space Box UVs, material slot names,
ARM_HeliosPhage skeleton, and vertex group weights.
"""

import os
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
BLEND_IN = os.path.join(SCRIPT_DIR, "helios_phage_dreadnought.blend")
GLB_OUT = os.path.join(PROJECT_DIR, "public", "models", "helios_phage_dreadnought.glb")

bpy.ops.wm.open_mainfile(filepath=BLEND_IN)

# Reset armature to clean Rest Pose for bind export
arm = bpy.data.objects.get("ARM_HeliosPhage")
if arm:
    if arm.animation_data:
        arm.animation_data_clear()
    for pb in arm.pose.bones:
        pb.location = (0.0, 0.0, 0.0)
        pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)
bpy.context.view_layer.update()

# Replace node trees with clean textureless Principled BSDF materials (keeping exact MAT_Dreadnought_* names!)
# so GLTFLoader.parse() never invokes URL.createObjectURL(blob) in strict CSP sandboxes!
mat_colors = {
    "MAT_Dreadnought_ObsidianHull": ((0.06, 0.075, 0.11, 1.0), 0.86, 0.34),
    "MAT_Dreadnought_ClawCarapace": ((0.07, 0.08, 0.12, 1.0), 0.88, 0.30),
    "MAT_Dreadnought_AuricGold": ((0.85, 0.64, 0.24, 1.0), 0.94, 0.22),
    "MAT_Dreadnought_GoldCoreGlow": ((1.0, 0.74, 0.20, 1.0), 0.40, 0.20),
    "MAT_Dreadnought_SolarCore": ((1.0, 0.90, 0.62, 1.0), 0.0, 0.15),
    "MAT_Dreadnought_PlasmaThruster": ((1.0, 0.42, 0.08, 1.0), 0.0, 0.20),
}

for mat in bpy.data.materials:
    if mat.name in mat_colors:
        col, met, rgh = mat_colors[mat.name]
        mat.use_nodes = True
        nt = mat.node_tree
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.inputs["Base Color"].default_value = col
        bsdf.inputs["Metallic"].default_value = met
        bsdf.inputs["Roughness"].default_value = rgh
        nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

# Select only ARM_HeliosPhage + SHP_Dreadnought_* meshes (no Cycles cameras/lights)
for obj in bpy.data.objects:
    obj.select_set(obj.name == "ARM_HeliosPhage" or obj.name.startswith("SHP_Dreadnought_"))

bpy.ops.export_scene.gltf(
    filepath=GLB_OUT,
    use_selection=True,
    export_format="GLB",
    export_yup=True,
    export_apply=False,
    export_texcoords=True,
    export_normals=True,
    export_skins=True,
    export_animations=False,
    export_materials="EXPORT",
    export_cameras=False,
    export_lights=False,
)

print(f"[Web GLB Export] Clean zero-blob GLB saved -> {GLB_OUT} ({os.path.getsize(GLB_OUT)/1024:.1f} KB)")
