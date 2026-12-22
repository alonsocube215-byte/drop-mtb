/* CMU Mocap (BVH) → קליפים קצרים לשלד של 17 עצמות + בהונות. נקרא מ-build_human.mjs.
   כל עצם: סיבוב מקומי יחסית לתנוחת המנוחה של המשחק (זרועות למטה). מחזיר {n,k:סוג,N,len:שניות,st:אורך צעד/אורך רגל,q:Float32Array(N*18*4),y:Float32Array(N),x:Float32Array(N)} */
import fs from 'fs';
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],qc=a=>[-a[0],-a[1],-a[2],a[3]],qn=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)},qa=(ax,t)=>{const s=Math.sin(t/2);return[ax[0]*s,ax[1]*s,ax[2]*s,Math.cos(t/2)]};
const qv=(q,v)=>{const[x,y,z,w]=q,tx=2*(y*v[2]-z*v[1]),ty=2*(z*v[0]-x*v[2]),tz=2*(x*v[1]-y*v[0]);return[v[0]+w*tx+y*tz-z*ty,v[1]+w*ty+z*tx-x*tz,v[2]+w*tz+x*ty-y*tx]};
const sl=(a,b,t)=>{let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3],s=1;if(d<0){d=-d;s=-1}if(d>.9995)return qn(a.map((x,i)=>x+(b[i]*s-x)*t));const o=Math.acos(d),k=Math.sin(o),u=Math.sin((1-t)*o)/k,v=Math.sin(t*o)/k*s;return a.map((x,i)=>x*u+b[i]*v)};
const n3=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)},fromTo=(f,t)=>{f=n3(f);t=n3(t);const c=[f[1]*t[2]-f[2]*t[1],f[2]*t[0]-f[0]*t[2],f[0]*t[1]-f[1]*t[0]],d=f[0]*t[0]+f[1]*t[1]+f[2]*t[2];return qn([...c,1+d])};
function parse(f){const[h,m]=fs.readFileSync(f,'utf8').split('MOTION');const J=[];let st=[],cur=null,end=false;for(const l of h.split('\n')){const s=l.trim().split(/\s+/);if(s[0]==='ROOT'||s[0]==='JOINT'){cur={n:s[1],p:st.length?st[st.length-1]:null,o:[0,0,0],c:[]};J.push(cur)}else if(s[0]==='End')end=true;else if(s[0]==='{')st.push(end?null:cur);else if(s[0]==='}'){st.pop();end=false}else if(s[0]==='OFFSET'){if(!end)cur.o=s.slice(1,4).map(Number)}else if(s[0]==='CHANNELS')cur.c=s.slice(2)}
 const L=m.trim().split('\n'),nf=parseInt(L[0].split(':')[1]),dt=parseFloat(L[1].split(':')[1]),F=[];for(let i=2;i<L.length;i++)F.push(L[i].trim().split(/\s+/).map(Number));return{J,F,dt}}
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
function fk(B,f){const v=B.F[f],G=new Map();let k=0;for(const j of B.J){let q=[0,0,0,1],t=j.o.slice();for(const c of j.c){const x=v[k++];if(c==='Xposition')t[0]=x+(j.p?j.o[0]:0);else if(c==='Yposition')t[1]=x+(j.p?j.o[1]:0);else if(c==='Zposition')t[2]=x+(j.p?j.o[2]:0);else q=qm(q,qa(c[0]==='X'?X:c[0]==='Y'?Y:Z,x*Math.PI/180))}if(j.p){const P=G.get(j.p.n),w=qv(P.q,t);G.set(j.n,{q:qm(P.q,q),p:[P.p[0]+w[0],P.p[1]+w[1],P.p[2]+w[2]]})}else G.set(j.n,{q,p:t})}return G}
const MAP={pelvis:'Hips',spine:'Spine',chest:'Spine1',neck:'Neck1',head:'Head',uaL:'LeftArm',faL:'LeftForeArm',hdL:'LeftHand',thL:'LeftUpLeg',snL:'LeftLeg',ftL:'LeftFoot',uaR:'RightArm',faR:'RightForeArm',hdR:'RightHand',thR:'RightUpLeg',snR:'RightLeg',ftR:'RightFoot',toL:'LeftToeBase',toR:'RightToeBase'};
export const CB=['pelvis','spine','chest','neck','head','uaL','faL','hdL','thL','snL','ftL','uaR','faR','hdR','thR','snR','ftR','toL','toR'];
const PAR={spine:'pelvis',chest:'spine',neck:'chest',head:'neck',uaL:'chest',faL:'uaL',hdL:'faL',thL:'pelvis',snL:'thL',ftL:'snL',uaR:'chest',faR:'uaR',hdR:'faR',thR:'pelvis',snR:'thR',ftR:'snR',toL:'ftL',toR:'ftR'};
/* rest: כיווני הגפיים במנוחה + J (מטרים) של דמות הייחוס, sole: נקודות מתחת לעקב ולבהונות */
export function motions(dir,rest,list){const out=[];for(const it of list){try{out.push(one(dir+'/'+it.f+'.bvh',rest,it))}catch(e){console.log('clip',it.f,'FAIL',e.message)}}return out}
function one(f,rest,it){const B=parse(f),G0=fk(B,0),A={};
 const d0=(a,b)=>{const p=G0.get(a).p,q=G0.get(b).p;return[q[0]-p[0],q[1]-p[1],q[2]-p[2]]};
 for(const s of['L','R']){const S=s==='L'?'Left':'Right';A['ua'+s]=fromTo(rest['ua'+s],d0(S+'Arm',S+'ForeArm'));A['fa'+s]=A['hd'+s]=fromTo(rest['fa'+s],d0(S+'ForeArm',S+'Hand'));A['th'+s]=A['sn'+s]=[0,0,0,1];A['ft'+s]=A['to'+s]=[0,0,0,1]}
 const nf=B.F.length,step=Math.max(1,Math.round(1/60/B.dt)),fr=[];for(let i=1;i<nf;i+=step)fr.push(i);const dt=B.dt*step;
 const leg=Math.hypot(...['x'].map(()=>0),G0.get('LeftUpLeg').p[1]-G0.get('LeftFoot').p[1]);
 const P=fr.map(i=>{const G=fk(B,i),W={};for(const b of CB){const n=MAP[b],D=qm(G.get(n).q,qc(G0.get(n).q));W[b]=A[b]?qm(D,A[b]):D}return{W,r:G.get('Hips').p,l:G.get('LeftFoot').p,R:G.get('RightFoot').p,h:G.get('Head').p}});
 let a=0,b=P.length-1,st=0,fwd=null;
 if(it.k==='walk'||it.k==='run'){
  /* כיוון ההליכה המקומי, ומחזור בין שתי נחיתות של אותה רגל */
  const w=Math.round(.5/dt),sg=P.map((p,i)=>{const q=P[Math.min(P.length-1,i+w)].r,o=P[Math.max(0,i-w)].r,d=n3([q[0]-o[0],0,q[2]-o[2]]);return(p.l[0]-p.R[0])*d[0]+(p.l[2]-p.R[2])*d[2]}),pk=[];
  for(let i=3;i<sg.length-3;i++)if(sg[i]>leg*.25&&sg[i]>=sg[i-1]&&sg[i]>sg[i+1]&&sg[i]>=Math.max(...sg.slice(Math.max(0,i-12),i+13)))pk.push(i);
  let best=1e9;for(let i=0;i+1<pk.length;i++){const u=pk[i],v=pk[i+1];let e=0;for(const c of CB){const x=P[u].W[c],y=P[v].W[c];e+=1-Math.abs(x[0]*y[0]+x[1]*y[1]+x[2]*y[2]+x[3]*y[3])}/* ישר ככל האפשר */const m=(u+v)>>1,d1=n3([P[m].r[0]-P[u].r[0],0,P[m].r[2]-P[u].r[2]]),d2=n3([P[v].r[0]-P[m].r[0],0,P[v].r[2]-P[m].r[2]]);e+=(1-(d1[0]*d2[0]+d1[2]*d2[2]))*8;if(u<8||v>P.length-8)e+=.05;if(e<best){best=e;a=u;b=v}}
  if(best>1e8)throw new Error('no cycle '+pk.length);const d=[P[b].r[0]-P[a].r[0],0,P[b].r[2]-P[a].r[2]];st=Math.hypot(d[0],d[2])/leg;fwd=n3(d);it.e=best}
 else{const L=Math.round((it.s||8)/dt),mv=i=>Math.hypot(P[i+L].r[0]-P[i].r[0],P[i+L].r[2]-P[i].r[2]);let best=1e9;const lo=Math.round((it.from||0)/dt),hi=Math.min(P.length-1-L,it.to?Math.round(it.to/dt)-L:1e9);if(hi<lo){a=lo;b=P.length-1}else for(let i=lo;i<=hi;i+=6){let e=0;for(const c of CB){const x=P[i].W[c],y=P[i+L].W[c];e+=1-Math.abs(x[0]*y[0]+x[1]*y[1]+x[2]*y[2]+x[3]*y[3])}e*=2;let m=0;for(let q=0;q<=L;q+=10)m=Math.max(m,Math.hypot(P[i+q].r[0]-P[i].r[0],P[i+q].r[2]-P[i].r[2]));e+=m/leg*.6;if(e<best){best=e;a=i;b=i+L}}it.e=best;
  /* קדימה = החזית הממוצעת של האגן */const f=[0,0,0];for(let i=a;i<=b;i+=4){const q=qv(P[i].W.pelvis,Z);f[0]+=q[0];f[2]+=q[2]}fwd=n3(f)}
 const yaw=qa(Y,-Math.atan2(fwd[0],fwd[2])),N=it.N||(it.k==='walk'||it.k==='run'?32:Math.round((b-a)*dt*8)),len=(b-a)*dt,Q=new Float32Array(N*CB.length*4),yy=new Float32Array(N),xx=new Float32Array(N),zz=new Float32Array(N);
 const at=t=>{const x=a+t*(b-a),i=Math.min(P.length-2,Math.floor(x)),u=x-i,W={};for(const c of CB)W[c]=qm(yaw,sl(P[i].W[c],P[i+1].W[c],u));const r=[0,1,2].map(k=>P[i].r[k]*(1-u)+P[i+1].r[k]*u);return{W,r:qv(yaw,r)}};
 const loc=W=>{const o={};for(const c of CB)o[c]=qn(PAR[c]?qm(qc(W[PAR[c]]),W[c]):W[c]);return o};
 const s0=at(0),s1=at(1),L0=loc(s0.W),L1=loc(s1.W),fixq={};for(const c of CB)fixq[c]=qm(qc(L1[c]),L0[c]);const lin=[(s1.r[0]-s0.r[0]),(s1.r[1]-s0.r[1])];
 const Jr=rest.J,scale=rest.leg/leg;let prev={};
 for(let n=0;n<N;n++){const t=n/N,s=at(t),L=loc(s.W);let k=0;for(const c of CB){let q=qm(L[c],sl([0,0,0,1],fixq[c],t));if(prev[c]&&q[0]*prev[c][0]+q[1]*prev[c][1]+q[2]*prev[c][2]+q[3]*prev[c][3]<0)q=q.map(x=>-x);prev[c]=q;L[c]=q;for(let j=0;j<4;j++)Q[(n*CB.length+k)*4+j]=q[j];k++}
  /* גובה: הסוליה הנמוכה ביותר נוגעת בקרקע */const W={},p={};for(const c of CB){const pr=PAR[c];W[c]=pr?qm(W[pr],L[c]):L[c];p[c]=pr?(()=>{const o=qv(W[pr],[0,1,2].map(j=>Jr[c][j]-Jr[pr][j]));return[0,1,2].map(j=>p[pr][j]+o[j])})():Jr[c].slice()}let mn=9;for(const sd of['L','R'])for(const[bn,o]of rest.sole){const v=qv(W[bn+sd],o);mn=Math.min(mn,p[bn+sd][1]+v[1])}
  yy[n]=-mn;xx[n]=(s.r[0]-s0.r[0]-lin[0]*t)*scale;if(!it.st0)zz[n]=(s.r[2]-s0.r[2]-(s1.r[2]-s0.r[2])*t)*scale;if(it.k==='run')yy[n]=(s.r[1]-lin[1]*t)*scale}
 if(it.k==='run'){/* ריצה: יש שלב ריחוף, לכן הגובה מההקלטה, מיושר לנקודה הנמוכה */const M=[];for(let n=0;n<N;n++){let k=0;const L={},W={},p={};for(const c of CB){L[c]=[...Q.slice((n*CB.length+k)*4,(n*CB.length+k)*4+4)];k++}for(const c of CB){const pr=PAR[c];W[c]=pr?qm(W[pr],L[c]):L[c];if(pr){const o=qv(W[pr],[0,1,2].map(j=>Jr[c][j]-Jr[pr][j]));p[c]=[0,1,2].map(j=>p[pr][j]+o[j])}else p[c]=Jr[c].slice()}let mn=9;for(const sd of['L','R'])for(const[bn,o]of rest.sole){const v=qv(W[bn+sd],o);mn=Math.min(mn,p[bn+sd][1]+v[1])}M.push(mn)}let lo=9;for(let n=0;n<N;n++)lo=Math.min(lo,yy[n]+M[n]);for(let n=0;n<N;n++)yy[n]-=lo}
 else for(let q=0;q<2;q++){const c=yy.slice();for(let n=0;n<N;n++)yy[n]=(c[(n+N-1)%N]+2*c[n]+c[(n+1)%N])/4}
 for(const l of[xx,zz]){let mx=0;for(const v of l)mx+=v/N;for(let n=0;n<N;n++)l[n]-=mx}
 console.log('clip',it.f,it.k,'len',len.toFixed(2),'stride/leg',st.toFixed(2),'err',it.e.toFixed(3),'y',Math.min(...yy).toFixed(3),Math.max(...yy).toFixed(3),'x',Math.min(...xx).toFixed(3),Math.max(...xx).toFixed(3));
 return{n:it.f,k:it.k,t:it.t,z:zz,N,len,st,q:Q,y:yy,x:xx}}
