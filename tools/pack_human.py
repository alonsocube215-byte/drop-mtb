# אורז את טקסטורות הדמויות (MakeHuman, CC0) לשכבות 1024: <n>_c.webp = אפור, למעלה בהירות יחסית ולמטה מסכה/שקיפות; <n>_n.webp = נורמל (RG)
# הרצה: python tools/pack_human.py <mha/x> <outDir>   (כותב גם layout.json לבונה הרשתות)
import sys,os,json,numpy as np
from PIL import Image
from scipy import ndimage as nd
from concurrent.futures import ProcessPoolExecutor
Image.MAX_IMAGE_PIXELS=None
X,O=sys.argv[1],sys.argv[2];M=X+'/makehuman_system_assets';N=1024
os.makedirs(O,exist_ok=True)
def im(f,s=None,mode='RGB'):
    t=Image.open(f)
    if mode=='RGB' and t.mode in('RGBA','LA','P'):
        t=t.convert('RGBA');b=Image.new('RGBA',t.size,(128,128,128,255));b.alpha_composite(t);t=b
    t=t.convert(mode)
    if s and t.size!=(s,s):t=t.resize((s,s),Image.LANCZOS)
    return np.asarray(t,np.float32)/255
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
Y=lambda c:c@np.array([.2126,.7152,.0722],np.float32)
def fill(a,m):# ממלא מחוץ לאיים לפי הפיקסל הקרוב
    if m.all():return a
    i=nd.distance_transform_edt(~m,return_distances=False,return_indices=True);return a[i[0],i[1]]
def slope(n):# נורמל tangent → שיפועים
    n=n*2-1;z=np.maximum(n[...,2],.25);return np.dstack([n[...,0]/z,n[...,1]/z])
def enc(s):
    l=np.sqrt(1+(s**2).sum(2));return np.dstack([s[...,0]/l*.5+.5,s[...,1]/l*.5+.5])
def obj(f):
    v=[];vt=[];F=[]
    for l in open(f,encoding='utf8',errors='ignore'):
        s=l.split()
        if not s:continue
        if s[0]=='v':v.append([float(x) for x in s[1:4]])
        elif s[0]=='vt':vt.append([float(x) for x in s[1:3]])
        elif s[0]=='f':
            q=[tuple(int(z) for z in x.split('/')[:2]) for x in s[1:]]
            for i in range(1,len(q)-1):F.append((q[0],q[i],q[i+1]))
    F=np.array(F)-1;return np.array(v,np.float32),np.array(vt,np.float32),F[...,0],F[...,1]
def raster(o,S=N,keep=None):# לכל טקסל: מיקום, נורמל, T, B
    v,vt,F,T=o;P=v[F];U=vt[T]*[S,-S]+[0,S]
    fn=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);vn=np.zeros_like(v)
    for k in range(3):np.add.at(vn,F[:,k],fn)
    vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-9
    e1=P[:,1]-P[:,0];e2=P[:,2]-P[:,0];d=vt[T];a=d[:,1]-d[:,0];b=d[:,2]-d[:,0];r=a[:,0]*b[:,1]-a[:,1]*b[:,0];r=np.where(abs(r)<1e-12,1e-12,r)[:,None]
    tn=(e1*b[:,1:2]-e2*a[:,1:2])/r;bn=(e2*a[:,0:1]-e1*b[:,0:1])/r
    pos=np.zeros((S,S,3),np.float32);nor=np.zeros((S,S,3),np.float32);tt=np.zeros((S,S,3),np.float32);bb=np.zeros((S,S,3),np.float32);ms=np.zeros((S,S),bool)
    for i in range(len(F)):
        if keep is not None and not keep(P[i].mean(0)):continue
        u=U[i];x0,y0=np.floor(u.min(0)).astype(int);x1,y1=np.ceil(u.max(0)).astype(int);x0=max(x0,0);y0=max(y0,0);x1=min(x1,S-1);y1=min(y1,S-1)
        if x1<x0 or y1<y0:continue
        gx,gy=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5);A=u[1]-u[0];B=u[2]-u[0];D=A[0]*B[1]-A[1]*B[0]
        if abs(D)<1e-9:continue
        px=gx-u[0,0];py=gy-u[0,1];w1=(px*B[1]-py*B[0])/D;w2=(A[0]*py-A[1]*px)/D;w0=1-w1-w2;k=(w0>-.02)&(w1>-.02)&(w2>-.02)
        if not k.any():continue
        yy=(gy[k]-.5).astype(int);xx=(gx[k]-.5).astype(int);W=np.stack([w0[k],w1[k],w2[k]],1)
        pos[yy,xx]=W@P[i];nor[yy,xx]=W@vn[F[i]];tt[yy,xx]=tn[i];bb[yy,xx]=bn[i];ms[yy,xx]=True
    nz=lambda a:a/(np.linalg.norm(a,axis=2,keepdims=True)+1e-9)
    return pos,nz(nor),nz(tt),nz(bb),ms
# ---- העברת קפלים בין בגדים לפי מקום על הגוף (חזית/גב: רוחב וגובה מנורמלים)
def torso(o,R,q=256):
    pos,nor,_,_,ms=R;v=o[0];lo,hi=v[:,1].min(),v[:,1].max();w=np.percentile(abs(pos[ms][:,0]),80)
    a=(pos[...,0]/w*.36+.5)*q;b=(1-(pos[...,1]-lo)/(hi-lo))*q;return np.clip(a,0,q-1).astype(int),np.clip(b,0,q-1).astype(int),nor[...,2]>0
def bake_src(o,R,s,q=256):
    a,b,f=torso(o,R,q);ms=R[4];d=s[...,0:1]*R[2]+s[...,1:2]*R[3];out=[]
    for side in(True,False):
        k=ms&(f==side);A=np.zeros((q,q,3));C=np.zeros((q,q));np.add.at(A,(b[k],a[k]),d[k]);np.add.at(C,(b[k],a[k]),1);A=A/np.maximum(C,1)[...,None];out.append(fill(A,C>0))
    return out
def bake_dst(o,R,src,q=256):
    a,b,f=torso(o,R,q);d=np.where(f[...,None],src[0][b,a],src[1][b,a]);return np.dstack([(d*R[2]).sum(2),(d*R[3]).sum(2)])*R[4][...,None]
# ---- קפלי שרוול: טבעות אלכסוניות ליד המרפק והיד
def noise(p,s):
    g=np.random.default_rng(s).random((64,64,64),np.float32);return nd.map_coordinates(g,(p*1.0).reshape(-1,3).T,order=1,mode='grid-wrap').reshape(p.shape[:-1])
def height_slope(h,R,px=2):# גובה (מטרים/10) → שיפוע לפי מטריקת ה-UV
    gx=nd.gaussian_filter(np.gradient(h,axis=1),.6);gy=nd.gaussian_filter(np.gradient(h,axis=0),.6)
    P=R[0];dx=np.linalg.norm(np.roll(P,-1,1)-np.roll(P,1,1),axis=2)/2;dy=np.linalg.norm(np.roll(P,-1,0)-np.roll(P,1,0),axis=2)/2
    dx=np.where((dx>1e-4)&(dx<.05),dx,.012);dy=np.where((dy>1e-4)&(dy<.05),dy,.012);return np.clip(np.dstack([-gx/dx,gy/dy]),-1.1,1.1)*nd.binary_erosion(R[4],iterations=2)[...,None]
def put(L,src,mask,A):# A: יעד = (x0,y0,w,h) בפיקסלים מלמעלה, src מערך מלא [0..1] u,v; crop=(u0,v0,u1,v1), rot 0/90
    pass
def save(n,lum,msk,s):
    c=np.vstack([np.clip(lum,0,1),np.clip(msk,0,1)]);Image.fromarray((c*255+.5).astype('uint8'),'L').save(f'{O}/{n}_c.webp',quality=80,method=6)
    e=enc(s);Image.fromarray((np.dstack([e,np.full(e.shape[:2],.5)])*255+.5).astype('uint8')).save(f'{O}/{n}_n.webp',quality=82,method=6)
    return n,sum(os.path.getsize(f'{O}/{n}_{k}.webp') for k in'cn')//1000
rat=lambda r:np.sqrt(np.clip(r,0,2)/2)
# העתקה עם אפיני: [u0,v0,u1,v1] במקור → [x,y,w,h] ביעד (פיקסלים, y מלמעלה), rot=1: סיבוב 90°
def blit(D,S,r,d,rot=0,vec=False):
    H,W=S.shape[:2];u0,v0,u1,v1=r;x,y,w,h=d;gx,gy=np.meshgrid((np.arange(w)+.5)/w,(np.arange(h)+.5)/h)
    if rot:U=u0+(1-gy)*(u1-u0);V=v1-gx*(v1-v0);V=v0+gx*(v1-v0)
    else:U=u0+gx*(u1-u0);V=v1-gy*(v1-v0)
    C=[(1-V)*H-.5,U*W-.5];sx=(u1-u0)*W/(h if rot else w)
    T=S if sx<1.3 else nd.gaussian_filter(S,(sx*.4,sx*.4,0) if S.ndim==3 else sx*.4)
    if S.ndim==3:q=np.dstack([nd.map_coordinates(T[...,k],C,order=1,mode='nearest') for k in range(S.shape[2])])
    else:q=nd.map_coordinates(T,C,order=1,mode='nearest')
    if vec and rot:q=np.dstack([q[...,1],q[...,0]])# הצירים מתחלפים
    D[y:y+h,x:x+w]=q
RECT={# עור: מקור uv → יעד. אברים כפולים משתמשים בצד אחד (m = ממורר סביב .3805)
 'head':([.638,.146,.997,.821],[0,0,620,1024]),'chest':([.19,.845,.571,.978],[622,0,402,140]),'arm':([.003,.742,.262,.877],[622,142,402,210]),
 'hand':([.359,.009,.556,.199],[622,354,402,392]),'leg':([.112,.13,.278,.47],[622,748,200,276]),'foot':([.021,.008,.193,.171],[824,748,200,190])}
def skin(a):
    n,f=a;c=lin(im(f,2048));y=Y(c);lx=np.log((c[...,0]+.01)/(c[...,1]+.01));face=np.s_[int(.35*2048):int(.7*2048),int(.72*2048):int(.93*2048)];my=np.median(y[face]);mr=np.median(lx[face])
    lum=rat(y/my*.98);red=np.clip(.5+(lx-mr)/1.4,0,1)
    h=nd.gaussian_filter(y/my,1.1)-nd.gaussian_filter(y/my,9);k=2.2 if n[2]=='3' else 1.5;s=np.dstack([-nd.gaussian_filter(np.gradient(h,axis=1),.8),nd.gaussian_filter(np.gradient(h,axis=0),.8)])*k*2.4;s=np.clip(s,-.6,.6)
    L=np.full((N,N),.7,np.float32);R=np.full((N,N),.5,np.float32);S=np.zeros((N,N,2),np.float32)
    for r,d in RECT.values():blit(L,lum,r,d);blit(R,red,r,d);blit(S,s,r,d)
    return save(n,L,R,S)
def cloth(which):
    J=lambda n:f'{M}/clothes/{n}/{n}'
    o6=obj(J('male_casualsuit06')+'.obj');R6=raster(o6,N,lambda p:p[1]>1.2 and 1);s6=slope(im(J('male_casualsuit06')+'_normal.png',N))
    if which=='tee':
        A=im(J('male_casualsuit06')+'_ao.png',N,'L');df=im(J('male_casualsuit04')+'_diffuse.png',N);c=lin(df);y=Y(c);o=raster(o6,N);leg=np.zeros((N,N),bool);leg[int(.43*N):]=True
        mj=np.median(y[leg&o[4]]);org=(c[...,0]>c[...,2]*1.05)&leg;org=nd.gaussian_filter(org.astype(np.float32),.7)
        ao=np.clip(A,.0,1);lum=np.where(leg,y/mj*(.5+.5*np.maximum(ao,.55)),.35+.65*np.maximum(ao,.45))
        m=np.where(leg,np.clip(org*1.4,0,1),0);s=np.where(leg[...,None],slope(im(J('male_casualsuit04')+'_normal.png',N))*1.25,s6*1.5)
        lum=fill(lum,o[4]);s=s*nd.binary_dilation(o[4],iterations=3)[...,None];return save('c0tee',rat(lum),m,s)
    src=bake_src(o6,R6,s6*1.5)
    def knit(name,ymin,seed,sleeve=1.):
        o=obj(J(name)+'.obj');R=raster(o,N,lambda p:p[1]>ymin);s=bake_dst(o,R,src);p=R[0]*10
        A=im(J(name)+'_ao.png',N,'L');arm=(abs(R[0][...,0])>1.75)&R[4]
        # קפלי שרוול: פסים אלכסוניים סביב הזרוע
        ax=abs(R[0][...,0]);t=(ax-1.75)/3.4;ph=(ax*.78-R[0][...,1]*.62)*9.5+np.sign(R[0][...,2]-ax*.4)*0+noise(p*.35+7,seed)*7+R[0][...,2]*2.2
        amp=(.35+np.exp(-((t-.5)/.2)**2)*1.+np.exp(-((t-1)/.22)**2)*.9)*(noise(p*.22+3,seed+1)*1.3);h=np.sin(ph)*amp*.035*sleeve;sl=height_slope(np.where(R[4],h,0),R)
        s=np.where(arm[...,None],sl,s);mk=nd.gaussian_filter(R[4].astype(np.float32),1);return o,R,s,.35+.65*np.maximum(A,.45)
    if which=='jersey':
        o,R,s,l=knit('male_casualsuit02',1.0,5);d=lin(im(J('male_casualsuit02')+'_diffuse.png',N));org=(d[...,0]>d[...,2]*1.3)&R[4]
        L=np.full((N,N),1.,np.float32);K=np.zeros((N,N),np.float32);S=np.zeros((N,N,2),np.float32);top=np.zeros((N,N),bool)
        L[:]=fill(l,R[4]);S[:]=s*R[4][...,None]
        # פולו בחצי התחתון (רק איפה שאין חולצה ארוכה): נורמל ותפרים
        pn=slope(im(f'{X}/shirts01/clothes/namuhekam_male_polo_shirt/Polo_Normal_OpenGL.png',2048));q=np.zeros((512,512,2),np.float32);blit(q,pn,[0,0,1,1],[0,0,512,512]);S[512:,200:712]=q*1.4;L[512:,200:712]=1
        return save('c1jersey',rat(L),K,S)
    if which=='shirt':
        n='male_casualsuit03';o=obj(J(n)+'.obj');R=raster(o,N,lambda p:p[1]>.95);d=lin(im(J(n)+'_diffuse.png',N));A=im(J(n)+'_ao.png',N,'L');s=slope(im(J(n)+'_normal.png',N))*1.35;y=Y(d);z=nd.gaussian_filter(y,14);m=np.clip((y/np.maximum(z,1e-3)-1.1)*1.6,0,1)
        L=fill(.35+.65*np.maximum(A,.45),R[4]);K=np.where(R[4],m,0).astype(np.float32);S=(s*R[4][...,None]).astype(np.float32);S[~np.isfinite(S)]=0
        o2,R2,s2,l2=knit('female_casualsuit01',.3,9,.7);k=.66;w=int(N*k);a=np.zeros((w,w),np.float32);b=np.zeros((w,w,2),np.float32);kk=np.zeros((w,w),np.float32);blit(a,fill(l2,R2[4]),[0,0,1,1],[0,0,w,w]);blit(b,s2*R2[4][...,None],[0,0,1,1],[0,0,w,w]);blit(kk,nd.binary_dilation(R2[4],iterations=4).astype(np.float32),[0,0,1,1],[0,0,w,w])
        # שני חלקי הגוף (v>.57) למעלה, השרוולים מתחת
        def part(r,x,y):
            u0,v0,u1,v1=r;W=int((u1-u0)*w);H=int((v1-v0)*w);q=kk[int((1-v1)*w):int((1-v1)*w)+H,int(u0*w):int(u0*w)+W]>.5;ys,xs=np.nonzero(q);sy,sx=ys+int((1-v1)*w),xs+int(u0*w);L[ys+y,xs+x]=a[sy,sx];S[ys+y,xs+x]=b[sy,sx];K[ys+y,xs+x]=0;return dict(r=r,d=[x,y,W,H])
        lay=[part([.015,.572,.975,.965],162,20),part([.725,.145,.995,.425],162,290)]
        json.dump(lay,open(f'{O}/ftee.json','w'));return save('c2shirt',rat(L),K,S)
    if which=='jacket':
        n='male_casualsuit05';o=obj(J(n)+'.obj');R=raster(o,N,lambda p:p[1]>.6);d=lin(im(J(n)+'_diffuse.png',N));A=im(J(n)+'_ao.png',N,'L');s=slope(im(J(n)+'_normal.png',N))*1.4;y=Y(d);inn=(d[...,0]>d[...,1]*1.25);inn=nd.binary_closing(inn,iterations=5);jk=R[4]&~inn;my=np.median(y[jk])
        L=np.where(inn,.9,y/my)*(.35+.65*np.maximum(A,.4));L=fill(L,R[4]);K=nd.gaussian_filter((inn&R[4]).astype(np.float32),.6);S=(s*R[4][...,None]).astype(np.float32)
        c=f'{X}/pants01/clothes/cortu_cargo_pants/cargo_pants';cd=Image.open(c+'_diff.png').convert('RGBA').resize((N,N),Image.LANCZOS);ca=np.asarray(cd,np.float32)/255;al=ca[...,3]>.9;cy=Y(lin(ca[...,:3]));cy=fill(cy/np.median(cy[al]),nd.binary_erosion(al,iterations=2));cn=slope(im(c+'_norm.png',N))*1.2
        r=[.175,.022,.796,.982];dd=[4,N-404,600,392];blit(L,np.clip(cy,.2,1.9),r,dd,1);blit(S,cn,r,dd,1,True);K[dd[1]:dd[1]+dd[3],dd[0]:dd[0]+dd[2]]=0;return save('c3jacket',rat(L),K,S)
    if which=='lady':
        n='female_elegantsuit01';o=obj(J(n)+'.obj');R=raster(o,N);d=lin(im(J(n)+'_diffuse.png',N));A=im(J(n)+'_ao.png',N,'L');s=slope(im(J(n)+'_normal.png',N))*1.35;y=Y(d);z=nd.gaussian_filter(y,12);m=np.clip((y/np.maximum(z,1e-3)-1.1)*1.6,0,1);L=fill(.35+.65*np.maximum(A/.86,.45),R[4]);return save('c4lady',rat(L),np.where(R[4],m,0),s*R[4][...,None])
def shoes(_):
    L=np.full((N,N),.7,np.float32);K=np.zeros((N,N),np.float32);S=np.zeros((N,N,2),np.float32)
    for i,n in enumerate(['shoes06','shoes02','shoes01','shoes05']):
        c=lin(im(f'{M}/clothes/{n}/{n}_diffuse.png',N))
        if i==0:# מחיקת סמל היצרן: ממלאים בבד שלידו
            for(x0,y0,x1,y1,dx,dy)in[(450,800,560,860,0,-62),(440,380,560,470,0,60)]:
                q=c[y0+dy:y1+dy,x0:x1].copy();w=np.ones(q.shape[:2],np.float32);w[:8]*=np.linspace(0,1,8)[:,None];w[-8:]*=np.linspace(1,0,8)[:,None];w[:,:8]*=np.linspace(0,1,8);w[:,-8:]*=np.linspace(1,0,8);c[y0:y1,x0:x1]=c[y0:y1,x0:x1]*(1-w[...,None])+q*w[...,None]
        y=Y(c);sole=np.zeros((N,N),bool);sole[:int(.27*N),int(.2*N):]=True
        if i==0:mm=nd.gaussian_filter(((c[...,0]>c[...,2]*.62)&~sole&(y>.12)).astype(np.float32),1)
        elif i==3:mm=nd.gaussian_filter((y<.09).astype(np.float32),1)*~sole
        else:mm=np.zeros((N,N),np.float32)
        fg=(y>.004)
        ref=np.median(y[fg&~sole&(mm<.3)]);r2=np.median(y[fg&(mm>.7)]) if (mm>.7).any() else ref
        l=np.where(mm>.5,y/r2,y/ref)*.9;l=np.where(sole&fg,np.clip(y/np.median(y[sole&fg]),.2,2)*.8,l);l=fill(np.clip(l,.05,2),fg);g=nd.gaussian_filter(l,.8);s=np.dstack([-np.gradient(g,axis=1),np.gradient(g,axis=0)])*2.6;s=np.clip(s,-.7,.7)
        x,y0=(i%2)*512,(i//2)*512;blit(L,rat(l),[0,0,1,1],[x,y0,512,512]);blit(K,mm,[0,0,1,1],[x,y0,512,512]);blit(S,s,[0,0,1,1],[x,y0,512,512])
    return save('d0shoes',L,K,S)
def hair(a):
    out,l=a;L=np.full((N,N),.7,np.float32);K=np.zeros((N,N),np.float32);S=np.zeros((N,N,2),np.float32)
    for i,(d,f) in enumerate(l):
        t=np.asarray(Image.open(f'{M}/hair/{d}/{f}').convert('RGBA'),np.float32)/255;al=t[...,3];y=Y(lin(t[...,:3]))
        if al.min()>.95:al=np.ones_like(al)
        k=al>.5;y=fill(y,nd.binary_erosion(k,iterations=1));lo=nd.gaussian_filter(y,60);r=np.clip(y/np.maximum(lo,1e-4),0,2.4);r=r**.85/np.median(r[k])*.92
        h=nd.gaussian_filter(r,1);s=np.clip(np.dstack([-np.gradient(h,axis=1),np.gradient(h,axis=0)])*2.2,-.7,.7);x,y0=(i%2)*512,(i//2)*512
        blit(L,rat(r),[0,0,1,1],[x,y0,512,512]);blit(K,al,[0,0,1,1],[x,y0,512,512]);blit(S,s,[0,0,1,1],[x,y0,512,512])
    return save(out,L,K,S)
def misc(_):
    L=np.full((N,N),.7,np.float32);K=np.zeros((N,N),np.float32);S=np.zeros((N,N,2),np.float32)
    # עין: בהירות מוחלטת, מסכה = קשתית (צבע אישי)
    e=lin(im(f'{M}/eyes/materials/brownlight_eye.png',1024));c=e[:,:]
    gx,gy=np.meshgrid(np.arange(1024),np.arange(1024));iris=np.zeros((1024,1024),np.float32)
    for cx,cy in[(724,299),(300,725)]:iris=np.maximum(iris,np.clip((118-np.hypot(gx-cx,gy-cy))/6,0,1))
    y=Y(c);l=np.where(iris>.5,y/np.median(y[iris>.9]),y/.62);blit(L,rat(np.clip(l,0,2)),[0,0,1,1],[0,0,512,512]);blit(K,iris,[0,0,1,1],[0,0,512,512])
    for i,b in enumerate(['eyebrow001','eyebrow006','eyebrow010','eyebrow003']):
        a=np.asarray(Image.open(f'{M}/eyebrows/{b}/{b}.png').convert('RGBA').resize((256,256),Image.LANCZOS),np.float32)/255;x,y0=512+(i%2)*256,(i//2)*256;K[y0:y0+256,x:x+256]=np.clip(a[...,3]*1.25,0,1);L[y0:y0+256,x:x+256]=rat(np.float32(.9))
    a=np.asarray(Image.open(f'{M}/eyelashes/eyelashes01/eyelashes01.png').convert('RGBA').resize((256,256),Image.LANCZOS),np.float32)/255;K[512:768,0:256]=np.clip(a[...,3]*1.3,0,1);L[512:768,0:256]=.2
    t=lin(np.asarray(Image.open(f'{M}/teeth/teeth_base/teeth.png').convert('RGB').resize((256,256),Image.LANCZOS),np.float32)/255);L[512:768,256:512]=rat(Y(t)/.55);K[512:768,256:512]=np.clip((t[...,0]/(t[...,1]+.02)-1.6)*1.2,0,1)
    return save('f0misc',L,K,S)
if __name__=='__main__':
    sk=lambda n:f'{M}/skins/{n}/'
    def df(n):
        d=sk(n);return d+[f for f in os.listdir(d) if f.lower().endswith('.png')][0]
    jobs=[(skin,('s_m1',df('young_caucasian_male'))),(skin,('s_m2',df('middleage_caucasian_male'))),(skin,('s_m3',df('old_caucasian_male'))),(skin,('s_f1',df('young_caucasian_female2'))),(skin,('s_f3',df('old_caucasian_female'))),(skin,('s_a1',df('young_african_male'))),
     (cloth,'tee'),(cloth,'jersey'),(cloth,'shirt'),(cloth,'jacket'),(cloth,'lady'),(shoes,0),(hair,('e0hair',[('short01','short01_diffuse.png'),('short02','short02_diffuse.png'),('short03','short03_diffuse.png'),('short04','short04_diffuse.png')])),(hair,('e1hair',[('ponytail01','ponytail01_diffuse.png'),('long01','long01_diffuse.png'),('afro01','afro_diffuse.png'),('bob01','bob01_diffuse.png')])),(misc,0)]
    sel=sys.argv[3].split(',') if len(sys.argv)>3 else None
    with ProcessPoolExecutor(5) as ex:
        fs=[(f.__name__,a,ex.submit(f,a)) for f,a in jobs if not sel or any(q in str((f.__name__,a)) for q in sel)]
        for n,a,q in fs:
            try:print(q.result())
            except Exception as e:
                import traceback;traceback.print_exc();print('FAIL',n,a)
    json.dump({k:{'r':r,'d':d} for k,(r,d) in RECT.items()},open(f'{O}/skin.json','w'))
