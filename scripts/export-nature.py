# blender -b --factory-startup --disable-autoexec -P scripts/export-nature.py -- <pack>/OBJ
import bpy
import sys
from pathlib import Path

source = Path(sys.argv[sys.argv.index('--') + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
for name in ['PalmTree_1', 'Rock_Moss_1']:
    bpy.ops.wm.obj_import(filepath=str(source / (name + '.obj')))
    objects = list(bpy.context.selected_objects)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    bpy.context.object.name = name
    bpy.ops.object.select_all(action='DESELECT')
target = Path(__file__).resolve().parents[1] / 'src/assets/mirador-nature.glb'
bpy.ops.export_scene.gltf(filepath=str(target), export_format='GLB', export_animations=False)
