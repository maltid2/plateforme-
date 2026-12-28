"""Fabrique ce que l'outil embarque, dans src/assets/materiel :
  modeles.glb           les objets posés dans la 3D, un nœud par type (mètres, face avant vers +Z)
  <type>.webp           la grande image de la fiche
  <type>-petit.png      la petite image du plan, de la carte et des listes (PNG : lu par Word et Visio dans un .svg)
Usage : python exporter.py glb | python exporter.py images camera switch …   (Python avec le module bpy)"""
import os, sys, math
ICI = os.path.dirname(os.path.abspath(__file__)); SORTIE = os.path.join(ICI, '..', 'src', 'assets', 'materiel'); sys.path.insert(0, ICI)
import bpy
from materiel import *
A = [1, 2, 3, 5, 6, 8, 9, 14, 15, 20, 23, 28, 31]; q = (-.55, -1, .55)
TYPES = {   # type : (modèle, d'où on le regarde, largeur, hauteur de l'image)
    'switch': (lambda: switch('switch', A, [17]), q, 640, 300), 'serveur': (serveur, q, 640, 360), 'camera': (camera_tube, (-.8, -1, .3), 480, 400), 'dome': (camera_dome, (-.5, -1, -.35), 480, 400),
    'borne': (borne, (-.4, -.9, -.8), 480, 400), 'parefeu': (parefeu, q, 640, 300), 'onduleur': (onduleur, q, 640, 360), 'poste': (poste, (-.5, -1, .4), 560, 420), 'nvr': (nvr, q, 640, 360), 'passerelle': (passerelle, q, 640, 300),
    'nas': (nas, (-.6, -1, .4), 480, 420), 'imprimante': (imprimante, (-.6, -1, .45), 480, 420), 'telephone': (telephone, (-.4, -1, .75), 480, 400), 'autre': (autre, (-.5, -1, .6), 480, 320)}
# Les switchs, passerelles et pare-feu ont la façade de leurs vrais ports : l'outil les dessine lui-même en 3D.
DANS_LA_3D = {'serveur', 'camera', 'dome', 'borne', 'onduleur', 'poste', 'nvr', 'nas', 'imprimante', 'telephone', 'autre'}
def neuf(): bpy.ops.wm.read_factory_settings(use_empty=True); M.clear(); palette()
def glb():
    neuf()
    for n in sorted(DANS_LA_3D):
        avant = set(bpy.data.objects); o = TYPES[n][0](); o.name = n
        for x in set(bpy.data.objects)-avant-{o}: x.parent = o
    bpy.ops.export_scene.gltf(filepath=f'{SORTIE}/modeles.glb', export_format='GLB', export_apply=True, export_yup=True, export_animations=False, export_texcoords=False)
def image(nom):
    neuf(); f, vers, l, h = TYPES[nom]; f(); bpy.context.view_layer.update(); s = bpy.context.scene
    pts = [x.matrix_world @ Vector(c) for x in bpy.data.objects for c in x.bound_box]
    d = Vector(vers).normalized(); rot = d.to_track_quat('Z', 'Y'); R = rot.to_matrix(); u, v = R.col[0], R.col[1]
    a, b = [p.dot(u) for p in pts], [p.dot(v) for p in pts]; cx, cy = (min(a)+max(a))/2, (min(b)+max(b))/2; w, t = max(a)-min(a), max(b)-min(b)
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = max(w, t*l/h)*1.1; co = bpy.data.objects.new('c', c); s.collection.objects.link(co); co.rotation_euler = rot.to_euler(); co.location = u*cx+v*cy+d*5; s.camera = co
    wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True; fond = wd.node_tree.nodes['Background'].inputs; fond[0].default_value = (.8, .87, .95, 1); fond[1].default_value = .55
    T = max(w, t); ce = u*cx+v*cy
    for lo, e, ta in ((Vector((-1.2, -1.6, 1.8)), 95, 1), (Vector((1.6, -1, .5)), 28, .8), (Vector((.3, 1.4, 1.6)), 60, .8)):
        li = bpy.data.lights.new('l', 'AREA'); li.size = ta*T; li.energy = e*T*T; lo2 = bpy.data.objects.new('l', li); s.collection.objects.link(lo2); lo2.location = ce+lo*T*1.3; lo2.rotation_euler = (-lo).to_track_quat('-Z', 'Y').to_euler()
    s.render.engine = 'CYCLES'; s.cycles.samples = 40; s.cycles.use_denoising = True; s.render.film_transparent = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.view_settings.exposure = .5
    g = s.render.image_settings; g.color_mode = 'RGBA'
    for fmt, k, fin in (('WEBP', 1, '.webp'), ('PNG', 168/l, '-petit.png')):
        s.render.resolution_x, s.render.resolution_y = round(l*k), round(h*k); g.file_format = fmt; g.quality = 86; s.render.filepath = f'{SORTIE}/{nom}{fin}'; bpy.ops.render.render(write_still=True)
    alleger(f'{SORTIE}/{nom}-petit.png')
def alleger(f):
    """64 couleurs suffisent aux petites images : 2 Ko au lieu de 20."""
    try: from PIL import Image
    except ImportError: print('Pillow absent : petite image non allégée'); return
    i = Image.open(f).convert('RGBA'); i.quantize(64, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(f, optimize=True)
if __name__ == '__main__':
    if sys.argv[1] == 'glb': glb()
    else:
        for n in sys.argv[2:] or TYPES: image(n)
