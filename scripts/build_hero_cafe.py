"""Rebuild hero-cafe.glb with Blender 4.3+.
Run: blender --background --factory-startup --python scripts/build_hero_cafe.py
The glTF local front is +Z, floor Y=0; dimensions 10.7 x 7.8m.
All photograph textures are existing CC0 Poly Haven assets (see game CREDITS.md).
AO is ray-traced into COLOR_0 and survives disabled real-time shadows.
"""
import bpy, math, random, os, json, statistics, struct, sys
from pathlib import Path
from mathutils import Vector
random.seed(61006)
BASE=Path(__file__).resolve().parents[1]
ASSETS=BASE/'games/snowlight/assets'
OUT=ASSETS/'models'; OUT.mkdir(exist_ok=True)
SCRATCH=BASE.parent/'scratch'; SCRATCH.mkdir(exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.bake_type='AO';scene.render.bake.target='VERTEX_COLORS'
scene.cycles.use_denoising=False
scene.world.color=(.28,.32,.36)
objects=[]
def P(x,y,z):return (x,-z,y)
def material(name,color,rough=.8,metal=0,photo=None,normal=None,normal_strength=.3,emission=None,alpha=1):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,alpha);m.use_nodes=True
    n=m.node_tree.nodes;l=m.node_tree.links;b=n.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*color,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if alpha<1:b.inputs['Alpha'].default_value=alpha;m.surface_render_method='DITHERED';m.use_transparency_overlap=False
    vc=n.new('ShaderNodeVertexColor');vc.layer_name='AO';vc.label='Baked contact and recess shadow'
    mul=n.new('ShaderNodeMixRGB');mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1;mul.inputs[1].default_value=(*color,1);l.new(vc.outputs['Color'],mul.inputs[2]);l.new(mul.outputs[0],b.inputs['Base Color'])
    if photo:
      t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(ASSETS/photo),check_existing=True)
      l.new(t.outputs['Color'],mul.inputs[1])
    if normal:
      t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(str(ASSETS/normal),check_existing=True);t.image.colorspace_settings.name='Non-Color'
      nn=n.new('ShaderNodeNormalMap');nn.inputs['Strength'].default_value=normal_strength;l.new(t.outputs['Color'],nn.inputs['Color']);l.new(nn.outputs['Normal'],b.inputs['Normal'])
    if emission:b.inputs['Emission Color'].default_value=(*emission,1);b.inputs['Emission Strength'].default_value=.85
    return m
wood=material('Aged chestnut timber',(.21,.16,.11),.83,photo='weathered_brown_planks_diff_1k.jpg',normal='weathered_brown_planks_nor_gl_1k.jpg',normal_strength=.45)
plaster=material('Warm white lime plaster',(.68,.66,.59),.95,normal='white_plaster_rough_02_nor_gl_1k.jpg',normal_strength=.28)
blackwood=material('Smoked cedar joinery',(.075,.069,.056),.83,normal='weathered_brown_planks_nor_gl_1k.jpg',normal_strength=.3)
snow=material('Fresh sculpted snow',(.8,.84,.86),.98,normal='snow_02_nor_gl_1k.jpg',normal_strength=.17)
metal=material('Aged black enamel',(.045,.057,.061),.48,.48)
copper=material('Weathered copper gutter',(.14,.115,.081),.58,.6)
linen=material('Unbleached curtains',(.61,.55,.43),.92)
room=material('Interior ochre plaster',(.31,.25,.17),.92)
leather=material('Coffee brown leather',(.12,.072,.042),.56)
cream=material('Glazed ivory porcelain',(.72,.66,.52),.25)
red=material('Faded coffee awning canvas',(.25,.069,.046),.95)
glass=material('Old clear glass',(.45,.56,.59),.14,.08,alpha=.11)
light=material('Warm frosted lamps',(.81,.58,.27),.44,emission=(1,.68,.29))
leaf=material('Winter houseplant',(.067,.10,.056),.88)
brass=material('Lettering aged brass',(.48,.37,.19),.41,.65)
book=material('Muted books and labels',(.31,.28,.20),.92)

def finish(o,m,name,bevel=0,subdivide=0):
    o.name=name;o.data.materials.append(m);objects.append(o)
    bpy.context.view_layer.objects.active=o
    if bevel:
      mod=o.modifiers.new('Soft manufactured edges','BEVEL');mod.width=bevel;mod.segments=3
      bpy.ops.object.modifier_apply(modifier=mod.name)
    if subdivide:
      bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.subdivide(number_cuts=subdivide,smoothness=0);bpy.ops.object.mode_set(mode='OBJECT')
    if not o.data.uv_layers:o.data.uv_layers.new(name='UVMap')
    uv=o.data.uv_layers.active.data
    # Consistent physical texture scale rather than one photo stretched across a building.
    for poly in o.data.polygons:
      normal=poly.normal;axis=max(range(3),key=lambda i:abs(normal[i]));axes=[i for i in range(3) if i!=axis]
      for li in poly.loop_indices:
        v=o.matrix_world@o.data.vertices[o.data.loops[li].vertex_index].co
        uv[li].uv=(v[axes[0]]*.55,v[axes[1]]*.55)
    return o

def box(name,m,x,y,z,w,h,d,bevel=.015,subdivide=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=P(x,y,z));o=bpy.context.object;o.dimensions=(w,d,h)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(o,m,name,min(bevel,w*.25,h*.25,d*.25),subdivide)
def cyl(name,m,x,y,z,r,h,vertices=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=h,location=P(x,y,z));o=bpy.context.object
    for p in o.data.polygons:p.use_smooth=abs(p.normal.z)<.8
    return finish(o,m,name,.008)
def sphere(name,m,x,y,z,rx,ry,rz):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=1,location=P(x,y,z));o=bpy.context.object;o.scale=(rx,rz,ry);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    for p in o.data.polygons:p.use_smooth=True
    return finish(o,m,name)
def beam(name,m,a,b,r):
    aa,bb=Vector(P(*a)),Vector(P(*b));delta=bb-aa
    bpy.ops.mesh.primitive_cylinder_add(vertices=10,radius=r,depth=delta.length,location=(aa+bb)*.5);o=bpy.context.object;o.rotation_euler=delta.to_track_quat('Z','Y').to_euler();return finish(o,m,name,.005)
def grid(name,m,width,depth,y,seed,pitch=0,thickness=.16,nx=44,nz=32):
    verts=[];faces=[]
    for j in range(nz+1):
      v=j/nz;z=(v-.5)*depth
      for i in range(nx+1):
        u=i/nx;x=(u-.5)*width
        wave=math.sin(x*1.7+seed)*math.cos(z*.8+seed)*.035+math.sin(z*2.3+x*.31+seed)*.018
        yy=y+pitch*(1-abs(u-.5)*2)+thickness+wave
        # Cornice has a rounded rolled edge and a varying lip, never separate snow pillows.
        yy-=.075*pow(abs(u-.5)*2,14)
        verts.append(P(x,yy,z))
    for j in range(nz):
      for i in range(nx):
        a=j*(nx+1)+i;faces.append((a,a+1,a+nx+2,a+nx+1))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update();o=bpy.data.objects.new(name,mesh);scene.collection.objects.link(o)
    for p in mesh.polygons:p.use_smooth=True
    sol=o.modifiers.new('Dense snow thickness','SOLIDIFY');sol.thickness=.14;sol.offset=-1;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=sol.name)
    return finish(o,m,name)
font=None
try:font=bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc')
except:pass
def text(name,body,m,x,y,z,size,align='CENTER'):
    cu=bpy.data.curves.new(name,'FONT');cu.body=body;cu.size=size;cu.extrude=.002;cu.bevel_depth=.0007;cu.bevel_resolution=1;cu.align_x=align;cu.align_y='CENTER'
    if font:cu.font=font
    o=bpy.data.objects.new(name,cu);scene.collection.objects.link(o);o.location=P(x,y,z);o.rotation_euler=(math.pi/2,0,0)
    bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH');o=bpy.context.object
    return finish(o,m,name)
# Structural body; the entire lower frontage is open into a room 3.1m deep.
W,D,H=10.7,7.8,6.35;F=3.9
box('Back plaster mass',plaster,0,3.18,-1.50,W,6.35,4.8,.035,3)
box('Left side wall',plaster,-5.18,3.18,1.74,.34,6.35,4.3,.025,2)
box('Right side wall',plaster,5.18,3.18,1.74,.34,6.35,4.3,.025,2)
box('Interior floor boards',wood,0,.14,1.72,10.35,.18,4.2,.012,2)
box('Interior ceiling',room,0,2.92,1.75,10.3,.18,4.2,.02,2)
box('Interior back wall',room,0,1.6,.03,10.35,2.7,.16,.02,3)
box('Upper front plaster band',plaster,0,3.35,3.71,10.7,.83,.35,.018,4)
box('Upper front top band',plaster,0,5.95,3.72,10.7,.78,.35,.018,3)
# Vertical facade posts carry the genuine window reveals and wood-lined recesses.
for x in [-5.16,-3.36,-1.56,.12,1.82,3.55,5.16]:
  box('Front timber post',blackwood,x,1.57,3.78,.135,2.83,.25,.012,2)
  box('Post plinth',metal,x,.26,3.82,.17,.22,.30,.012)
# Individual wooden boards on the bottom of fixed display glazing.
for x in [-4.55,-2.48,.97,2.7,4.38]:
  box('Window lower oak panel',wood,x,.62,3.80,1.45,.72,.14,.012,2)
  box('Window bottom sill',blackwood,x,.99,3.93,1.58,.1,.38,.015,1)
  box('Glazing',glass,x,1.93,3.805,1.43,1.77,.012,.002,3)
  for dx in [-.74,.74]:box('Glazed frame stile',blackwood,x+dx,1.93,3.85,.055,1.94,.14,.008,1)
  box('Glazed horizontal rail',blackwood,x,1.9,3.88,1.5,.045,.10,.006)
  box('Glazed top rail',blackwood,x,2.88,3.85,1.53,.075,.17,.008)
# Recessed entrance: real glass panel and narrow threshold rather than an opaque door board.
for x in [-1.34,-.05]:box('Entry door jamb',wood,x,1.47,3.6,.12,2.94,.27,.012,2)
box('Door head',wood,-.70,2.91,3.61,1.36,.13,.27,.012)
box('Door glass',glass,-.7,1.6,3.58,1.12,2.42,.013,.002,3)
for x in [-1.25,-.16]:box('Door stile',blackwood,x,1.56,3.61,.052,2.63,.1,.008)
box('Door bottom panel',wood,-.7,.39,3.62,1.14,.29,.12,.012)
box('Door transom',blackwood,-.7,2.75,3.62,1.14,.055,.1,.008)
beam('Brass door pull',brass,(-.28,1.15,3.72),(-.28,1.48,3.72),.016)
box('Entry stone step',metal,-.7,.16,4.03,1.7,.19,.7,.055,2)
# Four recessed upper windows, with deep sill, curtain folds, shutters and aged hardware.
for i,x in enumerate([-3.96,-1.34,1.34,3.96]):
  box('Upper window recess back',room,x,4.79,3.35,1.85,1.65,.08,.01,2)
  for dx in [-1.02,1.02]:box('Upper plaster jamb',plaster,x+dx,4.8,3.71,.31,1.7,.36,.018,2)
  for dx in [-.88,.88]:box('Upper timber jamb',wood,x+dx,4.8,3.69,.09,1.66,.36,.012,1)
  box('Upper timber sill',wood,x,3.94,3.75,1.93,.13,.56,.02,2)
  box('Upper timber head',wood,x,5.62,3.70,1.92,.11,.35,.015)
  box('Upper glass',glass,x,4.8,3.65,1.69,1.53,.01,.002,3)
  box('Upper vertical mullion',blackwood,x,4.8,3.72,.055,1.57,.09,.008)
  box('Upper horizontal rail',blackwood,x,4.70,3.72,1.76,.04,.08,.006)
  for side in [-1,1]:
    for j in range(7):
      xx=x+side*(.45+j*.045)
      # Narrow round folds create genuine parallax and ambient occlusion.
      cyl('Curtain fold',linen,xx,4.78,3.40+math.sin(j*2.4)*.022,.033,1.49,10)
  cap=grid('Snow on upper sill',snow,2.1,.45,4.01,i,0,.04,22,5);cap.location=P(x,0,3.80)
# Upper floor's exposed beams and close-set eave rafters.
box('Upper floor long beam',blackwood,0,3.72,3.9,10.82,.18,.3,.018,3)
for x in [-5.2,-2.64,0,2.64,5.2]:box('Upper exposed timber post',wood,x,4.82,3.9,.13,2.02,.17,.012,2)
box('Front eave fascia',wood,0,6.24,4.05,11.36,.24,.34,.018,3)
for i in range(19):box('Eave rafter end',wood,-5.2+i*.58,6.06,4.06,.075,.29,.72,.015)
# Roof is a bevelled wedge, covered with one high-resolution sculpted drift.
verts=[P(-5.88,6.30,-4.46),P(5.88,6.30,-4.46),P(5.88,6.30,4.46),P(-5.88,6.30,4.46),P(0,7.95,-4.46),P(0,7.95,4.46)]
faces=[(0,1,4),(3,5,2),(0,4,5,3),(1,2,5,4),(0,3,2,1)]
mesh=bpy.data.meshes.new('Roof');mesh.from_pydata(verts,[],faces);mesh.update();o=bpy.data.objects.new('Copper roof under snow',mesh);scene.collection.objects.link(o);finish(o,copper,'Copper roof under snow',.035)
grid('Continuous roof snow',snow,11.9,9.05,6.31,19,1.65,.22,56,44)
# A restrained red canvas awning with sewn ribs and a sagging, soft snowy top.
box('Canvas awning',red,0,3.09,4.28,10.55,.10,1.32,.028,3)
for x in [-4.6,-2.3,0,2.3,4.6]:beam('Awning support',metal,(x,2.7,3.97),(x,3.05,4.86),.02)
cap=grid('Awning snow sheet',snow,10.67,1.47,3.12,21,0,.11,62,10);cap.location=P(0,0,4.28)
box('Awning canvas valance',red,0,2.96,4.88,10.55,.19,.035,.007,2)
# Dense signboard lettering has visible raised faces and shallow edge shadows.
box('Coffee signboard',blackwood,-2.15,3.48,3.99,4.55,.55,.12,.026,3)
text('Cafe raised Japanese name','喫茶 こはく',brass,-2.15,3.49,4.062,.34)
text('Cafe small establishment','COFFEE  ·  SAKATA  ·  1978',cream,2.48,3.48,3.98,.13)
# Copper rain gutter and gently bent downpipe, with clips and drain shoe.
beam('Copper eave gutter',copper,(-5.65,6.2,4.39),(5.65,6.2,4.39),.045)
for x in [-5.10,5.10]:
  beam('Copper downpipe',copper,(x,.3,4.0),(x,6.15,4.0),.035)
  for yy in [.55,2.1,4.0,5.7]:box('Downpipe wall clip',metal,x,yy,3.99,.13,.035,.16,.008)
  beam('Downpipe drain shoe',copper,(x,.3,4.0),(x,.13,4.22),.039)
# Physical furniture behind the display glass: see through, not luminous rectangles.
def chair(x,z,rotation=0):
  seat=box('Leather cafe chair seat',leather,x,.52,z,.46,.09,.46,.045,1)
  back=box('Leather cafe chair back',leather,x,.88,z-.2,.45,.58,.07,.04,1)
  for dx in [-.17,.17]:
    for dz in [-.16,.16]:beam('Chair steel leg',metal,(x+dx,.10,z+dz),(x+dx,.51,z+dz),.014)
for x,z in [(-3.45,2.15),(2.2,2.2),(3.95,1.25)]:
  cyl('Round cafe table top',wood,x,.83,z,.53,.075,32)
  cyl('Table pedestal',metal,x,.45,z,.035,.72);cyl('Table foot',metal,x,.12,z,.24,.045,20)
  chair(x-.72,z);chair(x+.72,z)
  for dx in [-.19,.19]:
    cyl('Ivory coffee cup',cream,x+dx,.925,z,.057,.115,16)
    cyl('Coffee saucer',cream,x+dx,.872,z,.085,.015,20)
    cyl('Dark coffee',leather,x+dx,.985,z,.049,.004,16)
  box('Table folded paper menu',cream,x,.883,z+.24,.17,.012,.23,.003)
box('Long oak counter',wood,0,.94,.84,4.55,.12,.64,.025,3)
box('Counter front panel',wood,0,.53,.72,4.3,.73,.13,.015,3)
for yy in [.86,1.45,2.04]:
  box('Back bar shelf',wood,0,yy,.20,7.5,.07,.34,.012,3)
  for j in range(18):
    xx=-3.55+j*.41
    if j%3:
      h=.20+random.random()*.13;cyl('Glass bottle silhouette',leaf,xx,yy+h/2+.04,.19,.047,h,12);cyl('Bottle neck',leaf,xx,yy+h+.07,.19,.022,.09,10)
      box('Bottle cream label',cream,xx,yy+h/2+.07,.246,.061,.095,.008,.001)
    else:
      for k in range(3):box('Books on back shelf',book,xx-.1+k*.075,yy+.20,.17,.055,.31+random.random()*.07,.18,.004)
# Espresso machine, stacked saucers and a blackboard behind the counter.
box('Espresso machine body',metal,-.55,1.26,.8,.75,.48,.46,.045,2)
box('Espresso brushed front',copper,-.55,1.27,1.04,.64,.30,.025,.016)
for xx in [-.78,-.33]:beam('Coffee machine portafilter',metal,(xx,1.22,1.05),(xx,1.18,1.22),.018)
for k in range(5):cyl('Stacked saucers',cream,.7,1.04+k*.025,.88,.1,.018,20)
box('Back wall menu board',blackwood,-3.1,2.22,.135,1.1,.85,.05,.02,2)
text('Menu coffee words','COFFEE\nBLEND  450\nTOAST  350',cream,-3.1,2.22,.167,.13)
# Pendant lamps are modeled, with little emissive diffusers and real interior light sources.
for xx in [-3.3,-.25,2.8]:
  beam('Pendant cord',metal,(xx,2.81,2.0),(xx,2.47,2.0),.008)
  cyl('Pendant dark shade',metal,xx,2.41,2.0,.20,.12,24)
  cyl('Pendant warm diffuser',light,xx,2.345,2.0,.17,.018,24)
  data=bpy.data.lights.new('Cafe pendant warm','POINT');data.energy=23;data.color=(1,.69,.38);data.shadow_soft_size=.28;lamp=bpy.data.objects.new('Cafe pendant warm',data);scene.collection.objects.link(lamp);lamp.location=P(xx,2.30,2.0)
# Human-scale entrance detail: old lantern, hanging OPEN card, broom and snow-lined menu.
beam('Lantern bracket',metal,(-3.73,2.83,3.96),(-3.73,2.83,4.45),.017)
cyl('Paper coffee lantern',red,-3.73,2.42,4.41,.20,.63,32)
for yy in [2.14,2.22,2.30,2.38,2.46,2.54,2.62,2.70]:cyl('Lantern paper rib',red,-3.73,yy,4.41,.204,.008,32)
cyl('Lantern black cap',metal,-3.73,2.76,4.41,.145,.055,20)
text('Lantern word','珈琲',cream,-3.73,2.44,4.612,.15)
box('Open hanging card',linen,-.7,1.87,3.63,.32,.22,.012,.008)
text('Open card letters','OPEN',blackwood,-.7,1.87,3.64,.061)
# Outside sign remains under the eaves, not in the player's sidewalk.
box('Chalk menu frame',wood,3.85,.66,4.28,.58,1.18,.07,.025,2)
box('Chalk menu face',blackwood,3.85,.69,4.323,.49,.96,.014,.005)
text('Outside chalk menu','本日の珈琲\n\n深煎りブレンド\n\nあたたかい\nトースト',cream,3.85,.72,4.335,.082)
for dx in [-.23,.23]:beam('Menu board stand',wood,(3.85+dx,.09,4.13),(3.85+dx,.9,4.30),.025)
box('Outdoor planter',copper,4.75,.31,4.1,.38,.49,.41,.035,2)
for k in range(10):
  a=k*2.4;xx=4.75+math.cos(a)*.12;zz=4.1+math.sin(a)*.13
  beam('Bare planter twig',wood,(4.75,.5,4.1),(xx,.85+random.random()*.3,zz),.007)
  sphere('Winter leaves',leaf,xx,.8+random.random()*.3,zz,.07,.13,.04)
def optimise_hero(hero):
    """Retain useful silhouette/bevel detail without exporting bake subdivisions."""
    bpy.context.view_layer.objects.active=hero
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.separate(type='MATERIAL');bpy.ops.object.mode_set(mode='OBJECT')
    parts=[o for o in bpy.context.selected_objects if o.type=='MESH']
    ratios={'Warm white lime plaster':.18,'Aged chestnut timber':.18,'Interior ochre plaster':.15,'Smoked cedar joinery':.20,'Aged black enamel':.22,'Old clear glass':.025,'Lettering aged brass':.2,'Unbleached curtains':.12,'Faded coffee awning canvas':.1,'Weathered copper gutter':.3,'Coffee brown leather':.2,'Glazed ivory porcelain':.07,'Muted books and labels':.12,'Winter houseplant':.15,'Warm frosted lamps':.25,'Fresh sculpted snow':.65}
    for part in parts:
      bpy.context.view_layer.objects.active=part;name=part.data.materials[0].name
      mod=part.modifiers.new('Screen-scale density','DECIMATE');mod.ratio=ratios.get(name,.18);mod.use_collapse_triangulate=True
      bpy.ops.object.modifier_apply(modifier=mod.name)
      attr=part.data.color_attributes.get('AO')
      if attr:
        for c in attr.data:
          old=max(0,min(1,(c.color[0]-.30)/.70))
          value=1 if name=='Old clear glass' else .58+.42*math.sqrt(old)
          c.color=(value,value,value,1)
    bpy.ops.object.select_all(action='DESELECT')
    for part in parts:part.select_set(True)
    bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();hero=bpy.context.object
    hero.name='Kohaku Cafe — baked winter architecture';hero.data.validate(clean_customdata=False);hero.data.update()
    return hero

def compact_vertex_colours(path):
    """glTF core supports normalized RGBA8. No decoder extension is required."""
    data=path.read_bytes();jlen=struct.unpack_from('<I',data,12)[0];gltf=json.loads(data[20:20+jlen]);raw=data[28+jlen:]
    colour_accessors={p['attributes']['COLOR_0'] for m in gltf['meshes'] for p in m['primitives'] if 'COLOR_0' in p['attributes']}
    colour_views={gltf['accessors'][a]['bufferView']:a for a in colour_accessors};binary=bytearray()
    # The exporter does not lower the arbitrary MixRGB AO node into base colour.
    # COLOR_0 already carries AO; restore the authored linear colour separately.
    for material in gltf.get('materials',[]):
      source=bpy.data.materials.get(material.get('name',''))
      if source:
        pbr=material.setdefault('pbrMetallicRoughness',{})
        rgba=list(source.diffuse_color)
        pbr['baseColorFactor']=([1,1,1] if 'baseColorTexture' in pbr else rgba[:3])+[rgba[3]]
    for vi,view in enumerate(gltf['bufferViews']):
      block=raw[view.get('byteOffset',0):view.get('byteOffset',0)+view['byteLength']]
      if vi in colour_views:
        a=gltf['accessors'][colour_views[vi]]
        assert a['componentType'] in (5126,5123) and a['type']=='VEC4' and not view.get('byteStride') and not a.get('byteOffset')
        divisor=65535 if a['componentType']==5123 else 1
        fmt='<H' if a['componentType']==5123 else '<f'
        block=bytes(round(max(0,min(1,value/divisor))*255) for value, in struct.iter_unpack(fmt,block))
        a['componentType']=5121;a['normalized']=True
      while len(binary)%4:binary.append(0)
      view['byteOffset']=len(binary);view['byteLength']=len(block);binary.extend(block)
    gltf['buffers'][0]['byteLength']=len(binary)
    encoded=json.dumps(gltf,separators=(',',':'),ensure_ascii=False).encode();encoded+=b' '*((-len(encoded))%4);binary+=b'\0'*((-len(binary))%4)
    path.write_bytes(struct.pack('<III',0x46546c67,2,12+8+len(encoded)+8+len(binary))+struct.pack('<II',len(encoded),0x4e4f534a)+encoded+struct.pack('<II',len(binary),0x004e4942)+binary)

# Prepare one mesh with 16 material primitives. Join only exportable modeled surfaces.
bpy.ops.object.select_all(action='DESELECT')
for o in objects:o.select_set(True)
bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join();hero=bpy.context.object;hero.name='Kohaku Cafe — sculpted winter architecture'
# Apply all bevels before baking; AO is ray-traced against the full furnished architecture.
attr=hero.data.color_attributes.new(name='AO',type='FLOAT_COLOR',domain='CORNER');hero.data.color_attributes.active_color=attr;hero.data.color_attributes.render_color_index=0
for c in attr.data:c.color=(1,1,1,1)
scene.cycles.samples=24
print('Baking vertex AO:',len(hero.data.vertices),'vertices',len(hero.data.polygons),'faces',flush=True)
bpy.ops.object.bake(type='AO')
values=[]
for c in attr.data:
  ao=max(0,min(1,(c.color[0]+c.color[1]+c.color[2])/3));ao=.30+.70*pow(ao,.78);c.color=(ao,ao,ao,1);values.append(ao)
hero=optimise_hero(hero);values=[c.color[0] for c in hero.data.color_attributes['AO'].data]
print('AO range:',min(values),max(values),'mean',statistics.mean(values),flush=True)
# Axis conversion by glTF exporter yields local front +Z and floor Y=0.
bpy.ops.export_scene.gltf(filepath=str(OUT/'hero-cafe.glb'),export_format='GLB',use_selection=True,export_apply=True,export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_normals=True,export_texcoords=True,export_materials='EXPORT',export_cameras=False,export_lights=False)
compact_vertex_colours(OUT/'hero-cafe.glb')
# Small reproducibility manifest; .blend source is optional because this script rebuilds it.
hero.data.calc_loop_triangles()
meta={'asset':'hero-cafe.glb','front':'+Z','floor':0,'placement':[-12.1,0,35],'rotationY':math.pi/2,'triangles':len(hero.data.loop_triangles),'vertices':len(hero.data.vertices),'AO':{'min':min(values),'max':max(values),'mean':statistics.mean(values)},'textures':'Existing CC0 Poly Haven maps; see ../../CREDITS.md','bytes':(OUT/'hero-cafe.glb').stat().st_size,'vertexColorEncoding':'RGBA8 normalized linear AO, glTF core'}
(OUT/'hero-cafe.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
print('GLB saved',OUT/'hero-cafe.glb',flush=True)
# Thumbnail lighting is preview-only and not exported.
bpy.ops.mesh.primitive_plane_add(size=60,location=(0,0,-.02));ground=bpy.context.object;ground.data.materials.append(snow)
ground_ao=ground.data.color_attributes.new(name='AO',type='FLOAT_COLOR',domain='CORNER')
for c in ground_ao.data:c.color=(1,1,1,1)
world=scene.world;world.use_nodes=True;wn=world.node_tree.nodes;wl=world.node_tree.links;env=wn.new('ShaderNodeTexEnvironment');env.image=bpy.data.images.load(str(ASSETS/'snow_field_2_puresky_1k.hdr'));wl.new(env.outputs['Color'],wn.get('Background').inputs['Color']);wn.get('Background').inputs['Strength'].default_value=.5
for name,location,power,size,color in [('Winter sky',(3,-9,10),1100,9,(.76,.84,1)),('Warm window fill',(-2,-3,3),120,3,(1,.70,.39))]:
  data=bpy.data.lights.new(name,'AREA');data.energy=power;data.shape='DISK';data.size=size;data.color=color;o=bpy.data.objects.new(name,data);scene.collection.objects.link(o);o.location=location;o.rotation_euler=(Vector((0,-2,2))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=P(6.8,1.72,9.6));camera=bpy.context.object;target=Vector(P(-.4,2.7,3.9));camera.rotation_euler=(target-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.lens=26;scene.camera=camera
scene.render.resolution_x=1280;scene.render.resolution_y=900;scene.render.resolution_percentage=100;scene.cycles.samples=48;scene.view_settings.view_transform='AgX';scene.render.image_settings.file_format='PNG';scene.render.filepath=str(SCRATCH/'hero-cafe-preview.png')
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'hero-cafe.blend'))
if '--skip-preview' not in sys.argv:
  bpy.ops.render.render(write_still=True)
  print('Thumbnail saved',scene.render.filepath,flush=True)
