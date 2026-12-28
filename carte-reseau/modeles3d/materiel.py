"""Matériel réseau modélisé dans Blender (mètres). Face avant vers -Y."""
import bpy, bmesh, math
from mathutils import Vector, Matrix
M = {}
def mat(nom, c, rug=.5, metal=0., emi=0., alpha=1., spec=.5):
    if nom in M: return M[nom]
    m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    c = tuple(int(c[i:i+2], 16)/255 for i in (1, 3, 5)); lin = tuple(x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c) + (1,)
    b.inputs['Base Color'].default_value = lin; b.inputs['Roughness'].default_value = rug; b.inputs['Metallic'].default_value = metal
    b.inputs['Specular IOR Level'].default_value = spec
    if emi: b.inputs['Emission Color'].default_value = lin; b.inputs['Emission Strength'].default_value = emi
    if alpha < 1: b.inputs['Transmission Weight'].default_value = 1; b.inputs['Alpha'].default_value = alpha; b.inputs['IOR'].default_value = 1.05
    M[nom] = m; return m
def palette():
    mat('noir', '#17191c', .45, .3); mat('noir2', '#0a0b0c', .7); mat('gris', '#3a3f45', .42, .6); mat('acier', '#a9afb5', .32, .9); mat('blanc', '#eceeef', .4)
    mat('trou', '#030303', .9); mat('verre', '#9fb4c0', .05, 0, 0, .25); mat('lentille', '#05070a', .05, 0, 0, 1, 1); mat('vert', '#35e07a', .4, 0, 5); mat('ambre', '#ff9a1f', .4, 0, 5); mat('bleu', '#2f7fd6', .45); mat('orange', '#ee7d1a', .45)
    mat('ecran', '#1c5f8a', .3, 0, 1.2); mat('herbe', '#a9c9ae', .95); mat('sol', '#c9ced2', .8); mat('mur', '#fbfbfa', .85); mat('coupe', '#06314a', .7); mat('dalle', '#eceae4', .75); mat('bois', '#b99b78', .6); mat('texte', '#dfe5ea', .5)
    mat('asphalte', '#8d959b', .9); mat('ligne', '#f5f6f6', .8); mat('voiture', '#b7bec4', .35, .3); mat('voiture2', '#5d6a74', .35, .3); mat('vitre', '#20292f', .1); mat('ineo', '#6fbf93', .5); mat('jaune', '#e6c33c', .5); mat('beton', '#cfd6da', .9)

class Piece:
    """Accumule des volumes par matière, puis en fait un seul objet."""
    def __init__(s, nom): s.nom, s.bm, s.mats = nom, bmesh.new(), []
    def _i(s, m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def _pose(s, geo, m, T):
        fs = {f for v in geo for f in v.link_faces}; i = s._i(m)
        for f in fs: f.material_index = i
        bmesh.ops.transform(s.bm, matrix=T, verts=geo); return fs
    def boite(s, m, x, y, z, l, p, h, arr=0, rot=None):
        """Boîte de coin bas (x centre, y centre, z bas), arrondie de `arr`."""
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1); bmesh.ops.transform(b, matrix=Matrix.Diagonal((l, p, h, 1)), verts=b.verts)
        if arr: bmesh.ops.bevel(b, geom=list(b.edges), offset=arr, segments=2, profile=.5, affect='EDGES')
        T = Matrix.Translation((x, y, z+h/2)) @ (rot or Matrix.Identity(4)); s._fusion(b, m, T, bool(arr)); return s
    def cyl(s, m, x, y, z, r, h, axe='Z', n=24, r2=None, arr=0, rot=None):
        b = bmesh.new(); bmesh.ops.create_cone(b, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
        if arr: bmesh.ops.bevel(b, geom=[e for e in b.edges if abs(e.verts[0].co.z-e.verts[1].co.z) < 1e-6], offset=arr, segments=2, profile=.5, affect='EDGES')
        R = {'Z': Matrix.Identity(4), 'Y': Matrix.Rotation(math.pi/2, 4, 'X'), 'X': Matrix.Rotation(math.pi/2, 4, 'Y')}[axe]
        s._fusion(b, m, Matrix.Translation((x, y, z)) @ (rot or Matrix.Identity(4)) @ R, True); return s
    def sphere(s, m, x, y, z, r, coupe=None):
        b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=28, v_segments=16, radius=r)
        if coupe == 'bas': bmesh.ops.delete(b, geom=[v for v in b.verts if v.co.z > 1e-4], context='VERTS')
        s._fusion(b, m, Matrix.Translation((x, y, z)), True); return s
    def _fusion(s, b, m, T, lisse):
        i = s._i(m); b.transform(T); me = bpy.data.meshes.new('t')
        for f in b.faces: f.smooth = lisse
        b.to_mesh(me); b.free(); n = len(s.bm.faces); s.bm.from_mesh(me); bpy.data.meshes.remove(me); s.bm.faces.ensure_lookup_table()
        for f in s.bm.faces[n:]: f.material_index = i
    def objet(s, loc=(0, 0, 0), rz=0, parent=None):
        me = bpy.data.meshes.new(s.nom); s.bm.to_mesh(me); s.bm.free()
        for m in s.mats: me.materials.append(M[m])
        me.set_sharp_from_angle(angle=math.radians(35)); o = bpy.data.objects.new(s.nom, me); bpy.context.collection.objects.link(o)
        o.location = loc; o.rotation_euler.z = rz; o.parent = parent; return o
def copie(o, loc, rz=0, parent=None, ech=1):
    c = o.copy(); bpy.context.collection.objects.link(c); c.location = loc; c.rotation_euler.z = rz; c.parent = parent; c.scale = (ech,)*3; return c
def texte(t, loc, taille, m='texte', parent=None, align='LEFT', rx=math.pi/2, gras=False):
    c = bpy.data.curves.new(t, 'FONT'); c.body = t; c.size = taille; c.align_x = align; c.align_y = 'CENTER'
    f = '/usr/share/fonts/truetype/liberation/LiberationSans-%s.ttf' % ('Bold' if gras else 'Regular'); c.font = bpy.data.fonts.load(f, check_existing=True)
    c.materials.append(M[m]); o = bpy.data.objects.new(t, c); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler.x = rx; o.parent = parent; return o
def cable(pts, r, m, parent=None, rond=.05):
    """Câble passant par les points, angles arrondis."""
    P = [Vector(p) for p in pts]; L = [P[0]]
    for a, b, c in zip(P, P[1:], P[2:]):
        u, v = (a-b), (c-b); d = min(rond, u.length*.48, v.length*.48); p1, p2 = b+u.normalized()*d, b+v.normalized()*d
        for k in range(7): t = k/6; L.append(p1*(1-t)**2 + b*2*t*(1-t) + p2*t*t)
    L.append(P[-1]); cu = bpy.data.curves.new('cable', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 3
    sp = cu.splines.new('POLY'); sp.points.add(len(L)-1)
    for q, p in zip(sp.points, L): q.co = (*p, 1)
    cu.materials.append(M[m]); o = bpy.data.objects.new('cable', cu); bpy.context.collection.objects.link(o); o.parent = parent; return o

U = .04445
def oreilles(p, h, prof):
    for s in (-1, 1):
        p.boite('noir', s*.2297, -prof/2+.0015, 0, .0235, .003, h, .0006)
        for z in ([h/2] if h < .06 else [.018, h-.018]): p.cyl('acier', s*.2345, -prof/2-.001, z, .0035, .003, 'Y', 12)
def port(p, x, y, z, actif=0, l=.0125, h=.0098):
    p.boite('acier', x, y, z-h/2-.0012, l+.0028, .0022, h+.0024); p.boite('trou', x, y-.0006, z-h/2, l, .0022, h)
    if actif: p.boite('vert' if actif == 1 else 'ambre', x-l/2+.0018, y-.0022, z+h/2+.0018, .0026, .001, .0012)
def pos_port(n):
    """Centre d'un port RJ45 d'un switch 48 ports (1 à 48)."""
    c = (n-1)//2; return Vector((-.188+c*.0143+(c//6)*.0055, -.151, .0315 if n % 2 else .0145))
def switch(nom, actifs=(), ambres=(), n=48):
    p = Piece(nom); y = -.15; h = .0432; p.boite('gris', 0, .002, 0, .438, .296, h, .0012); p.boite('noir', 0, y+.001, .0006, .438, .004, h-.0012, .0008); oreilles(p, h, .3)
    for i in range(1, n+1): q = pos_port(i); port(p, q.x, y-.0015, q.z, 2 if i in ambres else 1 if i in actifs else 0)
    for i in range(4): port(p, .176+(i//2)*.017, y-.0015, .0315 if i % 2 == 0 else .0145, 1 if i == 0 else 0, .0142, .0092)
    for i in range(3): p.cyl('vert' if i == 0 else 'gris', -.2115, y-.0012, .012+i*.007, .0012, .002, 'Y', 10)
    return p.objet()
def serveur(nom='serveur'):
    p = Piece(nom); h = .0868; y = -.33; p.boite('gris', 0, 0, 0, .436, .66, h, .0015); p.boite('noir', 0, y, .001, .436, .012, h-.002, .002); oreilles(p, h, .67)
    for c in range(4):
        for r in range(3):
            x, z = -.145+c*.0985, .006+r*.0258; p.boite('noir2', x, y-.0065, z, .095, .003, .0236, .0008); p.boite('gris', x-.006, y-.0085, z+.004, .074, .003, .0156, .0015)
            for k in range(5): p.boite('trou', x-.034+k*.0128, y-.0103, z+.007, .009, .001, .0095)
            p.cyl('vert', x+.0405, y-.0085, z+.0165, .0014, .002, 'Y', 8)
    p.boite('acier', -.207, y-.007, .012, .012, .004, .062, .001); p.cyl('vert', -.207, y-.0095, .064, .003, .003, 'Y', 14); return p.objet()
def onduleur():
    p = Piece('onduleur'); h = .0868; y = -.28; p.boite('noir', 0, 0, 0, .436, .56, h, .002); p.boite('noir2', 0, y-.002, .002, .432, .006, h-.004, .002); oreilles(p, h, .57)
    p.boite('gris', 0, y-.006, .018, .105, .004, .05, .002); p.boite('ecran', 0, y-.0085, .024, .088, .002, .038)
    for s in (-1, 1):
        for i in range(9): p.boite('trou', s*(.085+i*.0145), y-.0055, .014, .0065, .002, .058, .0008)
    return p.objet()
def parefeu():
    p = Piece('pare-feu'); h = .0432; y = -.14; p.boite('blanc', 0, 0, 0, .436, .28, h, .002); p.boite('noir', .02, y-.001, .006, .33, .003, .031, .001); oreilles(p, h, .29)
    for i in range(12): port(p, -.12+(i//2)*.0152, y-.003, .0292 if i % 2 else .0138, 1 if i < 5 else 0)
    for i in range(4): port(p, .02+i*.0185, y-.003, .0215, 0, .0142, .0092)
    p.boite('jaune', -.19, y-.0015, .012, .024, .002, .02, .001); return p.objet()
def brassage():
    p = Piece('brassage'); h = .0432; y = -.05; p.boite('noir', 0, 0, 0, .436, .1, h, .001); oreilles(p, h, .11)
    for i in range(24): x = -.196+i*.0165+(i//6)*.004; port(p, x, y-.001, .02); p.boite('blanc', x, y-.0015, .031, .0125, .001, .006)
    return p.objet()
def passe_cables():
    p = Piece('passe-cables'); p.boite('noir', 0, 0, 0, .436, .012, .0432, .001); oreilles(p, .0432, .012)
    for i in range(5):
        x = -.17+i*.085; p.boite('noir', x, -.03, .004, .006, .055, .003, .001); p.boite('noir', x, -.03, .036, .006, .055, .003, .001); p.boite('noir', x, -.0575, .004, .006, .003, .035, .001)
    return p.objet()
def obturateur(u=1):
    p = Piece('obturateur'); p.boite('noir', 0, 0, .0006, .436, .004, U*u-.0018, .001); oreilles(p, U*u-.002, .004); return p.objet()
def baie(u=42, prof=.8, porte=100):
    """Baie : l'intérieur commence à z=.1 ; façades à y=-prof/2+.07."""
    H = u*U+.17; p = Piece('baie'); l = .6; a = .03
    p.boite('noir', 0, 0, .04, l, prof, .05, .004); p.boite('noir', 0, 0, H-.05, l, prof, .05, .004)
    for sx in (-1, 1):
        for sy in (-1, 1): p.boite('noir', sx*(l/2-a/2), sy*(prof/2-a/2), .05, a, a, H-.06, .003); p.cyl('noir2', sx*(l/2-.05), sy*(prof/2-.06), .022, .022, .03, 'X', 16)
        p.boite('noir', sx*(l/2-.002), 0, .09, .003, prof-.05, H-.14); p.boite('acier', sx*.2425, -prof/2+.075, .09, .022, .002, u*U+.01)
        for k in range(u*3): p.boite('trou', sx*.2375, -prof/2+.0735, .1+(k+.5)*U/3-.003, .006, .0015, .0062)
    p.boite('noir2', 0, prof/2-.004, .09, l-.04, .003, H-.14)
    for i in range(3): p.cyl('noir2', -.15+i*.15, .05, H, .055, .004, 'Z', 28)
    o = p.objet()
    if porte is not None:
        d = Piece('porte'); t = .02
        for x in (.018, l-.018): d.boite('noir', x, 0, .07, .036, t, H-.09, .003)
        for z in (.07, H-.056): d.boite('noir', l/2, 0, z, l, t, .036, .003)
        d.boite('verre', l/2, 0, .1, l-.07, .004, H-.15); d.boite('acier', l-.018, -.014, H*.5, .012, .012, .11, .003); d.objet((-l/2, -prof/2-.012, 0), -math.radians(porte), o)
    return o
def camera_tube():
    p = Piece('camera'); R = Matrix.Rotation(math.radians(14), 4, 'X')
    p.cyl('blanc', 0, .09, 0, .05, .028, 'Y', 32, arr=.004); p.cyl('blanc', 0, .055, 0, .014, .06, 'Y', 18); p.sphere('gris', 0, .02, 0, .022)
    p.cyl('blanc', 0, -.075, -.012, .04, .19, 'Y', 36, arr=.004, rot=R); p.cyl('noir2', 0, -.168, -.035, .037, .012, 'Y', 36, rot=R); p.cyl('lentille', 0, -.175, -.037, .017, .008, 'Y', 28, rot=R)
    p.boite('blanc', 0, -.085, .022, .088, .215, .005, .002, rot=R)
    for k in range(10): a = k*math.pi/5; p.cyl('gris', math.cos(a)*.0275, -.1745+math.sin(a)*.006, -.0365+math.sin(a)*.0268, .0035, .004, 'Y', 10, rot=R)
    return p.objet()
def camera_dome():
    p = Piece('dome'); p.cyl('blanc', 0, 0, -.018, .066, .036, 'Z', 40, arr=.005); p.sphere('lentille', 0, 0, -.034, .047, 'bas'); return p.objet()
def borne():
    p = Piece('borne'); p.boite('blanc', 0, 0, -.018, .2, .2, .034, .016); p.cyl('bleu', 0, .07, -.0185, .004, .002, 'Z', 12); return p.objet()
def poste(l=1.6):
    p = Piece('poste'); p.boite('bois', 0, 0, .715, l, .75, .028, .004)
    for s in (-1, 1): p.boite('gris', s*(l/2-.06), 0, 0, .05, .6, .715, .004)
    for x in (-.36, .36):
        p.boite('noir', x, .18, .93-.13, .62, .025, .36, .006); p.boite('ecran', x, .166, .812, .595, .002, .335); p.boite('gris', x, .21, .745, .05, .03, .16, .004); p.boite('gris', x, .2, .743, .24, .17, .01, .003)
    p.boite('noir', 0, -.12, .744, .42, .13, .014, .004); p.boite('noir', .3, -.12, .744, .06, .1, .02, .008)
    p.boite('noir', l/2-.22, .12, .02, .18, .4, .4, .006); return p.objet()
def chaise():
    p = Piece('chaise'); p.boite('coupe', 0, 0, .43, .48, .46, .07, .025); p.boite('coupe', 0, -.23, .55, .44, .05, .5, .022); p.cyl('gris', 0, 0, .25, .025, .36); 
    for k in range(5): a = k*2*math.pi/5; p.boite('gris', math.cos(a)*.13, math.sin(a)*.13, .05, .27, .035, .025, .005, Matrix.Rotation(a, 4, 'Z')); p.cyl('noir2', math.cos(a)*.26, math.sin(a)*.26, .025, .025, .03, 'X', 12)
    return p.objet()
def voiture(m='voiture'):
    p = Piece('voiture'); p.boite(m, 0, 0, .28, 1.75, 4.2, .52, .16); p.boite('vitre', 0, .15, .74, 1.5, 2.2, .56, .22); p.boite(m, 0, .15, 1.22, 1.3, 1.5, .09, .04)
    for x in (-1, 1):
        for y in (-1.3, 1.3): p.cyl('noir2', x*.8, y, .32, .32, .2, 'X', 24, arr=.03)
    return p.objet()
def mat_camera(cam, loc, rz=0, h=2.6, ech=2):
    p = Piece('mat'); p.cyl('acier', 0, 0, h/2, .045, h, 'Z', 18); p.cyl('acier', 0, 0, .02, .13, .04, 'Z', 18); o = p.objet(loc); copie(cam, (math.sin(rz)*.18, -math.cos(rz)*.18, h-.12), rz, o, ech); return o
def nvr():
    p = Piece('nvr'); h = .0868; y = -.22; p.boite('gris', 0, 0, 0, .436, .44, h, .002); p.boite('noir', 0, y, .001, .436, .012, h-.002, .002); oreilles(p, h, .45)
    for c in range(4):
        x = -.158+c*.064; p.boite('noir2', x, y-.0065, .008, .06, .003, .071, .001); p.boite('gris', x, y-.0085, .012, .05, .003, .063, .0015); p.boite('trou', x, y-.0102, .05, .034, .001, .018); p.cyl('vert', x-.018, y-.0102, .02, .0016, .002, 'Y', 8)
    p.boite('gris', .13, y-.0065, .012, .13, .003, .063, .002); p.boite('ecran', .13, y-.0085, .034, .112, .002, .034); p.cyl('acier', .083, y-.0095, .022, .004, .003, 'Y', 14); p.boite('noir2', .15, y-.0085, .0195, .066, .002, .005); return p.objet()
def passerelle():
    p = Piece('passerelle'); h = .0432; y = -.12; p.boite('gris', 0, 0, 0, .436, .24, h, .002); p.boite('noir', 0, y-.001, .004, .43, .003, h-.008, .001); oreilles(p, h, .25)
    p.boite('blanc', -.17, y-.0025, .012, .07, .002, .02, .001)
    for i in range(3): p.cyl('vert' if i < 2 else 'gris', -.118+i*.012, y-.003, .0215, .0022, .002, 'Y', 10)
    for i in range(5): port(p, -.05+i*.022, y-.003, .0215, 1 if i < 3 else 0, .0142, .0098)
    p.boite('orange', .0955, y-.0022, .009, .0235, .001, .025, .001); port(p, .0955, y-.0036, .0215, 1, .0142, .0098)
    for i in range(6): p.boite('trou', .135+i*.0125, y-.003, .012, .007, .002, .02, .001)
    return p.objet()
def nas():
    p = Piece('nas'); l, h, y = .23, .2, -.11; p.boite('noir', 0, 0, .012, l, .22, h, .008); p.boite('noir2', 0, y-.001, .02, l-.012, .004, h-.016, .003)
    for c in range(4):
        x = -.078+c*.044; p.boite('gris', x, y-.0055, .058, .039, .005, .142, .002); p.boite('trou', x, y-.0082, .168, .026, .001, .02); p.cyl('vert', x-.011, y-.0084, .072, .0018, .002, 'Y', 8)
        for k in range(5): p.boite('trou', x, y-.0082, .088+k*.0145, .026, .001, .006)
    p.cyl('acier', .092, y-.0045, .04, .0075, .003, 'Y', 20); p.boite('ecran', -.06, y-.0045, .03, .07, .002, .018)
    for sx in (-1, 1):
        for sy in (-1, 1): p.cyl('noir2', sx*.09, sy*.085, .006, .012, .012, 'Z', 16)
    return p.objet()
def imprimante():
    p = Piece('imprimante'); y = -.21; p.boite('blanc', 0, 0, .0, .46, .42, .17, .012); p.boite('gris', 0, 0, .165, .46, .42, .03, .006); p.boite('blanc', 0, .02, .19, .46, .38, .15, .014); p.boite('noir', 0, .03, .335, .44, .34, .055, .012)
    p.boite('trou', -.04, y+.018, .2, .3, .03, .055, .004); p.boite('blanc', -.04, y-.02, .203, .24, .12, .004, .001); p.boite('gris', -.04, y-.002, .19, .32, .06, .008, .002)
    for z in (.045, .125): p.boite('gris', 0, y-.001, z, .12, .006, .012, .003); p.boite('trou', 0, y-.0005, z-.012 if z > .1 else .092, .44, .002, .002)
    p.boite('noir', .16, y+.012, .262, .11, .02, .06, .004); p.boite('ecran', .16, y+.001, .27, .09, .002, .042); return p.objet()
def telephone():
    p = Piece('telephone'); R = Matrix.Rotation(math.radians(28), 4, 'X'); p.boite('noir', 0, .01, .035, .2, .19, .024, .01, R); p.boite('noir2', 0, .06, .0, .15, .08, .07, .006)
    p.boite('gris', -.068, .008, .062, .046, .19, .012, .006, R); p.boite('noir', -.068, -.058, .043, .05, .045, .03, .012, R); p.boite('noir', -.068, .076, .114, .05, .045, .03, .012, R); p.boite('noir', -.068, .008, .085, .032, .15, .014, .007, R)
    p.boite('ecran', .032, .062, .086, .115, .058, .003, .002, R)
    for c in range(3):
        for r in range(4): p.boite('blanc', .0+c*.03, .012-r*.0205, .0585-r*.0109, .021, .0125, .004, .002, R)
    for r in range(4): p.boite('gris', .09, .012-r*.0205, .0585-r*.0109, .02, .0125, .004, .002, R)
    cable([(-.1, -.07, .045), (-.125, -.085, .012), (-.13, -.01, .006), (-.11, .07, .012), (-.09, .09, .07)], .003, 'noir2'); return p.objet()
def autre():
    p = Piece('autre'); l, h, y = .24, .055, -.08; p.boite('gris', 0, 0, .004, l, .16, h, .004); p.boite('noir', 0, y-.001, .01, l-.012, .003, h-.012, .002)
    for i in range(3): port(p, -.075+i*.024, y-.003, .031, 1 if i < 2 else 0, .0142, .0105)
    for i in range(4): p.cyl('vert' if i < 2 else 'gris', .025+i*.014, y-.003, .031, .0026, .002, 'Y', 10)
    p.cyl('acier', .094, y-.003, .031, .007, .003, 'Y', 18)
    for sx in (-1, 1):
        for sy in (-1, 1): p.cyl('noir2', sx*.1, sy*.06, .002, .01, .006, 'Z', 14)
    return p.objet()
