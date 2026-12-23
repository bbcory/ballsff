def raw(n,t0,t1,face='first'):
    q,h=take(n,t0,t1); q,h=turn(q,h,heading(q,h,face)); h=h-h[0]*[1,0,1]; put(n,q,floor(q,h),lp=False)
for n,a,b in PICK: raw(n,a,b)
