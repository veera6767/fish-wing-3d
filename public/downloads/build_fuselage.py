import numpy as np, cadquery as cq
A0,B0,ZC=20.0,18.0,18.0   # half width, half height, centre height (mm)
XN,XT,XE=-60.0,170.0,220.0  # nose, tail start, tail end
def prof(x):
    if x<0:
        t=(x-XN)/60; f=np.sqrt(max(1-(1-t)**2,0))
    elif x<=XT: f=1.0
    else:
        s=(x-XT)/(XE-XT); f=1-0.65*s*s
    return f
def sect(x,N=48):
    f=prof(x); n=2+1.5*f; a=A0*f; b=B0*f
    th=np.linspace(0,2*np.pi,N,endpoint=False); c,s=np.cos(th),np.sin(th)
    y=a*np.sign(c)*np.abs(c)**(2/n); z=ZC+b*np.sign(s)*np.abs(s)**(2/n)
    return list(zip(y,z))
xs=[XN+60*t for t in (.03,.08,.16,.28,.42,.58,.75,.9,1.0)]+[85,170]+[XT+50*s for s in (.25,.5,.75,1.0)]
wp=cq.Workplane("YZ").workplane(offset=xs[0]).spline(sect(xs[0]),periodic=True).wire()
for a,b in zip(xs,xs[1:]): wp=wp.workplane(offset=b-a).spline(sect(b),periodic=True).wire().wire()
body=wp.loft(ruled=False)
box=lambda x0,x1,y0,y1,z0,z1: cq.Workplane("XY").box(x1-x0,y1-y0,z1-z0,centered=False).translate((x0,y0,z0))
cyl=lambda x,y,z0,z1,d: cq.Workplane("XY").circle(d/2).extrude(z1-z0).translate((x,y,z0))
cylx=lambda y,z,x0,x1,d: cq.Workplane("YZ").circle(d/2).extrude(x1-x0).translate((x0,y,z))
ZS=15.0; P2=20.0; PIV=7.2; XR=P2+150
# bosses and pad (added)
for s in(-1,1):
    body=body.union(cyl(P2,s*PIV,34,37.5,10)).union(cyl(XR,s*PIV,34,41,6))
body=body.union(box(65,95,-15,15,-4,8))
# cuts
for s in(-1,1):
    y0,y1=s*PIV-6.3,s*PIV+6.3
    body=body.cut(box(-11,22,y0,y1,ZS,27)).cut(box(-6.3,17.3,y0,y1,10.5,ZS+.01)).cut(box(-6.3,17.3,y0,y1,27,33.8))
    body=body.cut(cyl(0,s*PIV,30,50,9))                 # servo shaft / horn clearance
    body=body.cut(cyl(P2,s*PIV,30,38,4.2))              # M3 insert for wing pivot bolt
    body=body.cut(cyl(XR,s*PIV,36,42,2.1))              # wing end rib socket
body=body.cut(cylx(0,16,17,196,6))                      # wire channel
body=body.cut(cylx(0,18,XE-45,XE+1,8))                  # hollow tail sting socket
for dx in(-10,10):
    for dy in(-10,10): body=body.cut(cyl(80+dx,dy,-5,4,4.2))   # M3 inserts for belly strut pad
upper=body.intersect(box(-70,230,-30,30,ZS,60)); lower=body.intersect(box(-70,230,-30,30,-10,ZS))
for x in(-20,50,110,160):
    for y in(-12,12):
        lower=lower.cut(cyl(x,y,-10,ZS,2.6)); upper=upper.cut(cyl(x,y,ZS,ZS+9,1.8))
for n,o in(('fuselage_upper',upper),('fuselage_lower',lower)):
    cq.exporters.export(o,f'/mnt/user-data/outputs/windtunnel/{n}.stl',tolerance=.15,angularTolerance=.2)
    cq.exporters.export(o,f'/mnt/user-data/outputs/windtunnel/{n}.step')
    print(n,round(o.val().Volume()/1000,1),'cm3',o.val().isValid())
