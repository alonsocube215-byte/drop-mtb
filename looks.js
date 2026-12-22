/* המראה של הרוכבים: מי האדם, מה הוא לובש ואיזה ציוד יש עליו.
   קוד מראה (מחרוזת קצרה) = הבחירות של השחקן. הוא נשמר בדפדפן ועובר לחברים פעם אחת, בלי תעבורה נוספת.
   mtb/road/city = מראות אקראיים קבועים לפי מספר, לרוכבים שבעיר. */
export default function (A) {
  const HU = () => A.HU, LK = {}, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const rng = s => { s = (Math.abs(s | 0) % 2147483646) + 1; for (let i = 0; i < 4; i++) s = (s * 16807) % 2147483647; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  LK.rng = rng;
  const SKIN = ['#d6ae93', '#cda084', '#c29273', '#b58262', '#a9754f', '#96643f', '#7a4e34', '#57372a'], HAIR = ['#120d0a', '#24180f', '#3d2a1a', '#54391f', '#7a5532', '#8c6a3f', '#6a2f18', '#8f8b84'];
  const JER = ['#c8552c', '#2f6f9f', '#6d7a34', '#7a3a66', '#3b3f46', '#c2952f', '#2f7d5c', '#1f2f52', '#a32632', '#8d9196', '#5a4a3c', '#1c1d20', '#b8632a', '#3f8a93', '#b9b4a6'];
  const HEL = ['#b9b8b2', '#17181a', '#5d6b53', '#7a2f2a', '#33506b', '#b98a2c', '#7f858a', '#b45a2a', '#2f7d5c', '#a3266a'], PAN = ['#1d2024', '#3a3e44', '#3b3a33', '#4c5040', '#2a3644', '#5a5245', '#6b6f73', '#5b2626'], GLO = ['#18181b', '#4a4d52', '#7a2f2a', '#2c4a66', '#5d6b3a', '#8f8d86', '#a8621f'];
  const SHO = [['#1d1e20', '#7d7a70'], ['#2a2c30', '#17181a'], ['#5a4a38', '#1d1a17'], ['#7a7f85', '#b0afa9'], ['#5c2a28', '#a9a8a2'], ['#2c4460', '#b2b1ab'], ['#b2b1ab', '#8d8f8e']], LENS = ['#7a3a08', '#123a5a', '#2a2d30', '#6a1030', '#20502c', '#7f868c'];
  const HSM = ['hair_short01', 'hair_short02', 'hair_short03', 'hair_short04', 'buzz', 'curls', 'hair_ponytail01', 'hair_bob01', 'hair_long01', 'none'];
  LK.PAL = { SKIN, HAIR, JER, HEL, PAN, GLO, SHO, LENS };

  /* ---------- קוד המראה של השחקן ---------- */
  /* כל שדה = תו אחד. הסדר קבוע: שדה חדש נוסף רק בסוף, כדי שקודים ישנים ימשיכו לעבוד */
  const F = LK.F = [
    { k: 'b', n: 'גוף', o: ['גבר', 'אישה'] }, { k: 's', n: 'צבע עור', c: SKIN, d: 2 }, { k: 'h', n: 'תסרוקת', o: ['קצר מוברש', 'קצר', 'קצר מלא', 'גלי', 'קצוץ', 'אפרו', 'קוקו', 'קארה', 'ארוך', 'קירח'], d: 1 }, { k: 'c', n: 'צבע שיער', c: HAIR, d: 1 }, { k: 'd', n: 'זקן', o: ['בלי', 'זיפים', 'זקן', 'שפם'] },
    { k: 'k', n: 'קסדה', o: ['פול-פייס', 'טרייל', 'כביש'] }, { k: 'K', n: 'עיצוב קסדה', o: ['דו-גוני', 'חצוי', 'פס מרכזי', 'הסוואה'] }, { k: 'q', n: 'צבע קסדה', c: HEL }, { k: 'e', n: 'עיניים', o: ['גוגלס', 'משקפי רכיבה', 'משקפי ראייה', 'בלי'] }, { k: 'l', n: 'עדשה', c: LENS },
    { k: 't', n: 'חולצה', o: ['ג׳רזי ארוך', 'חולצה קצרה', 'לייקרה'] }, { k: 'T', n: 'הדפס', o: ['אלכסון', 'דהייה', 'פס חזה', 'כתפיים', 'הסוואה', 'צדדים', 'פסים', 'חלק'] }, { k: 'p', n: 'מכנסיים', o: ['ארוכים', 'קצרים', 'לייקרה'] }, { k: 'P', n: 'צבע מכנסיים', c: PAN }, { k: 'n', n: 'מגני ברכיים', o: ['בלי', 'עם'] }, { k: 'm', n: 'מגני מרפקים', o: ['בלי', 'עם'] },
    { k: 'g', n: 'כפפות', c: GLO }, { k: 'f', n: 'נעליים', o: ['פלאט', 'קליט', 'ספורט', 'שטח'] }, { k: 'F', n: 'צבע נעליים', c: SHO.map(q => q[0]) }, { k: 'a', n: 'על הגב', o: ['תיק מים', 'מגן גב', 'בלי'] }];
  LK.CODE = /^a[0-9a-z]{4,40}$/;
  const DEF = LK.DEF = Object.fromEntries(F.map(f => [f.k, f.d || 0]));
  const len = f => (f.c || f.o).length;
  LK.parse = code => { const v = { ...DEF }; if (typeof code !== 'string' || !LK.CODE.test(code)) return v; F.forEach((f, i) => { const n = parseInt(code[i + 1], 36); if (Number.isFinite(n) && n < len(f)) v[f.k] = n; }); return v; };
  LK.code = v => { const c = 'a' + F.map(f => clamp(v[f.k] | 0, 0, len(f) - 1).toString(36)).join(''); return F.every(f => (v[f.k] | 0) === (f.d || 0)) ? '' : c; };
  /* ערכים → תיאור למנוע הדמויות. jc = צבע החולצה שהשחקן בחר */
  LK.look = (v, jc) => { const full = v.k === 0, hs = HSM[v.h], fem = v.b === 1;
    return { jc, fem, skin: SKIN[v.s], sl: fem ? 3 : v.s > 5 ? 5 : 0, hair: HAIR[v.c], hs, stub: v.d === 1 ? 90 : 0, beard: v.d === 2 ? 1 : 0, stache: v.d === 3 ? 1 : 0, helmet: ['full', 'trail', 'road'][v.k], hd: full ? v.K : [0, 1, 2, 4][v.K], h1: HEL[v.q], eye: [full ? 'goggles' : 'shades', 'shades', 'specs', ''][v.e], lens: LENS[v.l], top: ['jersey', 'tee', 'lycra'][v.t], jd: [1, 2, 3, 4, 5, 6, 7, 0][v.T], bot: ['pants', 'shorts', 'lycra'][v.p], p1: PAN[v.P], pd: 1, knee: v.n, elbow: v.m, glove: GLO[v.g], shoe: v.f, s1: SHO[v.F][0], s2: SHO[v.F][1], pack: v.a === 0 ? 1 : 0, spine: v.a === 1 ? 1 : 0 }; };
  LK.decode = (code, jc) => LK.look(LK.parse(code), jc);

  /* ---------- רוכבים בעיר: כל מספר הוא אדם קבוע ---------- */
  const base = (R, fw) => { const pk = a => a[R() * a.length | 0], fem = R() < fw, s = Math.min(7, Math.pow(R(), 1.2) * 7.4 | 0), old = R() < .16, dark = s > 5, b = R(), fat = clamp((R() - .55) * .7, 0, .35), k = fem ? { fS: .1, fN: R() * .3, fW: fat, f: 0 } : { mS: .1, mM: R() * .45, mW: fat, mN: R() * .25, m: 0 }; const t = Object.values(k).reduce((a, c) => a + c, 0); k[fem ? 'f' : 'm'] = Math.max(0, 1 - t); if (k.m !== undefined) delete k.m; if (k.f === 0) delete k.f;
    return { fem, skin: SKIN[s], sl: fem ? 3 : dark ? 5 : old ? 2 : pk([0, 1]), hair: old ? '#8f8b84' : dark ? HAIR[0] : pk(HAIR.slice(0, 5)), hs: fem ? pk(['hair_ponytail01', 'hair_ponytail01', 'hair_bob01', 'hair_long01']) : dark ? pk(['buzz', 'curls']) : pk(['hair_short01', 'hair_short02', 'hair_short03', 'hair_short04', 'buzz']), beard: !fem && b < .3 ? 1 : 0, stub: !fem && b < .75 ? 50 + R() * 60 | 0 : 0, body: k, face: HU().faceOf(R, 1, { old }), sty: 1 + R() * 9999 | 0 }; };
  /* רוכב הרים: פול-פייס או טרייל, ג'רזי רחב, מגנים, תיק */
  LK.mtb = (seed, jc) => { const R = rng(seed * 7919 + 17), pk = a => a[R() * a.length | 0], b = base(R, .24), full = R() < .55, sh = R() < .7, top = full || R() < .8 ? 'jersey' : 'tee', c = jc || pk(JER), h = pk(HEL), bag = R();
    return { ...b, jc: c, j2: R() < .5 ? pk(['#17181a', '#26303c', '#3a3d36', '#b0afa8']) : undefined, helmet: full ? 'full' : 'trail', hd: full ? pk([0, 0, 1, 2, 3]) : pk([0, 0, 1, 2, 4]), h1: h, h2: R() < .5 ? c : pk(['#17181a', '#b9b8b2', c]), eye: full ? 'goggles' : pk(['shades', 'shades', 'shades', 'shades', '', 'specs']), lens: pk(LENS), top, jd: pk([1, 2, 3, 4, 5, 6, 7, 0, 2, 4]), bot: sh && !full ? 'shorts' : 'pants', p1: pk(PAN), p2: R() < .4 ? c : pk(['#7d7f80', '#17181a']), pd: pk([1, 1, 3, 0]) || 3, knee: sh && !full && R() < .62 ? 1 : 0, elbow: R() < .22 ? 1 : 0, pack: bag < .5 ? 1 : 0, spine: bag > .86 && full ? 1 : 0, k1: pk(['#17181b', '#26303c', '#3a4033', '#4a2a24']), k2: R() < .5 ? c : pk(['#6d6f70', '#8a5a24', '#2f5b7a']), glove: pk(GLO), shoe: pk([0, 3, 2, 0]), s1: pk(SHO)[0], s2: pk(SHO)[1], hand: 'brake' }; };
  /* רוכב כביש: לייקרה צמודה, קסדה מאווררת, משקפי ספורט, גרביים גבוהים */
  LK.road = seed => { const R = rng(seed * 6007 + 91), pk = a => a[R() * a.length | 0], b = base(R, .25), T = pk([['#a32632', '#17181a'], ['#1f2f52', '#b0afa8'], ['#17181a', '#c2552a'], ['#b0afa8', '#1f5f8a'], ['#2f7d5c', '#17181a'], ['#c2952f', '#1c2a44'], ['#6a2f5c', '#b0a8ac'], ['#3f8a93', '#17181a']]);
    return { ...b, body: { ...b.body, mW: 0, fW: 0, ...(b.fem ? { fN: .3 } : { mN: .3 }) }, jc: T[0], j1: T[0], j2: T[1], helmet: 'road', hd: pk([0, 1, 2]), h1: pk(['#b9b8b2', '#17181a', '#b9b8b2', T[0]]), h2: T[1], eye: R() < .88 ? 'shades' : '', lens: pk(LENS), gs: pk(['#141416', '#b0afa8', T[0]]), top: 'lycra', jd: pk([1, 2, 3, 4, 6, 7]), bot: 'lycra', p1: '#141518', p2: T[0], pd: pk([1, 1, 0]), pack: 0, glove: pk(['#18181b', '#b0afa8', '#18181b']), shoe: 1, s1: pk(['#b2b1ab', '#1b1c1e', '#7a2f2a']), s2: '#1b1c1e', hand: 'hoods' }; };
  /* אופני כביש (רק לרוכבים שבעיר) */
  LK.roadBike = i => ({ ...A.BIKES.find(b => b.id === 'talon'), id: 'road' + i, name: 'Road', brand: '', model: '', road: 1, slim: 1, full: false, matte: i % 2 === 0, forkName: '', ...[{ col: '#17181b', col2: '#7a2f2a', fork: '#17181b', decal: '#8f9396' }, { col: '#a9aaa6', col2: '#1f2f52', fork: '#17181b', decal: '#17181b' }, { col: '#1f3f66', col2: '#b0afa8', fork: '#1f3f66', decal: '#b0afa8' }, { col: '#7a1f22', col2: '#17181b', fork: '#17181b', decal: '#b0afa8' }][i % 4] });
  /* ציוד מלא: קסדה מלאה, גוגלס, כפפות, שרוולים ומכנסיים ארוכים */
  LK.full = (seed, jc) => { const R = rng(seed * 4801 + 55), pk = a => a[R() * a.length | 0], c = jc || pk(JER), l = LK.mtb(seed + 311, c); return { ...l, helmet: 'full', hd: pk([0, 0, 1, 2, 3]), eye: 'goggles', top: 'jersey', bot: 'pants', pd: pk([1, 1, 3]), knee: 0, hand: 'brake' }; };

  /* ---------- אדם לפי תיאור מפורש (דמויות הסיפור) ---------- */
  LK.spec = o => { const H = HU(), P = [], add = (a, c1, c2, q) => P.push({ a, c1: H.lin(c1), c2: H.lin(c2 || c1), ...q }), hair = o.hair || HAIR[0], dark = o.skin === SKIN[6] || o.skin === SKIN[7], bald = !o.hs || o.hs === 'none', hat = o.hat || null;
    add('body', o.skin, hair, { l: o.sl ?? (o.fem ? 3 : 0), de: (o.stub || 0) + (bald ? 0 : 128) }); add('eyes', o.iris || (dark ? '#24130a' : '#3a2110')); add('brow' + (o.brow ?? (o.fem ? 1 : 0)), H.mul(hair, .9), null, { min: 1 }); add('lash', '#050404', null, { min: 0 }); add('teeth', '#ffffff', null, { min: 0 });
    for (const [a, c1, c2, q] of o.wear) add(a, c1, c2, q); if (o.hs === 'buzz') add('buzz', hair); else if (o.hs === 'curls') add('curls', hair, null, { de: 9 }); else if (!bald) add(o.hs, hair, H.mul(hair, o.hl || 2)); if (o.beard) add('beard', H.mul(hair, .8)); if (o.stache) add('stache', H.mul(hair, .8)); if (o.specs) add(o.specs, o.sc || '#0c0c0d', '#111214'); if (o.cap) add('cap', o.cap);
    return { k: o.k, f: o.f || {}, hand: 'relax', hat: o.cap ? 'cap' : hat, parts: P, h: o.h || 1, fem: !!o.fem, old: !!o.old, kid: !!o.kid }; };
  return LK;
}
