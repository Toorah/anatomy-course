# Export Z-Anatomy systems to one GLB per layer, decimated, with clean part names.
import bpy, sys, re, os
src, outdir = sys.argv[-2], sys.argv[-1]
bpy.ops.wm.open_mainfile(filepath=src, load_ui=False, use_scripts=False)
LAYERS = {  # collection prefix -> (layer, triangle budget)
    '1:': ('skeleton', 220000), '3:': ('joints', 50000), '4:': ('muscles', 330000),
    '5:': ('vessels', 90000), '6:': ('lymph', 40000), '7:': ('nerves', 160000), '8:': ('organs', 90000),
}
SIDE = {'l': 'left', 'r': 'right'}
def clean(name):
    m = re.match(r'^(.*?)(?:\.([a-z]+))?$', name)
    base, suf = m.group(1), m.group(2)
    if suf and suf not in SIDE: return None
    base = base.strip()
    if base.startswith('(') and base.endswith(')'): base = base[1:-1].strip()
    if not re.search(r'[A-Za-z]', base): return None
    return f'{base} ({SIDE[suf]})' if suf else base

# make everything visible so the depsgraph evaluates it
for o in bpy.data.objects:
    o.hide_viewport = False; o.hide_set(False)
for c in bpy.data.collections: c.hide_viewport = False
for lc in bpy.context.view_layer.layer_collection.children:
    lc.exclude = False; lc.hide_viewport = False
    def rec(l):
        l.exclude = False; l.hide_viewport = False
        for ch in l.children: rec(ch)
    rec(lc)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
tris = lambda me: sum(len(p.vertices) - 2 for p in me.polygons)

out_scene = bpy.data.scenes.new('export')
for col in bpy.context.scene.collection.children:
    key = next((k for k in LAYERS if col.name.startswith(k)), None)
    if not key: continue
    layer, budget = LAYERS[key]
    items = []
    for o in col.all_objects:
        if o.type not in ('MESH', 'CURVE'): continue
        n = clean(o.name)
        if not n: continue
        ev = o.evaluated_get(dg)
        try: me = bpy.data.meshes.new_from_object(ev, depsgraph=dg)
        except Exception: continue
        if not me or len(me.polygons) == 0: continue
        me.transform(o.matrix_world)
        items.append((n, me))
    total = sum(tris(me) for _, me in items) or 1
    r = min(1.0, budget / total)
    lc = bpy.data.collections.new(layer); out_scene.collection.children.link(lc)
    seen = {}
    for n, me in items:
        t = tris(me)
        ratio = max(r, min(1.0, 250 / max(t, 1)))
        ob = bpy.data.objects.new(n, me)
        lc.objects.link(ob)
        if ratio < 0.98:
            mod = ob.modifiers.new('dec', 'DECIMATE'); mod.ratio = ratio
    print(layer, 'objects', len(items), 'tris', total, 'ratio', round(r, 3), flush=True)

bpy.context.window.scene = out_scene if bpy.context.window else None
os.makedirs(outdir, exist_ok=True)
for lc in out_scene.collection.children:
    # apply decimation into fresh meshes
    dg2 = out_scene.view_layers[0].depsgraph if out_scene.view_layers else None
    sc = bpy.data.scenes.new('tmp_' + lc.name); sc.collection.children.link(lc)
    vl = sc.view_layers[0]; vl.update()
    dgx = vl.depsgraph
    for ob in list(lc.objects):
        if ob.modifiers:
            me = bpy.data.meshes.new_from_object(ob.evaluated_get(dgx), depsgraph=dgx)
            ob.modifiers.clear(); ob.data = me
    bpy.ops.export_scene.gltf(filepath=os.path.join(outdir, lc.name + '.glb'), export_format='GLB',
        use_active_scene=False, export_materials='NONE', export_normals=True, export_texcoords=False,
        export_apply=False, use_selection=False, export_extras=False, export_yup=True,
        export_animations=False, export_skins=False, export_morph=False,
        **({'scene': sc.name} if False else {})) if False else None
    # exporter works on the active scene: switch by window-less override
    with bpy.context.temp_override(scene=sc, view_layer=vl):
        bpy.ops.export_scene.gltf(filepath=os.path.join(outdir, lc.name + '.glb'), export_format='GLB',
            export_materials='NONE', export_normals=True, export_texcoords=False, use_active_scene=True,
            export_animations=False, export_skins=False, export_morph=False, export_yup=True)
    print('exported', lc.name, len(lc.objects), flush=True)
