/* terrain.js – קרקע טבעית ושבילי עפר.
   אותה פונקציה קובעת גם מה רואים וגם מה הגלגל מרגיש:
   rel(x,z)   = תבליט קטן מעל גובה המפה (0 עד ~40 ס"מ, רק על שבילי עפר ובסלעים גדולים). גובה המפה עצמו לא משתנה, ואין בורות מתחתיו.
   refine()   = חומר הקרקע המדויק (שביל כבוש, שוליים רופפים, חצץ, חול, אדמה בין הקש, רצפת יער) – אותם רעשים כמו בשיידר (tn = רעש שלם, זהה ב-JS וב-GLSL).
   groundMat()/trailMat() = השיידר. הצבעים והטקסטורות נלקחים מ-MTL (physics.js), שהיא טבלת החומרים היחידה.
   frame()    = רצועת שביל מפורטת, אבנים וסלעים ליד הרוכב, נבנה בהדרגה. */
export default A => {
  const { THREE, clamp, ss, MTL } = A, TAU = Math.PI * 2;

  /* ---------- רעש משותף ל-JS ול-GLSL ---------- */
  const tu = n => { n = Math.imul(n ^ (n >>> 13), 1274126177); return (n ^ (n >>> 16)) >>> 0; };
  const th = (i, j) => (tu((Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0) >>> 16) / 65535;
  const tn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = th(i, j), b = th(i + 1, j), c = th(i, j + 1), d = th(i + 1, j + 1); return (a + (b - a) * f) * (1 - g) + (c + (d - c) * f) * g; };
  /* כמה קש וכמה חצץ יש בנקודה בשדה פתוח (fine = הרעש הדק, שרק השיידר רואה) */
  const strawAt = (x, z) => ss(.36, .62, tn(x * .21, z * .21) * .55 + tn(x * .9 + 5, z * .9 + 5) * .3 + .075 + (tn(x * .055 + 3, z * .055 + 3) - .5) * .4);
  const gravAt = (x, z) => ss(.68, .8, tn(x * .09 + 31, z * .09 + 31) * .7 + tn(x * .4 + 9, z * .4 + 9) * .3);

  /* ---------- שבילים ---------- */
  const CS = 8, ck = (i, j) => i * 100003 + j, SEG = 24;
  let IX = null, SIX = null, RIX = null, NB = null, MAP = null;
  /* כבישים בלי מדרכה (בין-עירוניים ודרכי שירות): לידם יש שול חצץ */
  const SHO = { motorway: 1, motorway_link: 1, trunk: 1, trunk_link: 1, service: 1 };
  const isT = r => r.t === 'path' || r.t === 'track';
  function build(M) {
    MAP = M; IX = new Map(); SIX = new Map(); RIX = new Map(); NB = null; let id = 0;
    for (const r of M.C.roads) {
      const sho = !!SHO[r.t]; if (!isT(r) && !sho || r.p.length < 2) continue; const X = sho ? SIX : IX;
      const p = r.p, n = p.length, S = new Float32Array(n), hw = r.w / 2 + (sho ? .75 : 0); for (let k = 1; k < n; k++) S[k] = S[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]);
      const T = { r, id: id++, S, L: S[n - 1], hw, sho, track: r.w > 2.4, bad: null, ft: new Map(), sd: (id * 7.31) % 97 };
      Object.defineProperty(r, '_tr', { value: T, writable: true, configurable: true }); /* לא נספר ב-JSON */
      T.bad = new Int8Array(Math.ceil(T.L / 2) + 2).fill(-1); T.kp = new Float32Array(T.bad.length).fill(NaN);
      const m = hw + 1.1; for (let k = 0; k < n - 1; k++) { const [ax, az] = p[k], [bx, bz] = p[k + 1]; for (let i = Math.floor((Math.min(ax, bx) - m) / CS); i <= Math.floor((Math.max(ax, bx) + m) / CS); i++)for (let j = Math.floor((Math.min(az, bz) - m) / CS); j <= Math.floor((Math.max(az, bz) + m) / CS); j++) { const q = ck(i, j); let L = X.get(q); if (!L) X.set(q, L = []); L.push({ T, k }); } }
    }
  }
  /* הנקודה על השביל הקרוב: s = מטרים מתחילתו, l = הסטה לצד (+ = ימין), d = |l| */
  const _q = { T: null, k: 0, s: 0, l: 0, d: 0 };
  function near(x, z, m = 1.1, not, X = IX) {
    if (!X) return null; const L = X.get(ck(Math.floor(x / CS), Math.floor(z / CS))); if (!L) return null; let bd = 1e9, b = null;
    for (let i = 0; i < L.length; i++) { const { T, k } = L[i]; if (T === not) continue; const a = T.r.p[k], c = T.r.p[k + 1], dx = c[0] - a[0], dz = c[1] - a[1], l2 = dx * dx + dz * dz || 1e-9, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1), ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, d = Math.sqrt(ex * ex + ez * ez); if (d < T.hw + m && d < bd) { bd = d; b = _q; b.T = T; b.k = k; b.s = T.S[k] + t * Math.sqrt(l2); b.d = d; b.l = (-dz * ex + dx * ez) < 0 ? -d : d; } }
    return b;
  }
  const at = (T, s) => { const S = T.S; s = clamp(s, 0, T.L); let a = 0, b = S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] <= s) a = m; else b = m; } const p = T.r.p[a], q = T.r.p[a + 1], t = (s - S[a]) / (S[a + 1] - S[a] || 1); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
  /* איפה אסור לגעת בגובה: צמתים, כבישים, מבנים, גשרים, קצוות השביל. שם התבליט נמוג לאפס */
  const badAt = (T, i) => { const n = T.bad.length; if (i < 1 || i * 2 > T.L - 2) return 1; if (i >= n) return 1; let b = T.bad[i]; if (b < 0) { const [x, z] = at(T, i * 2); b = near(x, z, 2.6, T) || A.bad(x, z) ? 1 : 0; T.bad[i] = b; } return b; };
  const fade = (T, s) => { const i = Math.floor(s / 2); let f = 1; for (let k = i - 2; k <= i + 3; k++)if (badAt(T, k)) f = Math.min(f, Math.abs(k * 2 - s) / 5); return f <= 0 ? 0 : f >= 1 ? 1 : f * f * (3 - 2 * f); };
  /* עקמומיות (1/מ', חיובי = פונה ימינה), מוחלקת על 12 מ' */
  const kp0 = (T, i) => { i = clamp(i, 0, T.kp.length - 1); let k = T.kp[i]; if (k === k) return k; const s = i * 2, a = at(T, s - 5), b = at(T, s), c = at(T, s + 5), u = Math.atan2(b[1] - a[1], b[0] - a[0]), v = Math.atan2(c[1] - b[1], c[0] - b[0]); k = Math.atan2(Math.sin(v - u), Math.cos(v - u)) / 5; if (s < 5 || s > T.L - 5) k = 0; return T.kp[i] = k; };
  const curv = (T, s) => { const f = s / 2, i = Math.floor(f), t = f - i; return kp0(T, i) * (1 - t) + kp0(T, i + 1) * t; };
  /* מכשולים טבעיים לאורך השביל: מדרגת עפר, קיקר קטן או שני גלים. רק בקטע ישר ופנוי, ולפי השיפוע. דטרמיניסטי, אז זהה אצל כל השחקנים */
  const FT = 62;
  function feat(T, i) {
    let q = T.ft.get(i); if (q !== undefined) return q; q = null; const h1 = th(T.id * 31 + i, 77), h2 = th(i, T.id * 17 + 5), s0 = i * FT + 14 + h1 * 30; if (s0 > 12 && s0 < T.L - 14) {
      let ok = true; for (let s = s0 - 11; s <= s0 + 11 && ok; s += 2)if (fade(T, s) < .98 || Math.abs(curv(T, s)) > .045) ok = false; if (ok) {
        const a = at(T, s0 - 6), b = at(T, s0 + 6), g = (MAP.base(b[0], b[1]) - MAP.base(a[0], a[1])) / 12, dir = g > 0 ? -1 : 1, sl = Math.abs(g);
        if (sl > .035) { if (h2 < .42) q = { k: 'drop', s: s0, dir, h: .2 + .15 * h1 }; else if (h2 < .66) q = { k: 'kick', s: s0, dir, h: .32 + .12 * h1 }; }
        else if (h2 < .3) q = { k: 'roll', s: s0, dir, h: .13 + .07 * h1 }; else if (h2 < .42) q = { k: 'kick', s: s0, dir, h: .3 + .1 * h1 };
      }
    } T.ft.set(i, q); return q;
  }
  const featH = (T, s) => { const i = Math.round((s - 29) / FT); let h = 0; for (let j = i - 1; j <= i + 1; j++) { if (j < 0) continue; const q = feat(T, j); if (!q) continue; const u = (s - q.s) * q.dir; if (q.k === 'drop') { if (u > -5 && u < .42) h = Math.max(h, u < 0 ? q.h * ss(-5, -.2, u) : q.h * (1 - u / .42)); } else if (q.k === 'kick') { if (u > -2.8 && u < 2.8) h = Math.max(h, u < 0 ? q.h * ((u + 2.8) / 2.8) ** 2 : q.h * (1 - ss(-.3, 2.8, u)) / (1 - ss(-.3, 2.8, 0))); } else if (u > -4.6 && u < 4.6) h = Math.max(h, q.h * (.5 + .5 * Math.cos((u / 4.6 * 2 + 1) * Math.PI))); } return h; };
  /* ערוצי ניקוז: בירידה מעל 4%, כל 20–40 מ', חריץ אלכסוני שהמים חתכו */
  const washAt = (T, s, l) => { const i = Math.floor(s / 30); let m = 0; for (let j = i - 1; j <= i + 1; j++) { const h1 = th(j, T.id * 13 + 3); if (h1 > .62) continue; const d = s - (j * 30 + 4 + h1 * 30) + l * (th(j, T.id) < .5 ? .7 : -.7); if (Math.abs(d) < .6) m = Math.max(m, 1 - ss(.1, .5, Math.abs(d))); } return m; };
  /* התבליט לפי (שביל, s, l). x,z = אותה נקודה בעולם, בשביל הרעש */
  function relT(T, s, l, x, z) {
    const a = Math.abs(l), hw = T.hw, out = 1 - ss(0, .7, a - hw); if (out <= 0) return 0; const f = fade(T, s); if (f <= 0) return 0;
    /* חתך: בשביל צר המרכז שחוק והשוליים גבוהים; בדרך עפר שני חריצי גלגלים ורכס באמצע */
    let h = T.track ? .05 * (1 - ss(.16, .5, a)) + .06 * ss(.98, 1.55, a) : .058 * ss(.26, .85, a); h *= .55 + .9 * tn(s * .45, T.sd + (l < 0 ? 3 : 8));
    h += .03 * tn(x * .34 + 7, z * .34) + .013 * tn(x * .95, z * .95 + 4);
    h *= 1 - .9 * washAt(T, s, l);
    /* ברם: רוכבים דוחפים עפר החוצה בפנייה */
    const k = curv(T, s), ak = Math.abs(k); if (ak > .035) { const o = k > 0 ? -l : l; h += clamp((ak - .035) * 2.4, 0, T.track ? .13 : .2) * ss(-hw * .1, hw * 1.05, o) * ss(.035, .07, ak); }
    return (h + featH(T, s)) * out * f;
  }
  const rockyAt = (T, s) => ss(.56, .72, tn(s * .024, T.sd + 40)), gravS = (T, s) => ss(.6, .74, tn(s * .021 + 9, T.sd)), sandS = (T, s) => ss(.74, .84, tn(s * .016 + 50, T.sd + 11));

  /* ---------- סלעים גדולים: כיפה אליפטית, אותה צורה למראה ולהתנגשות ---------- */
  const domeOf = (b, x, z) => { const dx = x - b.x, dz = z - b.z, u = (dx * b.c - dz * b.s) / b.a, w = (dx * b.s + dz * b.c) / b.r, n = u * u + w * w; return n >= 1 ? 0 : b.h * Math.sqrt(1 - n * n * n); };
  const putRock = (X, b) => { const m = Math.max(b.a, b.r); for (let i = Math.floor((b.x - m) / CS); i <= Math.floor((b.x + m) / CS); i++)for (let j = Math.floor((b.z - m) / CS); j <= Math.floor((b.z + m) / CS); j++) { const q = ck(i, j); let L = X.get(q); if (!L) X.set(q, L = []); L.push(b); } };
  /* סלעי תפאורה שכבר היו במפה (גבעת הפרפרים, נחל רבה): עכשיו גם נתקעים בהם. list = כמו ל-instanced: x,y,z,sx,sy,sz,ry */
  function addRocks(list, base) { if (!RIX) return; for (const q of list) { const G = A.rockGeo() && !q.dod, top = q.y + q.sy * (G ? .53 : .9) - base(q.x, q.z); if (q.sx < .16 || top < .1) continue; const sc = G ? .7 : .95; putRock(RIX, { x: q.x, z: q.z, c: Math.cos(q.ry), s: Math.sin(q.ry), a: q.sx * sc, r: (q.sz || q.sx) * .92, h: top }); } }
  const rockH = (x, z) => { let h = 0; const k = ck(Math.floor(x / CS), Math.floor(z / CS)); for (const X of [RIX, NB]) { const L = X && X.get(k); if (L) for (let i = 0; i < L.length; i++) { const q = domeOf(L[i], x, z); if (q > h) h = q; } } return h; };

  function rel(x, z) { if (!IX) return 0; const q = near(x, z, .7), h = q ? relT(q.T, q.s, q.l, x, z) : 0; return Math.max(h, rockH(x, z)); }

  /* ---------- חומר הקרקע המדויק מתחת לגלגל ---------- */
  function refine(s, x, z) {
    if (!IX) return s;
    if (rockH(x, z) > .05) return 'rock';
    if (s === 'dirt') { const q = near(x, z, .3); if (q) { const T = q.T, a = q.d / T.hw; if (sandS(T, q.s) > .5) return 'sand'; if (gravS(T, q.s) > .5) return 'gravel'; if (T.track && q.d < .32 && tn(x * .21, z * .21) > .5) return 'field'; return a > .84 ? 'dirt' : 'hard'; } }
    if (s === 'scrub' && MAP.woods && MAP.woods(x, z)) return 'forest';
    if (s === 'field' || s === 'scrub' || s === 'dirt' || s === 'dry') { if (near(x, z, .1, null, SIX)) return 'gravel'; if (gravAt(x, z) > .5) return 'gravel'; if (s === 'field' && strawAt(x, z) < .4) return 'soil'; }
    return s;
  }

  /* ---------- משקלי ציור לכל קודקוד: N = [שדה, אדמה חשופה, רצפת יער, -], T = [חצץ, חול, בוץ, סלע] ---------- */
  const NAT = { field: [1, 0, 0, 0, 0, 0], scrub: [.72, .28, 0, 0, 0, 0], forest: [.12, .1, .78, 0, 0, 0], dirt: [.06, .94, 0, 0, 0, 0], dry: [.22, .78, 0, .1, 0, 0], med: [.1, .9, 0, .55, 0, 0], rail: [0, 1, 0, 1, 0, 0], sand: [0, 1, 0, 0, 1, 0] };
  const natW = (s, x, z) => s === 'scrub' && MAP && MAP.woods && MAP.woods(x, z) ? NAT.forest : NAT[s] || null;

  /* ---------- שיידר ---------- */
  const v3 = a => `vec3(${a.map(q => q.toFixed(4)).join(',')})`, f1 = v => (+v).toFixed(3), LAY = { soil: 7, crack: 8, gravel: 9, straw: 10, needle: 11 };
  const M_ = n => MTL[n], C2 = (n, t) => `mix(${v3(M_(n).col)},${v3(M_(n).col2)},${t})`;
  const GL = `
uint tuh(uint n){n=(n^(n>>13u))*1274126177u;return n^(n>>16u);}
float thh(ivec2 i){return float(tuh(uint(i.x)*374761393u+uint(i.y)*668265263u)>>16u)/65535.;}
float tn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);ivec2 k=ivec2(i);return mix(mix(thh(k),thh(k+ivec2(1,0)),f.x),mix(thh(k+ivec2(0,1)),thh(k+ivec2(1,1)),f.x),f.y);}
float hb(float m,float l){return smoothstep(.36,.64,m+(l-1.)*2.2*m*(1.-m));}/* מיזוג לפי גובה: החלק הבולט של השכבה מופיע ראשון, אז הגבול שבור ולא מטושטש */
vec3 natG(vec2 P,vec2 uv,float wy,vec4 N,vec4 T,vec3 n,float ds,float nf,inout vec2 gr,out float rg){
 float L=tn(P*.055+3.),a=tn(P*.21),b=tn(P*.9+5.),c=ds<90.?tn(P*3.1+2.):.5,g=length(n.xz)/max(.2,n.y),far=smoothstep(30.,140.,ds);
 float st=N.x*smoothstep(.36,.62,a*.55+b*.3+c*.15+(L-.5)*.4-max(0.,g-.12)*.9),fl=N.z*smoothstep(.14,.42,a*.4+b*.35+c*.25);
 float gp=max(T.x*smoothstep(.12,.5,T.x*.8+(b-.5)*.5+(c-.5)*.4),(N.x+N.y)*max(smoothstep(.68,.8,tn(P*.09+31.)*.7+tn(P*.4+9.)*.3)*.85,smoothstep(.16,.42,g)*.7*smoothstep(.3,.6,b*.6+c*.4)));
 float red=smoothstep(.34,.7,L*.65+b*.12+tn(P*.019+50.)*.35),k=clamp((N.y*.85*(1.-T.w)+N.x*.6)*smoothstep(.42,.62,tn(P*.15+17.)*.7+b*.3),0.,1.);
 vec2 u2=mat2(.6,.8,-.8,.6)*uv;vec3 sc=mix(${C2('soil', 'red')},${C2('dirt', 'red')},clamp(N.y,0.,1.));sc=mix(sc,${C2('hard', 'red')},clamp(T.w,0.,1.));
 /* כל שכבה נדגמת רק איפה שהיא נראית; הדגימה השנייה, מסובבת ובקנה מידה אחר, שוברת את החזרה */
 vec3 col=vec3(0.);rg=${f1(M_('soil').rough)};
 if(k<.98){vec3 q=dLay(${LAY.soil}.,uv/${f1(M_('hard').uv)},${f1(M_('hard').nrm)},nf,gr,1.-k);if(ds<60.)q=mix(q,dLay(${LAY.soil}.,u2/3.7+.3,0.,0.,gr,0.),.4*smoothstep(.35,.65,b));col=sc*q;}
 if(k>.02){vec3 q=dLay(${LAY.crack}.,u2/${f1(M_('soil').uv)},${f1(M_('soil').nrm)},nf,gr,k);col=mix(col,sc*.97*q,hb(k,dL(q)));}
 if(gp>.02){vec3 q=dLay(${LAY.gravel}.,uv/${f1(M_('gravel').uv)}+.13,${f1(M_('gravel').nrm)},nf,gr,gp);float m=hb(gp,dL(q));col=mix(col,mix(sc,${C2('gravel', 'red')},.72)*q,m);}
 if(T.y>.02){vec3 q=dLay(${LAY.soil}.,uv/${f1(M_('sand').uv)}+.4,.4,nf,gr,T.y);float rp=.5+.5*sin((P.x*.8+P.y*.6+tn(P*.5)*3.)*9.);col=mix(col,${C2('sand', 'red')}*mix(vec3(1.),q,.6)*(.94+.1*rp*nf),smoothstep(.25,.7,T.y+(b-.5)*.4));}
 if(fl>.02){vec3 q=dLay(${LAY.needle}.,uv/${f1(M_('forest').uv)},${f1(M_('forest').nrm)},nf,gr,fl);col=mix(col,${C2('forest', 'b')}*mix(q,vec3(1.),far*.6),hb(fl,dL(q)));}
 if(st>.02){vec3 q=dLay(${LAY.straw}.,u2/${f1(M_('field').uv)}+.7,${f1(M_('field').nrm)},nf,gr,st);if(ds<40.)q=mix(q,dLay(${LAY.straw}.,uv/2.6,0.,0.,gr,0.),.35);col=mix(col,${C2('field', 'smoothstep(.3,.75,L*.6+a*.4)')}*mix(q,vec3(1.),far*.6),hb(st,dL(q)));}
 /* סחף: במדרון המים חורצים ערוצים קטנים במורד. ארבעה כיוונים קבועים, ומיזוג בין שני הקרובים לכיוון השיפוע */
 float rl=smoothstep(.06,.2,g)*(1.-T.w);if(rl>.01&&ds<220.){float an=atan(n.z,n.x);an=mod(an,3.14159265)/.78539816;float j=floor(an),w=an-j,r=0.;for(int i=0;i<2;i++){float q=mod(j+float(i),4.)*.78539816;vec2 d=vec2(cos(q),sin(q));float v=tn(vec2(dot(P,vec2(-d.y,d.x))*.75+(b-.5)*.9,dot(P,d)*.075+q*9.));r+=(1.-abs(2.*v-1.))*(i==0?1.-w:w);}r=smoothstep(.8,.97,r)*rl;col=mix(col,sc*.62,r*.75);}
 /* שכבות סלע חשופות בשיפוע תלול מאוד */
 float rk=max(T.z>.5?0.:0.,smoothstep(.55,.85,g));if(rk>.01){float s=tn(vec2(wy*2.3+a*2.,(P.x+P.y)*.07));col=mix(col,${C2('rock', 'a')}*(.62+.7*s)*(.85+.3*c),rk*.85);}
 /* גלי קרקע: תבליט רך של חצי מטר עד מטר, עם הצללה בשקעים */
 if(ds<80.){float e=.3,k2=(1.-smoothstep(35.,80.,ds))*(1.-T.w*.55);vec2 h=vec2(tn((P+vec2(e,0.))*.9+5.)-b,tn((P+vec2(0.,e))*.9+5.)-b)/e;gr+=h*.11*k2;}
 col*=(.86+.28*b)*(.93+.14*c);
 float mu=smoothstep(.3,.7,T.z+(b-.5)*.5);if(T.z>.02){vec3 q=dLay(${LAY.soil}.,uv/2.3,.8,nf,gr,T.z);col=mix(col,${v3(M_('mud').col)}*q,mu);}
 float wt=uSoil*(1.-st*.55);col*=1.-.45*wt;float pd=smoothstep(.8-.24*uPud,.88-.16*uPud,tn(P*.33+80.))*step(.005,uPud)*smoothstep(.12,.03,g)*(N.y+T.w)*(1.-st);rg=mix(rg,.62,wt*.55*(1.-gp*.5));/* שלולית: מים מיישרים את התבליט, אז משתקף שמיים ולא נצנוץ של אבנים */float pw=smoothstep(.3,.85,wt*pd);gr*=1.-.94*pw;rg=mix(rg,.42,wt*pd*(1.-pw));rg=mix(rg,.09,pw);if(pw>.02&&n.y>.6){vec3 rw=riW(P,ds)*pw;gr+=rw.xy*.42;col*=1.+rw.z*.4;}col*=1.-.3*wt*pd;col=mix(col,vec3(.2,.155,.105),pw*.45);rg=mix(rg,${f1(M_('mud').rough)},mu);
 return col;}
`;
  const TRU = { uNc: { value: new THREE.Vector3(0, 0, 0) } };
  /* משותף לקרקע ולשביל: יושב על חומר-העל, ומוסיף לו את הקרקע הטבעית */
  function mkMat(trail, sg) {
    const m = A.uberBase(1); m.side = THREE.FrontSide; if (trail) { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.side = THREE.DoubleSide; }
    const o = m.onBeforeCompile; m.onBeforeCompile = sh => {
      o(sh); sh.uniforms.uSoil = A.soilU; sh.uniforms.uNc = TRU.uNc; sh.uniforms.uSg = { value: sg || 0 };
      const vp = `varying vec4 vNt;varying vec4 vTt;${trail ? 'varying vec3 vL;' : ''}`;
      sh.vertexShader = `attribute vec4 aN;attribute vec4 aT;${trail ? 'attribute vec3 aL;' : ''}${vp}\n` + sh.vertexShader.replace('vW=aW;vQ=aQ;', `vW=aW;vQ=aQ;vNt=aN;vTt=aT;${trail ? 'vL=aL;' : ''}`);
      const F = sh.fragmentShader.replace('void main() {', `${vp}uniform vec3 uNc;uniform float uSg,uSoil;float nRg=1.,nMx=0.;\n${GL}\nvoid main() {`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>');
      /* אחרי בלוק הפרט של חומר-העל */
      const cut = 'diffuseColor.rgb*=m+max(0.,1.-tw);}'; if (!F.includes(cut)) console.error('terrain: uber shader changed');
      sh.fragmentShader = F.replace(cut, cut + `
  {vec4 N=vNt,T=vTt;vec3 n=normalize(vDN);float ds=length(vViewPosition),nf=1.-smoothstep(10.,42.,ds);vec2 P=vDP.xz,uv=abs(n.y)>.6?P:abs(n.x)>abs(n.z)?vec2(P.y,vDP.y):vec2(P.x,vDP.y);
  ${trail ? `float sho=step(vL.z,-.5);if(vL.y<-1.||sho<.5&&(distance(P,uNc.xy)-uNc.z)*uSg<0.)discard;
   float A=abs(vL.x),hw=vL.y,b0=tn(P*.9+5.),nz=b0*.5+tn(P*3.1+2.)*.3+tn(P*8.7)*.2-.5,m=1.-smoothstep(-.24,.26,A-hw+nz*(1.05+sho*1.1)),ea=A/hw,trk=step(1.2,hw);
   if(m<.03&&N.x+N.y+N.z+vW.x<.4)discard;
   float mid=trk*(1.-sho)*m*(1.-smoothstep(.14,.44,A+nz*.5))*smoothstep(.36,.6,tn(P*.21)*.8+b0*.2);
   N.x=max(N.x*(1.-m),mid*.95);N.z*=1.-m*.8;N.y=max(N.y*(1.-m),m*(1.-mid));T.w=max(T.w*(1.-m),m*(1.-smoothstep(.5,1.,ea+nz*.4))*(1.-mid)*(1.-sho));
   /* אבנים קטנות נדחפות לשוליים, בדיוק כמו בצילומים */T.x=max(T.x*mix(.25,1.,m),(1.-smoothstep(.1,.75,abs(A-hw*.96)))*smoothstep(.36,.66,b0*.5+tn(P*.21)*.5)*.8);
   T.y*=m;` : ''}
  nMx=clamp(N.x+N.y+N.z+T.x+T.y,0.,1.);/* גבול שבור בין קרקע טבעית לדשא או ריצוף, לא קו מטושטש */if(nMx>.02&&nMx<.98)nMx=smoothstep(.28,.72,nMx+(tn(P*.9+5.)*.6+tn(P*3.1+2.)*.4-.5)*.75);if(nMx>.004){float rg;vec2 g2=vec2(0.);vec3 q=natG(P,uv,vDP.y,N,T,n,ds,nf,g2,rg);nRg=rg;
  ${trail ? `/* מסלול הרכיבה: עפר דחוס, חלק ובהיר יותר; ועליו עקבות של צמיגים שמשתנות לאורך הדרך */
   float ln=trk>.5?abs(A-hw*.5):A;q*=1.+.13*m*(1.-smoothstep(.12,.5,ln))*(1.-T.x);
   if(ds<26.&&sho<.5){float t=0.;for(int i=0;i<4;i++){float fi=float(i),l0=(tn(vec2(vL.z*.09,fi*9.+2.))-.5)*hw*(trk>.5?.5:1.5)+(trk>.5?(mod(fi,2.)*2.-1.)*hw*.5:0.),d=abs(vL.x-l0),w=.024;t+=(1.-smoothstep(w,w+.014+ds*.0012,d))*smoothstep(.42,.62,tn(vec2(vL.z*.045,fi*3.+20.)))*(.55+.45*sin(vL.z*46.+abs(vL.x-l0)*60.));}
    t*=m*(1.-smoothstep(12.,26.,ds))*(1.-T.x*.8);q*=1.-.2*min(1.,t);}` : ''}
  diffuseColor.rgb=mix(diffuseColor.rgb,q,nMx);dGr=mix(dGr,g2,nMx);if(abs(n.y)>.6){dU=vec3(1.,0.,0.);dV=vec3(0.,0.,1.);}}}`)
        .replace('float metalnessFactor=vQ.w;', 'float metalnessFactor=vQ.w;roughnessFactor=mix(roughnessFactor,nRg*(1.+.25*dRg),nMx);');
    };
    m.customProgramCacheKey = () => trail ? 'trail11' : 'ground11'; m.userData.keep = true; return m;
  }
  let GM = null, TF = null, TN_ = null;
  const groundMat = () => GM || (GM = mkMat(false)), farMat = () => TF || (TF = mkMat(true, 1)), nearMat = () => TN_ || (TN_ = mkMat(true, -1));

  /* ---------- גאומטריה של רצועת שביל: שורות לאורך, עמודות לרוחב. השוליים טבולים בקרקע, אז אין "מדף" ---------- */
  const LIFT = .045;
  const cols = (T, fine) => { const h = T.hw, i = h - 1; if (T.sho) return [-(h + .8), -i, i, h + .8]; const o = [h + .8, h + .42, h + .16]; if (!fine) return [-(h + .8), -h * .7, h * .7, h + .8]; const n = T.track ? 12 : 8, I = []; for (let i = 0; i <= n; i++)I.push(-h + .02 + (2 * h - .04) * i / n); return [...o.map(q => -q), ...I, ...o.reverse()]; };
  const u8 = v => Math.round(clamp(v, 0, 1) * 255);
  function* strip(T, s0, s1, st, fine) {
    const C = cols(T, fine), nc = C.length, n = Math.max(1, Math.ceil((s1 - s0) / st)), nv = (n + 1) * nc, P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), K = new Float32Array(nv * 3), W = new Uint8Array(nv * 4), Q = new Uint8Array(nv * 4), Nn = new Uint8Array(nv * 4), Tt = new Uint8Array(nv * 4), Ln = new Float32Array(nv * 3), I = [], hid = new Uint8Array(n + 1);
    for (let i = 0; i <= n; i++) {
      const s = s0 + (s1 - s0) * i / n, a = at(T, s - .9), b = at(T, s + .9), c = at(T, s); let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (A.hide(c[0], c[1])) hid[i] = 1;
      const e = T.hw + 1, sides = [-1, 1].map(q => { const X = c[0] - dz * q * e, Z = c[1] + dx * q * e, sf = MAP.surfNat(X, Z), w = natW(sf, X, Z), lawn = sf === 'grass' || sf === 'meadow' || sf === 'pitch'; return { w, lawn, no: T.sho && (!w && !lawn || A.noSho(X, Z, T.r)), c: lawn ? A.surfCol(sf, X, Z).toArray() : null }; });
      const gr = T.sho ? .8 : gravS(T, s) * .9, sa = T.sho ? 0 : sandS(T, s), mu = MAP.streamAt ? 1 - ss(2.4, 4.2, MAP.streamAt(c[0], c[1])) : 0;
      for (let j = 0; j < nc; j++) {
        const o = C[j], x = c[0] - dz * o, z = c[1] + dx * o, v = i * nc + j, out = j === 0 || j === nc - 1, y = MAP.base(x, z) + (out ? -.07 : fine ? relT(T, s, o, x, z) + LIFT * (1 - ss(T.hw, T.hw + .5, Math.abs(o)) * .6) : LIFT), S = sides[o < 0 ? 0 : 1];
        P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; Ln[v * 3] = o; Ln[v * 3 + 1] = S.no ? -9 : T.hw; Ln[v * 3 + 2] = T.sho ? -1 : s; K.set(S.c || [.2, .16, .1], v * 3); W[v * 4] = S.lawn ? 255 : 0; Q[v * 4 + 2] = u8(.95);
        if (S.w) for (let q = 0; q < 3; q++)Nn[v * 4 + q] = u8(S.w[q]); Tt[v * 4] = u8(Math.max(gr, S.w && Math.abs(o) > T.hw ? S.w[3] : 0)); Tt[v * 4 + 1] = u8(sa); Tt[v * 4 + 2] = u8(mu);
        if (i && j && !hid[i] && !hid[i - 1] && !(T.sho && j === 2)) { const d = v, cc = v - 1, bb = v - nc, aa = bb - 1; I.push(aa, bb, cc, bb, d, cc); }
      } if (fine || !(i & 7)) yield;
    }
    /* נורמלים מהתבליט עצמו */
    for (let i = 0; i <= n; i++)for (let j = 0; j < nc; j++) { const v = i * nc + j, jc = clamp(j, 2, nc - 3), jl = Math.max(1, jc - 1), jr = Math.min(nc - 2, jc + 1), il = Math.max(0, i - 1), ir = Math.min(n, i + 1), p = (a, b, k) => P[(a * nc + b) * 3 + k]; let ux, uy, uz; if (!fine) { ux = p(i, 2, 0) - p(i, 1, 0); uy = p(i, 2, 1) - p(i, 1, 1); uz = p(i, 2, 2) - p(i, 1, 2); } else { ux = p(i, jr, 0) - p(i, jl, 0); uy = p(i, jr, 1) - p(i, jl, 1); uz = p(i, jr, 2) - p(i, jl, 2); } const jj = clamp(j, 1, nc - 2), wx = p(ir, jj, 0) - p(il, jj, 0), wy = p(ir, jj, 1) - p(il, jj, 1), wz = p(ir, jj, 2) - p(il, jj, 2); let X = uy * wz - uz * wy, Y = uz * wx - ux * wz, Z = ux * wy - uy * wx; if (Y < 0) { X = -X; Y = -Y; Z = -Z; } const l = Math.hypot(X, Y, Z) || 1; N[v * 3] = X / l; N[v * 3 + 1] = Y / l; N[v * 3 + 2] = Z / l; }
    return { P, N, K, W, Q, Nn, Tt, Ln, I, nv };
  }
  const run = it => { let r; do r = it.next(); while (!r.done); return r.value; };
  const ATT = [['position', 'P', 3, 0], ['normal', 'N', 3, 0], ['color', 'K', 3, 0], ['aW', 'W', 4, 1], ['aQ', 'Q', 4, 1], ['aN', 'Nn', 4, 1], ['aT', 'Tt', 4, 1], ['aL', 'Ln', 3, 0]];
  function merge(L) { let nv = 0, ni = 0; for (const g of L) { nv += g.nv; ni += g.I.length; } const G = new THREE.BufferGeometry(); for (const [n, k, z, u] of ATT) { const a = u ? new Uint8Array(nv * z) : new Float32Array(nv * z); let o = 0; for (const g of L) { a.set(g[k], o); o += g[k].length; } G.setAttribute(n, new THREE.BufferAttribute(a, z, !!u)); } const I = new Uint32Array(ni); let o = 0, k = 0; for (const g of L) { for (const i of g.I) I[k++] = i + o; o += g.nv; } G.setIndex(new THREE.BufferAttribute(I, 1)); return G; }
  /* כל השבילים של העיר, גס (שורה כל 4 מ'), באריחים של 320 מ' */
  async function farTrails(sc, LD) {
    const T9 = new Map(); for (const r of MAP.C.roads) { const T = r._tr; if (!T) continue; for (let s = 0; s < T.L - .01; s += 160) { if (LD && LD.due()) await LD.p(); const g = run(strip(T, s, Math.min(T.L, s + 160), 4, false)); if (!g.I.length) continue; const k = Math.floor(g.P[0] / 320) + ':' + Math.floor(g.P[2] / 320); if (!T9.has(k)) T9.set(k, []); T9.get(k).push(g); } }
    for (const L of T9.values()) { const m = new THREE.Mesh(merge(L), farMat()); m.geometry.computeBoundingSphere(); m.receiveShadow = true; m.userData.dyn = 1; sc.add(m); }
  }

  /* ---------- ליד הרוכב: רצועה מפורטת, אבנים משובצות, אבנים רופפות וסלעים ---------- */
  const R0 = 62, CH = new Map(); let CHM = null;
  function* chunk(T, i) {
    const s0 = i * SEG, s1 = Math.min(T.L, s0 + SEG), g = yield* strip(T, s0, s1, .42, true), ST = [], BD = []; const R = A.rng(T.id * 7919 + i * 104729 + 11), pt = (s, l) => { const c = at(T, s), a = at(T, s - .6), b = at(T, s + .6), dx = b[0] - a[0], dz = b[1] - a[1], q = Math.hypot(dx, dz) || 1; return [c[0] - dz / q * l, c[1] + dx / q * l]; };
    const nat = (x, z) => { const s = MAP.surfNat(x, z); return !!NAT[s] || s === 'dirt'; };
    const stone = (s, l, r, hk) => { const [x, z] = pt(s, l); if (A.hide(x, z) || !nat(x, z) || A.busy(x, z, .15)) return; const a = R() * TAU, h = r * hk; ST.push({ k: 'rock', x, z, c: Math.cos(a), s: Math.sin(a), a: r * (.65 + R() * .35), r, h, y: MAP.base(x, z) + relT(T, s, l, x, z), t: R(), sm: r < .042 }); };
    for (let s = s0; s < s1; s += 1) {
      const rk = rockyAt(T, s), gv = gravS(T, s), f = fade(T, s), n = .22 + rk * 2.1; if (f < .3) continue;
      for (let q = R() < n % 1 ? Math.ceil(n) : Math.floor(n); q > 0; q--) { const u = R(); stone(s + R(), (R() * 2 - 1) * T.hw * .95, .045 + u * u * (.07 + rk * .11), .3 + R() * .28); } /* משובצות בשביל */
      for (let q = R() * (2.4 + gv * 5) | 0; q > 0; q--) { const u = R(); stone(s + R(), (R() < .5 ? -1 : 1) * (T.hw * (.78 + R() * .4) + R() * R() * .5), .018 + u * u * u * .1, .55 + R() * .4); } /* נדחפו לשוליים */
      if (!(s % 4)) yield;
    }
    /* סלעי גיר בצד השביל, ובשיפוע יותר. תמיד לפחות 90 ס"מ מהשפה, אז הם אף פעם לא על קו הרכיבה */
    for (let s = s0 + R() * 14; s < s1; s += 9 + R() * 26) { if (R() < .45 || fade(T, s) < .9) continue; const sd = R() < .5 ? -1 : 1, l0 = T.hw + .9 + R() * 3.4, big = .32 + R() * R() * .62; let n = 1 + (R() * 3.4 | 0); for (let q = 0; q < n; q++) { const r = q ? big * (.25 + R() * .4) : big, [x, z] = pt(s + (q ? (R() - .5) * 2.4 : 0), sd * (l0 + r + (q ? R() * 1.4 : 0))); if (!nat(x, z) || A.hide(x, z) || A.busy(x, z, r + .5) || near(x, z, r + .75)) continue; const a = R() * TAU; BD.push({ x, z, c: Math.cos(a), s: Math.sin(a), a: r * .7, r, h: r * (.5 + R() * .35), t: R(), y: MAP.base(x, z) }); } yield; }
    return { g, ST, BD };
  }
  let STG = null;
  /* אבן גיר: כדור שנחתך במישורים אקראיים (פאות וקצוות), מעוגל קצת, בלי החצי שקבור באדמה */
  const stoneGeo = () => {
    if (STG) return STG; const g0 = new THREE.IcosahedronGeometry(1, 2), p = g0.attributes.position, R = A.rng(5), PL = [];
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R(), y = .15 + R() * .8, q = Math.sqrt(1 - y * y); PL.push([Math.cos(a) * q, y, Math.sin(a) * q, .66 + R() * .2]); }
    const P = [], C = [], V = []; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); for (const [a, b, c, d] of PL) { const e = x * a + y * b + z * c - d; if (e > 0) { x -= a * e * .88; y -= b * e * .88; z -= c * e * .88; } } const k = 1.12 + (tn(x * 2.3 + 9, z * 2.3 + y * 3.1) - .5) * .16; V.push([x * k, y > 0 ? y * k * 1.2 : y * .5, z * k]); }
    for (let i = 0; i < V.length; i += 3) { if (V[i][1] < -.02 && V[i + 1][1] < -.02 && V[i + 2][1] < -.02) continue; for (let j = 0; j < 3; j++) { const [x, y, z] = V[i + j], c = .66 + .34 * clamp(y * 1.6 + .1, 0, 1) + (tn(x * 6 + 3, z * 6 + y * 5) - .5) * .2; P.push(x, y, z); C.push(c, c, c * .99); } }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g = A.weld(g, .86) || g; g.userData.keep = true; return STG = g;
  };
  const cM = (m, i, x, y, z, c, s, a, h, r) => { const A_ = m.instanceMatrix.array, k = i * 16; A_[k] = c * a; A_[k + 1] = 0; A_[k + 2] = -s * a; A_[k + 3] = 0; A_[k + 4] = 0; A_[k + 5] = h; A_[k + 6] = 0; A_[k + 7] = 0; A_[k + 8] = s * r; A_[k + 9] = 0; A_[k + 10] = c * r; A_[k + 11] = 0; A_[k + 12] = x; A_[k + 13] = y; A_[k + 14] = z; A_[k + 15] = 1; };
  const NS = 1500, NBD = 90, _c = new THREE.Color();
  function frame(o) {
    const W = o.W; if (!W || !W.scene || !IX || MAP !== A.map()) return; let D = W.trl; if (CHM !== MAP) { CHM = MAP; CH.clear(); }
    if (!D || D.sc !== W.scene) {
      const mk = (g, m, n) => { const q = new THREE.InstancedMesh(g, m, n); q.setColorAt(0, _c.set('#fff')); q.count = 0; q.visible = false; q.frustumCulled = false; q.castShadow = false; q.receiveShadow = true; q.userData.dyn = 1; W.scene.add(q); return q; };
      D = W.trl = { sc: W.scene, m: null, st: mk(stoneGeo(), A.stoneMat(), NS), bd: mk(A.rockGeo() || stoneGeo(), A.rockMat(), NBD), cx: 1e9, cz: 1e9, job: null, L: [] }; D.bd.castShadow = true; NB = null; TRU.uNc.value.set(0, 0, 0);
    }
    const cold = Math.hypot(o.x - D.cx, o.z - D.cz) > 45;
    if (!D.job && Math.hypot(o.x - D.cx, o.z - D.cz) > 9) {
      const S = new Map(), ci = Math.floor(o.x / CS), cj = Math.floor(o.z / CS), n = Math.ceil(R0 / CS) + 1; for (let i = -n; i <= n; i++)for (let j = -n; j <= n; j++) { const L = IX.get(ck(ci + i, cj + j)); if (L) for (const { T, k } of L) { const a = Math.floor(T.S[k] / SEG), b = Math.floor((T.S[k + 1] - .001) / SEG); for (let q = a; q <= b; q++)S.set(T.id * 4096 + q, [T, q]); } }
      D.job = { x: o.x, z: o.z, S: [...S], i: 0, it: null };
    }
    const J = D.job; if (!J) return; const t0 = performance.now(), lim = cold ? 1e9 : .9;
    while (J.i < J.S.length) { const [k, [T, q]] = J.S[J.i]; if (CH.has(k)) { J.i++; continue; } if (!J.it) J.it = chunk(T, q); const r = J.it.next(); if (r.done) { CH.set(k, r.value); J.it = null; J.i++; } if (performance.now() - t0 > lim) return; }
    /* מוכן: מחליפים את הכל בבת אחת */
    const L = J.S.map(([k]) => CH.get(k)); D.job = null; D.cx = J.x; D.cz = J.z; if (CH.size > 160) { const keep = new Set(J.S.map(q => q[0])); for (const k of CH.keys()) if (!keep.has(k)) CH.delete(k); }
    if (D.m) { W.scene.remove(D.m); D.m.geometry.dispose(); D.m = null; } const V = L.filter(c => c.g.I.length); if (V.length) { const m = D.m = new THREE.Mesh(merge(V.map(c => c.g)), nearMat()); m.frustumCulled = false; m.receiveShadow = true; m.userData.dyn = 1; W.scene.add(m); } TRU.uNc.value.set(J.x, J.z, R0 - 1);
    D.L = []; NB = new Map(); let ns = 0, nb = 0;
    for (const c of L) {
      for (const q of c.ST) { if ((q.x - J.x) ** 2 + (q.z - J.z) ** 2 > (q.sm ? 900 : 3000)) continue; if (!q.sm) D.L.push(q); if (ns < NS) { cM(D.st, ns, q.x, q.y + LIFT - .01, q.z, q.c, q.s, q.a, q.h, q.r); D.st.setColorAt(ns++, q.t < .72 ? _c.setRGB(.3 + q.t * .1, .25 + q.t * .08, .185 + q.t * .05) : _c.setRGB(.26 + q.t * .04, .2, .135)); } }
      for (const q of c.BD) { putRock(NB, q); if (nb < NBD) { const g = A.rockGeo(); g ? cM(D.bd, nb, q.x, q.y + q.h * .1, q.z, q.c, q.s, q.a / .7, q.h * .9 / .53, q.r) : cM(D.bd, nb, q.x, q.y, q.z, q.c, q.s, q.a, q.h, q.r); D.bd.setColorAt(nb++, _c.setRGB(.98, .96, .92).multiplyScalar(.8 + q.t * .3)); } }
    }
    for (const [m, n] of [[D.st, ns], [D.bd, nb]]) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
  /* שורשים שחוצים את השביל: עץ עד ~5 מ' מהשביל שולח 1–3 שורשים שיוצאים מהקרקע בשפה וחוצים את קו הרכיבה */
  function crossRoots(x, z, h2) {
    let b = null; for (const r of [1.4, 2.8, 4.2]) { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, q = near(x + Math.cos(a) * r, z + Math.sin(a) * r, .1); if (q && (!b || q.d < b.d)) b = { T: q.T, s: q.s, d: q.d }; } if (b) break; } if (!b || fade(b.T, b.s) < .6) return [];
    const L = [], T = b.T, c = at(T, b.s), c2 = at(T, b.s + .5), dx = c2[0] - c[0], dz = c2[1] - c[1], sd = (dx * (z - c[1]) - dz * (x - c[0])) < 0 ? -1 : 1, n = 1 + (h2(x * .53, z * .29) * 2.6 | 0);
    for (let i = 0; i < n; i++) { const r1 = h2(x + i * 7.7, z + i), r2 = h2(z - i * 4.1, x + i * 2.9), s = clamp(b.s + (r1 - .5) * 3.4 + (i - (n - 1) / 2) * .9, .5, T.L - .5), p = at(T, s), p2 = at(T, s + .4), l0 = Math.hypot(p2[0] - p[0], p2[1] - p[1]) || 1, ux = (p2[0] - p[0]) / l0, uz = (p2[1] - p[1]) / l0, nx = -uz * sd, nz = ux * sd, e = Math.min(T.hw, 1) + .3 + r2 * .3, len = Math.min(2.7, T.hw * 1.5 + .8 + r1 * .9), an = (r2 - .5) * 1.1, ca = -nx * Math.cos(an) + ux * Math.sin(an), cz = -nz * Math.cos(an) + uz * Math.sin(an), x0 = p[0] + nx * e, z0 = p[1] + nz * e, x1 = x0 + ca * len, z1 = z0 + cz * len, g = (X, Z) => MAP.base(X, Z) + rel(X, Z) + .02, ya = g(x0, z0), yb = g(x1, z1), xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, sk = Math.min(0, g(xm, zm) - (ya + yb) / 2) * .9 - .015, y0 = ya + sk, y1 = yb + sk; if (Math.abs(y1 - y0) > len * .5 || A.hide(p[0], p[1])) continue; L.push({ k: 'root', x: x0, z: z0, y: y0, dy: y1 - y0, cx: ca, cz, L: len, sg: r1 < .5 ? -1 : 1, c: .7 + r2 * .4 }); }
    return L;
  }
  /* אבנים שהגלגל מרגיש (physics.bump) */
  const stones = (x, z, out) => { const o = A.G(), D = o && o.W && o.W.trl; if (D) for (const q of D.L) if (Math.abs(q.x - x) < 1.4 && Math.abs(q.z - z) < 1.4) out.push(q); };

  /* ---------- גושים שנזרקים מהגלגלים: עפר, חצץ, בוץ, עלים. נופלים, קופצים פעם אחת ונעלמים ---------- */
  function clods(sc) {
    const N = 260, pos = new Float32Array(N * 3).fill(-999), col = new Float32Array(N * 3), sz = new Float32Array(N), V = new Float32Array(N * 3), life = new Float32Array(N), gy = new Float32Array(N), kd = new Uint8Array(N), G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.BufferAttribute(col, 3)); G.setAttribute('aS', new THREE.BufferAttribute(sz, 1));
    const m = new THREE.ShaderMaterial({ uniforms: { uS: { value: 900 }, uL: { value: 1 } }, vertexColors: true, vertexShader: 'attribute float aS;uniform float uS;varying vec3 vC;varying float vR;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(uS*aS/max(.2,-p.z),1.,60.);vC=color;vR=fract(position.x*7.)*6.28;}', fragmentShader: 'uniform float uL;varying vec3 vC;varying float vR;void main(){vec2 q=gl_PointCoord*2.-1.;float a=atan(q.y,q.x)+vR,r=.72+.16*sin(a*3.)+.1*sin(a*5.+1.);if(length(q)>r)discard;gl_FragColor=vec4(vC*uL*(1.-.35*q.y-.2*q.x),1.);}' });
    const pts = new THREE.Points(G, m); pts.frustumCulled = false; pts.visible = false; pts.userData.dyn = 1; sc.add(pts); let k = 0, alive = 0; const CC = new Map();
    return {
      pts, spawn(x, y, z, vx, vy, vz, n, C, spread, fy) { let c = CC.get(C[1]); if (!c) CC.set(C[1], c = new THREE.Color(C[1])); const leaf = C[3] === 'leaf' || C[3] === 'grass'; for (let i = 0; i < n; i++) { const j = k++ % N, l = .5 + Math.random() * .7; pos[j * 3] = x + (Math.random() - .5) * .09; pos[j * 3 + 1] = y + .02 + Math.random() * .05; pos[j * 3 + 2] = z + (Math.random() - .5) * .09; const r = () => (Math.random() - .5) * spread; V[j * 3] = vx + r(); V[j * 3 + 1] = vy * (.5 + Math.random() * .8); V[j * 3 + 2] = vz + r(); col[j * 3] = c.r * l; col[j * 3 + 1] = c.g * l; col[j * 3 + 2] = c.b * l; sz[j] = C[2] * (.55 + Math.random() * Math.random() * 1.7); life[j] = leaf ? fy !== undefined ? 1.6 + Math.random() * 1.2 : 1.3 : .9; gy[j] = fy !== undefined ? Math.min(fy, y) : y; kd[j] = leaf ? 1 : 0; } alive = Math.max(alive, fy !== undefined ? 2.9 : 1.4); pts.visible = true; },
      update(dt, sun, h, fov) { if (alive <= 0) { pts.visible = false; return; } alive -= dt; m.uniforms.uL.value = sun; m.uniforms.uS.value = h * .5 / Math.tan(fov * Math.PI / 360); for (let j = 0; j < N; j++) { if (life[j] <= 0) continue; life[j] -= dt; if (life[j] <= 0) { pos[j * 3 + 1] = -999; continue; } const d = kd[j] ? 3.2 : .5; V[j * 3 + 1] -= (kd[j] ? 5 : 9.8) * dt; for (let a = 0; a < 3; a++) { V[j * 3 + a] *= 1 - d * dt; pos[j * 3 + a] += V[j * 3 + a] * dt; } if (pos[j * 3 + 1] < gy[j]) { pos[j * 3 + 1] = gy[j]; V[j * 3 + 1] *= -.25; V[j * 3] *= .4; V[j * 3 + 2] *= .4; } } G.attributes.position.needsUpdate = G.attributes.color.needsUpdate = G.attributes.aS.needsUpdate = true; }
    };
  }
  /* מה נזרק מהגלגלים בפריים הזה: תלוי בחומר, במהירות ובמה שקורה (החלקה, סחרור, בלימה, נחיתה, פגיעה באבן) */
  function fx(o, dt, f, P) {
    const W = o.W, C = W.clod || (W.clod = clods(W.scene)), on = o.ground && !o.dead, av = Math.abs(o.v), rx = -f.z, rz = f.x, wet = A.wet();
    if (on && av > .8) for (const [c, s, sk] of [[o.cR, -.6, Math.max(o.skid, o.slip, o.wsp)], [o.cF, .6, o.slip]]) {
      const M = c.m, q = M.clod; if (!q) continue; const dry = q[3] !== 'mud' && wet > .4 ? .5 : 1; let n = q[0] * dry * ((sk > .22 ? sk * 150 * ss(1.2, 4, av) : 0) + ss(4.5, 10, av) * (q[3] === 'mud' ? 26 : 4.5)) * dt * P; n += c._cl || 0; const k = Math.min(6, Math.floor(n)); c._cl = n - k; if (!k) continue; const back = s < 0 ? -(av * .12 + o.wsp * 3.2 + o.skid * .4) : av * .55, sd = o.u * .5; C.spawn(o.x + f.x * (s - .2), o.y, o.z + f.z * (s - .2), f.x * back + rx * sd, 1 + av * .13 + sk * 1.1, f.z * back + rz * sd, k, q, .7 + sk * 1.3);
    }
    if (o.landFx && o.cR.m.clod) C.spawn(o.x, o.y, o.z, f.x * av * .3, 1.2 + o.landFx * .9, f.z * av * .3, Math.round((5 + o.landFx * 18) * Math.min(1.4, o.cR.m.clod[0]) * P), o.cR.m.clod, 2.4);
    if (o.tkP > .12 && o.tkK === 'rock') C.spawn(o.x, o.y, o.z, f.x * av * .4, 1.1, f.z * av * .4, Math.round(1 + o.tkP * 4 * P), MTL.gravel.clod, 1.8);
    C.update(dt, A.light(W), A.vh(), A.fov());
  }

  return { A, farMat, nearMat, build, near, at, rel, relT, refine, natW, NAT, rockH, addRocks, groundMat, farTrails, frame, stones, crossRoots, fx, tn, strawAt, gravAt, feat, fade, curv, rockyAt, run, strip, LIFT, dbg: { CH, TRU, isOn: () => !!IX }, off() { IX = RIX = NB = null; CH.clear(); } };
};
