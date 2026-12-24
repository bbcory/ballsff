# The uniform: the game's own fitted jersey and shorts (their cut, their picture layout, their weights), hung on the new body
# with Blender's cloth simulation so the folds are real ones. Writes work/cloth.npz. Run: blender -b --python cloth.py
import bpy, sys, os, numpy as np, re, glob, bmesh
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import base as B
from mathutils.bvhtree import BVHTree
from mathutils import Vector
FR=int(os.environ.get('FRAMES','45')); S=2.0   # simulated two metres tall
src=open(B.HERE+'/../../../src/components/rebuild/athlete/athlete-data.ts').read()
v,t=map(int,re.search(r'"nba":\{"v":(\d+),"t":(\d+)',src).groups()); raw=open(glob.glob(B.HERE+'/../../../public/rebuild-data/athlete/nba-*.bin')[0],'rb').read(); o=0
def cut(n,ty,sh):
    global o; a=np.frombuffer(raw,ty,n,o).reshape(sh); o+=a.nbytes; return a
X=cut(v*3,'<i2',(-1,3))/30000; UV=cut(v*2,'<i2',(-1,2))/20000; T=cut(t*3,'<u2',(-1,3)).astype(int); cut(v*3,'i1',(-1,3)); bi=cut(v*4,'u1',(-1,4)); bw=cut(v*4,'u1',(-1,4))/255.; c=cut(v,'u1',(-1,)); z=cut(v,'u1',(-1,))
P=B.place(B.V,B._hw)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.frame_end=FR
yz=lambda A:np.stack([A[:,0],-A[:,2],A[:,1]],1)*S   # Blender is z up
def add(n,A,f):
    me=bpy.data.meshes.new(n); me.from_pydata(yz(A).tolist(),[],[list(map(int,q)) for q in f]); me.update(); ob=bpy.data.objects.new(n,me); sc.collection.objects.link(ob); return ob
bodyF=[B.F[k] for k in B.bodyF]; bo=add('body',P,bodyF); bo.modifiers.new('c','COLLISION'); bo.collision.thickness_outer=.004; bo.collision.cloth_friction=8
tr=[t_ for f in bodyF for t_ in ([f[0],f[1],f[2]],[f[0],f[2],f[3]])]; bvh=BVHTree.FromPolygons([Vector(p) for p in P],tr); TR=np.array(tr)
out={}
for zone,name in((2,'jersey'),(3,'shorts')):
    TT=T[(z[T]==zone).all(1)]
    # the raised piping lies over the cloth in the old mesh: leave it out, it is painted and stitched instead
    if zone==2: TT=np.array([q for q in TT if not (np.abs(UV[q]-[.0225,.5]).max()<.002)])
    ids=np.unique(TT); mp=-np.ones(len(X),int); mp[ids]=np.arange(len(ids)); ob=add(name,X[ids],mp[TT]); me=ob.data
    ul=me.uv_layers.new(name='uv'); li=np.array([l.vertex_index for l in me.loops]); ul.data.foreach_set('uv',UV[ids][li].astype(np.float32).ravel())
    W=np.zeros((len(ids),25)); np.put_along_axis(W,bi[ids].astype(int),bw[ids],1)
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.0006); bm.to_mesh(me); bm.free()
    bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    m=ob.modifiers.new('s','SUBSURF'); m.levels=2 if zone==3 else 1; m.subdivision_type='SIMPLE'; bpy.ops.object.modifier_apply(modifier='s')
    n=len(me.vertices); co=np.zeros(n*3); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); Y=co[:,2]/S
    # pushed clear of the skin to start with
    A=np.stack([co[:,0],co[:,2],-co[:,1]],1)/S
    for i,p in enumerate(A):
        l,nn,_,d=bvh.find_nearest(Vector(p)); s=(Vector(p)-l).dot(nn)
        if s<.0045 and d<.03: A[i]=np.array(l+nn*.0045)
    me.vertices.foreach_set('co',yz(A).ravel()); me.update()
    pin=ob.vertex_groups.new(name='pin'); hold=np.clip((Y-.803)/.02,0,1) if zone==2 else np.clip((Y-.572)/.010,0,1)
    if zone==2: hold=np.maximum(hold,np.clip((.572-Y)/.008,0,1))       # tucked into the shorts
    for i in np.where(hold>0)[0]: pin.add([int(i)],float(hold[i]),'REPLACE')
    cl=ob.modifiers.new('cloth','CLOTH'); q=cl.settings; q.quality=8; q.mass=.18; q.tension_stiffness=22; q.compression_stiffness=14; q.shear_stiffness=6; q.bending_stiffness=.12; q.air_damping=1.5; q.vertex_group_mass='pin'; q.shrink_min=-.055 if zone==2 else -.035
    cl.collision_settings.distance_min=.004; cl.collision_settings.collision_quality=3; cl.collision_settings.use_self_collision=False; cl.point_cache.frame_end=FR
    out[name]=(ob,ids,W)
import time; t0=time.time()
for f in range(1,FR+1): sc.frame_set(f)
print('sim %.0fs'%(time.time()-t0)); dg=bpy.context.evaluated_depsgraph_get(); res={}
from mathutils.kdtree import KDTree
for name,(ob,ids,W) in out.items():
    ev=ob.evaluated_get(dg); m=ev.to_mesh(); n=len(m.vertices); co=np.zeros(n*3); m.vertices.foreach_get('co',co); co=co.reshape(-1,3); A=np.stack([co[:,0],co[:,2],-co[:,1]],1)/S
    m.calc_loop_triangles(); tv=np.array([q.vertices[:] for q in m.loop_triangles]); tl=np.array([q.loops[:] for q in m.loop_triangles]); uv=np.zeros(len(m.loops)*2); m.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
    rest=np.array([x.co[:] for x in ob.data.vertices]); R=np.stack([rest[:,0],rest[:,2],-rest[:,1]],1)/S
    kd=KDTree(len(ids)); [kd.insert(X[i],k) for k,i in enumerate(ids)]; kd.balance(); w=np.zeros((n,25))
    for i,p in enumerate(R):
        near=kd.find_n(p,4); ws=np.array([1/(q[2]+1e-5) for q in near]); ws/=ws.sum(); w[i]=sum(W[q[1]]*k for q,k in zip(near,ws))
    bad=0
    for i,p in enumerate(A):
        l,nn,_,d=bvh.find_nearest(Vector(p)); s=(Vector(p)-l).dot(nn)
        if s<.0022 and d<.03: A[i]=np.array(l+nn*.0022); bad+=1
    print(name,'corners',n,'tris',len(tv),'pushed out',bad,'moved',np.abs(A-R).max().round(4),'y',A[:,1].min().round(3),A[:,1].max().round(3)); res.update({name+'_X':A,name+'_R':R,name+'_T':tv,name+'_L':uv[tl],name+'_W':w})
os.makedirs(B.SRC+'/work',exist_ok=True); np.savez(B.SRC+'/work/cloth.npz',**res)
# a quick look
for name in out:
    ob=out[name][0]; [p.__setattr__('use_smooth',True) for p in ob.data.polygons]; mt=bpy.data.materials.new(name); mt.diffuse_color=(.45,.03,.09,1); ob.data.materials.append(mt)
mb=bpy.data.materials.new('b'); mb.diffuse_color=(.35,.2,.12,1); bo.data.materials.append(mb); [p.__setattr__('use_smooth',True) for p in bo.data.polygons]
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=1.35; sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.light='STUDIO'; sc.display.shading.color_type='MATERIAL'; sc.display.shading.show_cavity=True; sc.render.resolution_x=560; sc.render.resolution_y=640
for k,a in enumerate((0,.9,3.1416)):
    cam.location=(np.sin(a)*5,-np.cos(a)*5,1.2); cam.rotation_euler=(np.pi/2,0,a); sc.render.filepath=B.SRC+'/shots/cloth%d.png'%k; bpy.ops.render.render(write_still=True)
