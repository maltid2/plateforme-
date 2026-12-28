import sys; D = sys.argv[1]; sys.path[:0] = [D, D + "/../modeles3d"]
import bpy, math
from materiel import *
def rendu(nom, f, dir, l, h, marge=1.12, ortho=False):
    bpy.ops.wm.read_factory_settings(use_empty=True); M.clear(); palette(); o = f(); bpy.context.view_layer.update(); s = bpy.context.scene
    pts = [x.matrix_world @ Vector(c) for x in bpy.data.objects if x.type == 'MESH' for c in x.bound_box]
    d = Vector(dir).normalized(); q = d.to_track_quat('Z', 'Y'); R = q.to_matrix(); u, v = R.col[0], R.col[1]
    a, b = [p.dot(u) for p in pts], [p.dot(v) for p in pts]; cx, cy = (min(a)+max(a))/2, (min(b)+max(b))/2; w, t = max(a)-min(a), max(b)-min(b)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = max(w, t*l/h)*marge; co = bpy.data.objects.new('c', c); s.collection.objects.link(co); co.rotation_euler = q.to_euler(); co.location = u*cx+v*cy+d*(5); s.camera = co
    wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (.8, .87, .95, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = .55
    T = max(w, t); ce = u*cx+v*cy
    for lo, e, ta in ((Vector((-1.2, -1.6, 1.8)), 95, 1), (Vector((1.6, -1, .5)), 28, .8), (Vector((.3, 1.4, 1.6)), 60, .8)):
        li = bpy.data.lights.new('l', 'AREA'); li.size = ta*T; li.energy = e*T*T; lo2 = bpy.data.objects.new('l', li); s.collection.objects.link(lo2); lo2.location = ce+lo*T*1.3; lo2.rotation_euler = (-lo).to_track_quat('-Z', 'Y').to_euler()
    s.render.engine = 'CYCLES'; s.cycles.samples = 40; s.cycles.use_denoising = True; s.render.film_transparent = True; s.render.resolution_x, s.render.resolution_y = l, h; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .5
    s.render.image_settings.file_format = 'WEBP'; s.render.image_settings.quality = 88; s.render.image_settings.color_mode = 'RGBA'; s.render.filepath = f'{D}/vig/{nom}.webp'; bpy.ops.render.render(write_still=True)
hash_ = lambda n: sum(map(ord, n))
A = [1,2,3,5,6,8,9,14,15,20,23,28,31]; q = (-.55, -1, .55)
for n, f, d, l, h in (('switch', lambda: switch('s', A, [17]), q, 640, 300), ('serveur', serveur, q, 640, 360), ('camera', camera_tube, (-.8, -1, .3), 480, 400), ('dome', camera_dome, (-.5, -1, -.35), 360, 300), ('borne', borne, (-.4, -.9, -.8), 360, 300), ('parefeu', parefeu, q, 640, 300), ('onduleur', onduleur, q, 640, 360), ('poste', poste, q, 480, 400),
  ('f-switch', lambda: switch('s', A, [17]), (0, -1, 0), 900, 92), ('f-coeur', lambda: switch('s', list(range(1, 40, 2)), []), (0, -1, 0), 900, 92), ('f-serveur', serveur, (0, -1, 0), 900, 172), ('f-parefeu', parefeu, (0, -1, 0), 900, 92)):
    if hash_(n) % 2 == int(sys.argv[2]): rendu(n, f, d, l, h, 1.02 if n.startswith('f-') else 1.1)
