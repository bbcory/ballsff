# A quick picture of the clay: blender -b --python look.py -- out.png
import bpy,sys,os,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from man import *
T=time.time(); H=float(os.environ.get('H','.0034'))
sc=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def show(f,lo,hi,h,col):
    V,Q=skin(f,lo,hi,h); V=seat(f,V,2); m=bpy.data.meshes.new('m'); m.from_pydata([(a,-c,b) for a,b,c in V.tolist()],[],Q.tolist()); m.update(); o=bpy.data.objects.new('o',m); sc.collection.objects.link(o)
    for p in m.polygons: p.use_smooth=True
    mt=bpy.data.materials.new('x'); mt.diffuse_color=col; m.materials.append(mt); print(len(V),len(Q),'%.0fs'%(time.time()-T),flush=True); return o
show(body,(-.36,.0,-.14),(.36,1.08,.24),H,(.52,.30,.19,1))
if os.environ.get('KIT')=='fb':
    show(fjersey,(-.27,.54,-.15),(.27,.90,.15),H,(.08,.15,.5,1)); show(fpants,(-.19,.24,-.13),(.19,.61,.13),H,(.8,.8,.8,1)); show(shoe,(-.18,-.01,-.11),(.18,.17,.18),H,(.1,.1,.1,1)); show(sock,(-.17,.08,-.08),(.17,.28,.09),H,(.08,.15,.5,1)); show(helmet,(-.13,.85,-.13),(.13,1.09,.13),.0026,(.8,.55,.05,1)); show(cage,(-.12,.85,.02),(.12,1.02,.16),.0022,(.3,.3,.32,1)); show(strap,(-.10,.86,.02),(.10,.94,.11),.0024,(.9,.9,.9,1))
elif os.environ.get('KIT','1')=='1':
    show(jersey,(-.2,.54,-.12),(.2,.90,.12),H,(.55,.03,.10,1)); show(shorts,(-.22,.33,-.15),(.22,.60,.15),H,(.50,.03,.09,1)); show(band,(-.15,.54,-.12),(.15,.61,.12),H,(.9,.9,.88,1)); show(shoe,(-.18,-.01,-.09),(.18,.16,.17),H,(.92,.92,.92,1)); show(sock,(-.17,.08,-.08),(.17,.28,.08),H,(.85,.85,.85,1))
show(lambda p:eyeball(mir(p)),(-.07,.9,.02),(.07,.99,.1),.003,(.95,.95,.95,1))
show(lambda p:ell(mir(p),EYE+[-.001,-.001,.0128],(.0122,.0126,.0092)),(-.07,.9,.02),(.07,.99,.1),.0015,(.03,.02,.015,1))
sc.render.engine='BLENDER_WORKBENCH'; s=sc.display.shading; s.light='STUDIO'; s.color_type='MATERIAL'; s.show_cavity=True; s.show_shadows=False; sc.display.render_aa='8'
sc.world=bpy.data.worlds.new('w'); sc.world.color=(.13,.15,.2)
c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); sc.collection.objects.link(co); sc.camera=co; c.type='ORTHO'
from mathutils import Vector
out=sys.argv[sys.argv.index('--')+1]; W=460; sc.render.resolution_x=W; sc.render.resolution_y=620; ims=[]
for i,(at,az,el,sz) in enumerate([((0,.55,0),0,4,1.16),((0,.55,0),38,6,1.16),((0,.945,.01),0,0,.25),((0,.945,.01),40,4,.25),((0,.945,.01),90,0,.25),((.11,.06,.03),50,18,.27),((0,.62,0),160,10,.6)]):
    a,e=np.radians(az),np.radians(el); d=Vector((np.sin(a)*np.cos(e),-np.cos(a)*np.cos(e),np.sin(e))); t=Vector((at[0],-at[2],at[1])); co.location=t+d*3; co.rotation_euler=d.to_track_quat('Z','Y').to_euler(); c.ortho_scale=sz; sc.render.filepath=out+'.%d.png'%i; bpy.ops.render.render(write_still=True); im=bpy.data.images.load(out+'.%d.png'%i); a_=np.empty(W*620*4,np.float32); im.pixels.foreach_get(a_); ims.append(a_.reshape(620,W,4)); os.remove(out+'.%d.png'%i)
a_=np.concatenate(ims,1); im=bpy.data.images.new('all',a_.shape[1],620); im.pixels.foreach_set(a_.ravel()); im.filepath_raw=out; im.file_format='PNG'; im.save(); print('done %.0fs'%(time.time()-T))
