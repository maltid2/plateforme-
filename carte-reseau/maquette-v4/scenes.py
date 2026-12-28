"""Exporte les scènes de la maquette en GLB : site.glb, baie.glb (repères = empties « p:nom »)."""
import sys; D = sys.argv[1]; sys.path[:0] = [D, D + "/../modeles3d"]
import bpy, math, random
def neuf():
    bpy.ops.wm.read_factory_settings(use_empty=True); M.clear(); palette()
from materiel import *
def repere(n, loc, parent=None): o = bpy.data.objects.new('p:'+n, None); bpy.context.collection.objects.link(o); o.location = loc; o.parent = parent
def sortir(n):
    bpy.ops.export_scene.gltf(filepath=f'{D}/{n}.glb', export_format='GLB', export_apply=True, export_yup=True, export_draco_mesh_compression_enable=False, export_animations=False, export_texcoords=False)
random.seed(4)
# ---------- baie ----------
neuf(); P = .8; YF = -P/2+.075; b = baie(42, P, 115); u = lambda n: .1+(n-1)*U
def pose(o, n, prof): o.location = (0, YF+prof/2-.003, u(n)); o.parent = b; return o
act = {1:[1,2,3,5,6,8,9,10,11,14,15,17,20,21,23,26,28,31,33,34,38,41], 2:[2,4,5,7,9,12,13,16,18,19,22,25,27,30,36]}; B = 27
pose(parefeu(), B+13, .28); pose(passe_cables(), B+12, .012); pose(switch('s1', act[1], [17]), B+11, .3); pose(passe_cables(), B+10, .012); pose(brassage(), B+9, .1); pose(brassage(), B+8, .1); pose(passe_cables(), B+7, .012); pose(switch('s2', act[2]), B+6, .3)
ob = obturateur(); pose(ob, B+5, .004); srv = serveur(); pose(srv, B+2, .67); copie(srv, (0, YF+.335-.003, u(B-1)), 0, b); pose(onduleur(), B-4, .57)
for n in [B+4, B+1, B-2, *range(1, B-4), *range(B+14, 43)]: copie(ob, (0, YF-.001, u(n)), 0, b)
def cordons(n, liste, pc, br):
    for i in liste:
        q = pos_port(i); x, z = q.x, u(n)+q.z; y0 = YF-.006; k = (i*7) % 24; xb = -.196+k*.0165+(k//6)*.004; m = 'bleu'
        pl = Piece('rj45'); pl.boite('blanc' if m == 'bleu' else 'gris', x, y0-.008, z-.0048, .0112, .02, .0088); pl.boite(m, x, y0-.021, z-.005, .0108, .014, .009, .003); pl.objet(parent=b)
        zc = u(pc)+.012+random.random()*.018; dy = .036+random.random()*.018
        k1 = cable([(x, y0-.024, z), (x, y0-dy, z), (x, y0-dy, zc), (xb, y0-dy+.004, zc), (xb, y0-dy, u(br)+.02), (xb, y0-.004, u(br)+.02)], .0027, m, b, .017); k1.data.bevel_resolution = 1; k1.name = f"k:{'1' if n == B+11 else '2'}-{i}"
cordons(B+11, act[1], B+10, B+9); cordons(B+6, act[2], B+7, B+8)
for j, n in enumerate((B+11, B+6)):
    z = u(n)+.0315; y0 = YF-.006; x = .176; pl = Piece('sfp'); pl.boite('acier', x, y0-.012, z-.004, .0128, .03, .008); pl.boite('blanc', x, y0-.03, z-.0035, .011, .012, .007); pl.objet(parent=b)
    cable([(x, y0-.034, z), (x, y0-.06, z), (.262+j*.006, y0-.055, z+.02), (.262+j*.006, y0-.03, z+.05), (.262+j*.006, y0-.03, 2.2)], .0016, 'orange', b, .025)
for nom, n, h in (('pf', B+13, 1), ('s1', B+11, 1), ('s2', B+6, 1), ('srv1', B+2, 2), ('srv2', B-1, 2), ('ond', B-4, 2)): repere(nom, (.245, YF-.01, u(n)+h*U/2), b)
repere('port', (pos_port(17).x, YF-.03, u(B+11)+pos_port(17).z), b); sortir('baie')
# ---------- pièces isolées pour les vignettes ----------
for nom, f in (('v-switch', lambda: switch('s', [1,2,3,5,6,8,9,14,15,20,23,28,31], [17])), ('v-serveur', serveur), ('v-camera', camera_tube), ('v-dome', camera_dome), ('v-borne', borne), ('v-parefeu', parefeu), ('v-onduleur', onduleur), ('v-poste', poste), ('v-baie', lambda: baie(42, .8, 0))): neuf(); f(); sortir(nom)
# ---------- site ----------
neuf(); H = 1.5; E = .16
sol = Piece('terrain'); sol.boite('beton', 0, 0, -.3, 40, 26, .3, .12); sol.objet()
rt = Piece('route'); rt.boite('asphalte', 0, -9.6, 0, 39.6, 4.4, .02); [rt.boite('ligne', -18+i*3, -9.6, .02, 1.5, .12, .006) for i in range(13)]; rt.objet()
def murs(p, x, y, l, w, portes=(), m='mur'):
    """Murs coupés à 1,5 m, dessus bleu INEO ; portes = (côté, position, largeur)."""
    p.boite('dalle', x, y, 0, l, w, .06)
    for c in 'NSEO':
        L = l if c in 'NS' else w; tr = sorted((q-g/2, q+g/2) for k, q, g in portes if k == c); a = -L/2; segs = []
        for d, f in tr: segs.append((a, d)); a = f
        segs.append((a, L/2))
        for d, f in segs:
            if f-d < .02: continue
            mi, lg = (d+f)/2, f-d; h = H if c in 'NO' else .42      # murs avant abaissés : on voit l'intérieur
            if c in 'NS': X, Y, dx, dy = x+mi, y+(w/2 if c == 'N' else -w/2), lg+E, E
            else: X, Y, dx, dy = x+(l/2 if c == 'E' else -l/2), y+mi, E, lg+E
            p.boite(m, X, Y, 0, dx, dy, h); p.boite('coupe', X, Y, h, dx+.01, dy+.01, .05)
bat = {'central': (0, 3.6, 13, 9.6), 'bata': (-13.2, 5.2, 8.6, 6.4), 'garde': (13.6, 6.6, 6, 4.6), 'tech': (-13.6, -3.4, 7, 5), 'quai': (13.4, -2.6, 8, 5.6)}
pm = Piece('murs')
murs(pm, *bat['central'], [('S', 1.5, 1.8), ('O', -3, 1.1)]); murs(pm, *bat['bata'], [('S', 2, 1.2)]); murs(pm, *bat['garde'], [('S', -1, 1.1)]); murs(pm, *bat['tech'], [('S', 1.5, 1.1)]); murs(pm, *bat['quai'], [('S', -2, 2.2), ('S', 2, 2.2)])
# cloisons du central : local serveurs vitré, bureaux
pm.boite('mur', -2.2, 5.2, .06, .1, 6.2, 1.2); pm.boite('coupe', -2.2, 5.2, 1.26, .12, 6.2, .05); pm.boite('verre', 2.4, 6.4, .06, .06, 3.9, 1.3); pm.boite('verre', .1, 4.45, .06, 4.5, .06, 1.3); pm.objet()
r = baie(42, .8, 0); r.location = (0, 0, -50)
for o in (parefeu(), switch('sw', act[1])): o.location.z = -50
mini = Piece('contenu')
for n in range(1, 43):
    m = {36:'blanc', 33:'acier', 31:'acier', 29:'acier'}.get(n, 'noir2'); mini.boite(m, 0, -.33, .1+(n-1)*U+.002, .46, .02, U-.004)
for x in range(12):
    for n in (33, 31): mini.boite('bleu', -.17+x*.03, -.36, .1+(n-3)*U, .008, .03, U*3)
for x in range(4): mini.boite('vert', -.2+x*.012, -.345, .1+20.5*U, .008, .004, .008)
mini = mini.objet((0, 0, -50))
def une_baie(x, y, rz=0): q = copie(r, (x, y, .06), rz); copie(mini, (0, 0, 0), 0, q); return q
for x in (-.75, -.12, .51): une_baie(x, 7.2)
une_baie(-15.9, 7.6); une_baie(15.2, 8.1); une_baie(-15.6, -1.7); une_baie(16.2, -.6)
cl = Piece('clim'); cl.boite('blanc', 1.55, 7.6, .06, .8, .7, 1.75, .02); [cl.boite('gris', 1.55, 7.24, .3+i*.09, .62, .01, .03) for i in range(10)]; cl.objet()
bu, ch = poste(), chaise(); bu.location = (4.4, 6.9, .06); ch.location = (4.4, 6.0, .06); ch.rotation_euler.z = math.pi
for x, y, rz in ((-4.4, 7.1, 0), (-4.4, 3.6, 0), (4.4, 2.6, 0), (12.4, 7.6, 0), (-12, 6.9, 0)): copie(bu, (x, y, .06), rz); copie(ch, (x+math.sin(rz)*.9, y-.9, .06), rz+math.pi)
ca = Piece('cartons'); [ca.boite('bois', 11+random.random()*5.4, -1.9+random.random()*1.4, .06, .8, .8, .5+random.random()*.6, .01) for _ in range(9)]; ca.objet()
# parking et arbres
pk = Piece('parking'); pk.boite('asphalte', 0, -4.6, 0, 15, 4.8, .02); [pk.boite('ligne', -7+i*2.5, -4.6, .02, .1, 4.6, .006) for i in range(6)]; pk.objet()
v1, v2 = voiture(), voiture('voiture2'); v1.location = (-5.75, -4.6, 0); v2.location = (-.75, -4.7, 0); copie(v1, (4.25, -4.5, 0), math.pi); copie(v2, (9, -9.0, 0), math.pi/2)
ar = Piece('arbre'); ar.cyl('bois', 0, 0, .5, .09, 1); ar.sphere('ineo', 0, 0, 1.7, .95); ar.sphere('ineo', .4, .2, 1.25, .6); ar = ar.objet((-8.2, -11.9, 0))
for x, y, e in ((-18.6, -7, .9), (-17, -12.1, 1), (-1, -12.2, .8), (8, -12, 1), (18.2, -12, 1.1), (18.6, -6.6, .8), (8.2, 9.8, .9), (-18.7, 10.6, .9)): copie(ar, (x, y, 0), x, None, e)
# caméras (échelle agrandie pour rester lisibles)
cam = camera_tube(); cam.location = (0, 0, -50); K = {'Hall-nord': (-4.6, 8.32, 0), 'Couloir-A': (5.9, 8.32, 0), 'Entree': (-11.3, 8.32, 0), 'Escalier': (-14, 8.32, .4), 'Tech': (-12, -1.0, 0), 'Quai': (12, .12, 0)}
for n, (x, y, rz) in K.items(): copie(cam, (x, y-.12, 1.25), rz, None, 3); repere(n, (x, y-.4, 1.5))
for n, x, y, rz in (('Park-1', -7.9, -2.0, .75), ('Park-2', 7.9, -2.0, -.75), ('Park-3', 7.9, -7.2, -2.3), ('Portail', -9.4, -7.2, .3)): mat_camera(cam, (x, y, 0), rz, 2.7, 3.4); repere(n, (x, y, 3.0))
# câbles : le long des murs, puis en tranchée
def c(nom, m, *pts, r=.05): cable(pts, r, m, None, .35).name = 'l:'+nom
z = .1
c('bata', 'bleu', (-.75, 6.7, z), (-.75, 5, z), (-9.9, 5, z), (-9.9, 7, z), (-15.9, 7, z), r=.07); c('tech', 'bleu', (-.3, 6.7, z), (-.3, 4.7, z), (-8, 4.7, z), (-8, -1, z), (-9.9, -2.4, z), (-15.6, -2.4, z), r=.07)
c('s2', 'orange', (.1, 6.7, z), (.1, 5.6, z), (.55, 5.6, z), (.55, 6.7, z)); c('garde', 'bleu', (.5, 6.7, z), (.5, 4.9, z), (8, 4.9, z), (8, 7.3, z), (15.2, 7.3, z), r=.07); c('quai', 'bleu', (.7, 6.7, z), (.7, 5.1, z), (7.6, 5.1, z), (7.6, -1.4, z), (16.2, -1.4, z), r=.07)
c('park', 'bleu', (-8.7, -4.4, z), (-8.7, -.8, z), (-.05, -.8, z), (-.05, 6.7, z), r=.07)
for n, bx, by in (('Hall-nord', -.9, 6.8), ('Couloir-A', .3, 6.8)): x, y, _ = K[n]; c(n, 'bleu', (x, y-.1, 1.2), (x, y-.1, .14), (bx, y-.1, .14), (bx, by+.4, .14), r=.035)
for n, bx in (('Entree', -15.6), ('Escalier', -15.9), ('Tech', -15.4), ('Quai', 16.0)): x, y, _ = K[n]; c(n, 'bleu', (x, y-.1, 1.2), (x, y-.1, .14), (bx, y-.1, .14), r=.035)
c('Park-1', 'bleu', (-7.9, -2, z), (-7.9, -4.3, z), (-8.4, -4.3, z), r=.04); c('Portail', 'bleu', (-9.4, -7.2, z), (-9.4, -4.8, z), (-9, -4.8, z), r=.04)
c('Park-2', 'bleu', (7.9, -2, z), (7.9, -1.5, z), (-8.3, -1.5, z), (-8.3, -4.1, z), r=.04); c('Park-3', 'bleu', (7.9, -7.2, z), (8.3, -7.2, z), (8.3, -1.75, z), (-8.15, -1.75, z), (-8.15, -4.2, z), r=.04)
hb = Piece('herbe'); hb.boite('herbe', 0, -12.35, 0, 39.4, .95, .03); hb.boite('herbe', -13.6, -6.75, 0, 9.5, .95, .03); hb.boite('herbe', 13.6, -6.45, 0, 11, 1.3, .03); hb.boite('herbe', 0, 10.9, 0, 39.4, 2.6, .03); hb.objet()
co = Piece('coffret'); co.boite('gris', -8.7, -4.6, 0, .75, .5, .12); co.boite('blanc', -8.7, -4.6, .12, .8, .55, 1.35, .02); co.boite('gris', -8.45, -4.885, .7, .04, .03, .2); co.objet(); repere('r-park', (-8.7, -4.6, 1.55))
for n, (x, y, l, w) in bat.items(): repere('b-'+n, (x+{'central': -4, 'quai': -1.4, 'garde': .3, 'bata': .6, 'tech': .9}[n], y-w/2+{'central': 1.2, 'garde': .95}.get(n, 1.1), .08))
for n, x, y in (('r-central', -.12, 7.2), ('r-bata', -15.9, 7.6), ('r-garde', 15.2, 8.1), ('r-tech', -15.6, -1.7), ('r-quai', 16.2, -.6)): repere(n, (x, y, 2.25))
sortir('site')
