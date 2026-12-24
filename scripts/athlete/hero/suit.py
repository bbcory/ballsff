# Football: the jersey and pants, cut from the game's own padded body (its shape, its weights) and hung over pads with
# Blender's cloth simulation, so they pull and fold where real ones do. Writes work/suit.npz. blender -b --python suit.py
import bpy, sys, os, numpy as np, re, glob, bmesh, time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import base as B
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from mathutils import Vector
FR=int(os.environ.get('FRAMES','36')); S=2.0
src=open(B.HERE+'/../../../src/components/rebuild/athlete/athlete-data.ts').read()
v,t=map(int,re.search(r'"nfl":\{"v":(\d+),"t":(\d+)',src).groups()); raw=open(glob.glob(B.HERE+'/../../../public/rebuild-data/athlete/nfl-*.bin')[0],'rb').read(); o=0
def cut(n,ty,sh):
    global o; a=np.frombuffer(raw,ty,n,o).reshape(sh); o+=a.nbytes; return a
X=cut(v*3,'<i2',(-1,3))/30000; UV=cut(v*2,'<i2',(-1,2))/20000; T=cut(t*3,'<u2',(-1,3)).astype(int); cut(v*3,'i1',(-1,3)); bi=cut(v*4,'u1',(-1,4)); bw=cut(v*4,'u1',(-1,4))/255.; c=cut(v,'u1',(-1,)); z=cut(v,'u1',(-1,))
for q in range(10):
    m=z==q
    if m.any(): print('zone',q,m.sum(),X[m].min(0).round(3),X[m].max(0).round(3))
yz=lambda A:np.stack([A[:,0],-A[:,2],A[:,1]],1)*S; back=lambda C:np.stack([C[:,0],C[:,2],-C[:,1]],1)/S
sm=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1)); unit=lambda a:a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-12)
def normals(X,T):
    n=np.zeros_like(X); k=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]])
    for q in range(3): np.add.at(n,T[:,q],k)
    return unit(n)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.frame_end=FR
def add(n,A,f):
    me=bpy.data.meshes.new(n); me.from_pydata(yz(A).tolist(),[],[list(map(int,q)) for q in f]); me.update(); ob=bpy.data.objects.new(n,me); sc.collection.objects.link(ob); return ob
def weld(ids_t):
    """the triangles of some zones, as one closed skin"""
    ids=np.unique(ids_t); key={}; mp=np.zeros(len(X),int); Q=[];W=[]
    for i in ids:
        k=tuple(np.round(X[i],4))
        if k not in key: key[k]=len(Q); Q.append(X[i]); w=np.zeros(25); np.add.at(w,bi[i],bw[i]); W.append(w)
        mp[i]=key[k]
    TT=mp[ids_t]; ok=(TT[:,0]!=TT[:,1])&(TT[:,1]!=TT[:,2])&(TT[:,0]!=TT[:,2]); return np.array(Q),TT[ok],np.array(W)
mid=X[T].mean(1); zt=z[T]; isj=(zt==2).all(1); isp=(zt==3).all(1)   # (the raised piping lies over the cloth: painted instead)
out={}
for name,sel in(('fjersey',isj),('fpants',isp)):
    Q,TT,W=weld(T[sel]); N=normals(Q,TT); print(name,len(Q),len(TT),Q.min(0).round(3),Q.max(0).round(3))
    # the pads under it: the same shape a little smaller, with thigh and knee pads standing proud
    core=Q-N*(.0062 if name=='fjersey' else .0052)
    if name=='fpants':
        for sx in(1,-1):
            for cy,cx,cz,ry,rx,h in((.415,.074,.055,.060,.036,.0038),(.292,.079,.05,.030,.028,.0048)):
                e=((core[:,1]-cy)/ry)**2+((core[:,0]-sx*cx)/rx)**2; core+=N*(h*sm((1-e)*2.2)*(N[:,2]>.15))[:,None]
    co=add(name+'_core',core,TT); co.modifiers.new('c','COLLISION'); co.collision.thickness_outer=.002; col_=bpy.data.collections.new(name); col_.objects.link(co); co.collision.cloth_friction=12
    ob=add(name,Q+N*.0006,TT); me=ob.data; bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    m=ob.modifiers.new('s','SUBSURF'); m.levels=1; m.subdivision_type='SIMPLE'; bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=.007); bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=.003); bmesh.ops.triangulate(bm,faces=bm.faces); bm.to_mesh(me); bm.free(); bpy.ops.object.modifier_apply(modifier='s'); ob.select_set(False)
    n=len(me.vertices); C=np.zeros(n*3); me.vertices.foreach_get('co',C); A=back(C.reshape(-1,3)); bv=BVHTree.FromPolygons([Vector(p) for p in core],TT.tolist())
    for i,p in enumerate(A):
        l,nn,_,d=bv.find_nearest(Vector(p)); s=(Vector(p)-l).dot(nn)
        if s<.0046: A[i]=p+np.array(nn)*(.0046-max(s,-.004))
    me.vertices.foreach_set('co',yz(A).ravel()); me.update()
    # held at the collar, tucked at the waist, held at the sleeve ends and under the knee
    ev=np.array([k.vertices[:] for k in me.edges]); cnt=np.zeros(len(ev),int); ek={tuple(sorted(k)):i for i,k in enumerate(ev.tolist())}
    for p in me.polygons:
        q=p.vertices[:]
        for a in range(len(q)): cnt[ek[tuple(sorted((q[a],q[(a+1)%len(q)])))]]+=1
    rim=ev[cnt==1]; kd=KDTree(len(rim)*3); j=0
    for a,b in rim:
        for u in(0,.33,.66): kd.insert(Vector(A[a]*(1-u)+A[b]*u),j); j+=1
    kd.balance(); edge=np.array([kd.find(Vector(p))[2] for p in A]); hold=1-sm((edge-.002)/.010); pin=ob.vertex_groups.new(name='pin')
    for i in np.where(hold>.01)[0]: pin.add([int(i)],float(hold[i]),'REPLACE')
    cl=ob.modifiers.new('cloth','CLOTH'); cl.collision_settings.use_collision=os.environ.get('HIT','1')=='1'; q=cl.settings; q.quality=7; q.mass=.12; q.tension_stiffness=20; q.compression_stiffness=12; q.shear_stiffness=6; q.bending_stiffness=.08; q.air_damping=2; q.tension_damping=8; q.compression_damping=8; q.vertex_group_mass='pin'; q.shrink_min=-.045 if name=='fjersey' else -.022
    cl.collision_settings.distance_min=.002; cl.collision_settings.collection=col_; cl.collision_settings.collision_quality=3; cl.collision_settings.use_self_collision=False; cl.point_cache.frame_end=FR; out[name]=(ob,Q,W,A,bv,rim)
    L=np.linalg.norm(A[ev[:,0]]-A[ev[:,1]],axis=1)*S; print(name,'edge length',np.percentile(L,[0,1,10,50,100]).round(5),'shared by more than two',(cnt>2).sum())
t0=time.time()
for f in range(1,FR+1):
    sc.frame_set(f)
    if f in(2,4,8,16,36):
        dg=bpy.context.evaluated_depsgraph_get()
        for name in out: m=out[name][0].evaluated_get(dg).to_mesh(); C=np.zeros(len(m.vertices)*3); m.vertices.foreach_get('co',C); print('frame',f,name,'farthest moved',np.abs(back(C.reshape(-1,3))-out[name][3]).max().round(4))
print('sim %.0fs'%(time.time()-t0)); dg=bpy.context.evaluated_depsgraph_get(); res={}
for name,(ob,Q,W,R,bv,rim) in out.items():
    m=ob.evaluated_get(dg).to_mesh(); n=len(m.vertices); C=np.zeros(n*3); m.vertices.foreach_get('co',C); A=back(C.reshape(-1,3)); m.calc_loop_triangles(); tv=np.array([q.vertices[:] for q in m.loop_triangles]); kd=KDTree(len(Q)); [kd.insert(Vector(p),k) for k,p in enumerate(Q)]; kd.balance(); w=np.zeros((n,25)); bad=0
    for i,p in enumerate(R):
        near=kd.find_n(Vector(p),4); ws=np.array([1/(q[2]+1e-4) for q in near]); ws/=ws.sum(); w[i]=sum(W[q[1]]*k for q,k in zip(near,ws))
    for i,p in enumerate(A):
        l,nn,_,d=bv.find_nearest(Vector(p)); s=(Vector(p)-l).dot(nn)
        if s<.0016 and d<.03: A[i]=np.array(l+nn*.0016); bad+=1
    print(name,'corners',n,'tris',len(tv),'pushed out',bad,'moved',np.abs(A-R).max().round(4)); res.update({name+'_X':A,name+'_R':R,name+'_T':tv,name+'_W':w,name+'_rim':rim})
np.savez(B.SRC+'/work/suit.npz',**res)
for name in out:
    ob=out[name][0]; [p.__setattr__('use_smooth',True) for p in ob.data.polygons]; bpy.data.objects[name+'_core'].hide_render=True
    mt=bpy.data.materials.new(name); mt.diffuse_color=(.05,.12,.4,1) if name=='fjersey' else (.8,.8,.8,1); ob.data.materials.append(mt)
P=B.place(B.V,B._hw); bo=add('body',P,[B.F[k] for k in B.bodyF]); mb=bpy.data.materials.new('b'); mb.diffuse_color=(.35,.2,.12,1); bo.data.materials.append(mb); [p.__setattr__('use_smooth',True) for p in bo.data.polygons]
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam; cam.data.type='ORTHO'; cam.data.ortho_scale=2.1; sc.render.engine='BLENDER_WORKBENCH'; sc.display.shading.light='STUDIO'; sc.display.shading.color_type='MATERIAL'; sc.display.shading.show_cavity=True; sc.render.resolution_x=600; sc.render.resolution_y=640
for k,a in enumerate((0,.9,3.1416)):
    cam.location=(np.sin(a)*5,-np.cos(a)*5,1.0); cam.rotation_euler=(np.pi/2,0,a); sc.render.filepath=B.SRC+'/shots/suit%d.png'%k; bpy.ops.render.render(write_still=True)
