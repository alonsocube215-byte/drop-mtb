/* אירועי עולם דינמיים – ליבה משותפת ללקוח (index.html → events.js) ולשרת (WorldRoom.ts).
   הקובץ נטען בשני המקומות: בשרת עם require, בדפדפן עם fetch + Function. בלי תלויות.
   הוספת סוג פעילות חדש = עוד רשומה ב-DEFS (ואם צריך, עוד רשימת מקומות ב-SPOTS). */
(function (root, f) { if (typeof module === 'object' && module.exports) module.exports = f(); else root.EVCORE = f() })(typeof self !== 'undefined' ? self : this, function () {
  /* מסלולים מתוך מפת העיר (city.json), במטרים של המשחק. נוצרו פעם אחת בהליכה על גרף הדרכים:
     down = ירידה של 14 מ' ומעלה, flat = מישור, trail = שבילי עפר/מדרגות, cyc = שבילי אופניים, park = שבילים בפארקים */
  const SPOTS = {"down":[[[-1904,813],[-1949,865],[-1997,916],[-1997,986],[-1954,1030],[-1930,1074],[-1991,1104],[-2031,1156],[-2064,1127],[-2014,1112]],[[-1614,1071],[-1682,1055],[-1743,1054],[-1802,1072],[-1798,1133],[-1865,1121],[-1905,1069],[-1944,1089],[-2009,1113],[-2069,1151]],[[-1324,-2009],[-1386,-2033],[-1437,-2074],[-1494,-2100],[-1558,-2126],[-1622,-2134],[-1676,-2093],[-1741,-2080],[-1792,-2033],[-1848,-2006],[-1886,-1983]],[[-2120,511],[-2144,504],[-2170,542],[-2215,553],[-2267,544],[-2293,525],[-2313,485],[-2374,518],[-2434,554],[-2506,604]],[[152,41],[212,76],[258,95],[326,81],[360,31],[402,-25],[443,-82],[466,-139],[406,-175],[350,-217],[310,-263]],[[-1356,-481],[-1360,-551],[-1366,-621],[-1394,-684],[-1359,-695],[-1299,-662],[-1243,-620],[-1208,-593]],[[390,-756],[424,-817],[444,-882],[465,-944],[493,-995],[520,-1057],[527,-1125],[564,-1149],[596,-1190],[605,-1259],[613,-1336]],[[-1251,-247],[-1182,-252],[-1112,-252],[-1042,-254],[-976,-277],[-923,-321],[-888,-382],[-876,-450],[-930,-483],[-995,-510],[-1070,-553]],[[-1729,119],[-1660,126],[-1692,95],[-1749,69],[-1817,52],[-1879,69],[-1944,44],[-2002,5],[-2057,-7],[-2125,-24],[-2173,-57]],[[-965,-1380],[-942,-1424],[-950,-1460],[-1015,-1484],[-1083,-1503],[-1148,-1507],[-1216,-1518],[-1286,-1522],[-1352,-1505],[-1406,-1490],[-1442,-1460]]],"flat":[[[-925,-493],[-996,-523],[-1056,-558],[-1117,-594],[-1177,-630],[-1231,-675],[-1260,-686]],[[-1302,-76],[-1232,-73],[-1162,-72],[-1092,-70],[-1022,-69],[-957,-92],[-907,-140]],[[-81,-97],[-67,-99],[-8,-62],[51,-24],[110,13],[165,47],[223,86]],[[-1676,-1497],[-1710,-1531],[-1767,-1518],[-1835,-1505],[-1904,-1518],[-1961,-1557],[-2008,-1609]],[[26,-285],[-33,-322],[29,-348],[98,-356],[167,-348],[226,-312],[270,-257]],[[-1177,254],[-1173,319],[-1104,305],[-1084,352],[-1106,427]],[[-1776,-118],[-1797,-173],[-1743,-218],[-1755,-271],[-1810,-234],[-1859,-184],[-1863,-126]],[[-88,-823],[-31,-860],[-73,-905],[-138,-879],[-201,-849],[-264,-819],[-328,-791],[-392,-763],[-419,-751]],[[-1668,-1971],[-1608,-1916],[-1562,-1864],[-1525,-1805],[-1465,-1797],[-1395,-1802],[-1327,-1815]],[[-3393,-1221],[-3345,-1196],[-3288,-1225],[-3229,-1260],[-3167,-1289],[-3107,-1325],[-3111,-1389],[-3141,-1446]]],"trail":[[[-176,-1464],[-218,-1489],[-264,-1484],[-309,-1501],[-359,-1499],[-409,-1495],[-457,-1481],[-502,-1461],[-542,-1432],[-561,-1451],[-586,-1460]],[[-1617,1253],[-1640,1273],[-1689,1265],[-1739,1271],[-1787,1260],[-1832,1240],[-1876,1215],[-1921,1193],[-1963,1166],[-2000,1133],[-2026,1091]],[[-2118,828],[-2073,845],[-2087,864],[-2134,878],[-2179,901],[-2210,911],[-2180,874],[-2144,839],[-2123,828]],[[-1411,1181],[-1458,1187],[-1504,1205],[-1552,1217],[-1599,1228],[-1628,1268],[-1675,1265],[-1725,1269],[-1774,1265],[-1820,1246],[-1848,1231]],[[194,-1320],[195,-1367],[206,-1405],[196,-1427],[165,-1463],[134,-1496],[137,-1540]],[[-702,-1696],[-660,-1670],[-615,-1651],[-574,-1650],[-600,-1611],[-642,-1585],[-691,-1591],[-713,-1564],[-686,-1524],[-668,-1477],[-649,-1452]],[[-3503,-2955],[-3519,-2982],[-3544,-3025],[-3568,-3069],[-3613,-3080],[-3652,-3050],[-3685,-3013],[-3718,-2975],[-3751,-2938],[-3784,-2900]],[[-1693,664],[-1685,633],[-1673,584],[-1665,537],[-1676,489],[-1721,470],[-1754,438],[-1777,476],[-1788,521],[-1817,560],[-1850,598]],[[919,-1882],[953,-1903],[989,-1931],[977,-1979],[974,-2029],[978,-2079],[984,-2128],[1003,-2172],[1045,-2197],[1078,-2217],[1084,-2167]],[[-3760,-2606],[-3713,-2591],[-3674,-2562],[-3643,-2524],[-3602,-2497],[-3565,-2464],[-3533,-2426],[-3509,-2382],[-3480,-2342],[-3457,-2298],[-3441,-2271]]],"cyc":[[[-1626,331],[-1674,348],[-1745,385],[-1811,429],[-1876,476],[-1896,493],[-1830,449],[-1765,402]],[[-2177,566],[-2172,645],[-2147,720],[-2080,731],[-2026,672],[-1968,617],[-1920,558],[-1909,612],[-1900,690],[-1862,761],[-1900,823],[-1935,913]],[[624,-51],[586,-77],[515,-114],[445,-151],[377,-194],[321,-250],[280,-319],[258,-395],[257,-475],[275,-553],[311,-624],[309,-663],[283,-694]],[[19,-1407],[93,-1399],[169,-1393],[190,-1451],[179,-1525],[118,-1560],[42,-1578],[-31,-1605],[-99,-1606],[-172,-1574],[-113,-1559],[-75,-1594]],[[557,88],[539,43],[566,-26],[572,-84],[501,-121],[431,-159],[365,-204],[311,-262],[274,-333],[256,-411],[187,-421],[113,-403],[107,-356]],[[-2470,558],[-2397,531],[-2327,492],[-2289,439],[-2316,407],[-2382,432],[-2392,504],[-2458,545],[-2461,509]],[[-983,-1652],[-1061,-1654],[-1138,-1677],[-1214,-1675],[-1288,-1646],[-1349,-1598],[-1403,-1539],[-1453,-1486]],[[-1554,-1548],[-1634,-1486],[-1704,-1448],[-1776,-1415],[-1855,-1405],[-1934,-1415],[-2002,-1452],[-2048,-1518],[-2098,-1580],[-2146,-1639],[-2189,-1591],[-2251,-1614]],[[-2470,545],[-2520,628],[-2550,693],[-2560,769],[-2602,836],[-2648,899],[-2668,972],[-2723,1028],[-2759,1098],[-2733,1168],[-2661,1199],[-2583,1181]],[[19,-1407],[57,-1404],[132,-1395],[192,-1414],[195,-1492],[140,-1539],[77,-1567],[5,-1596],[-40,-1634],[16,-1677],[94,-1657]]],"park":[[[-2938,-2212],[-2921,-2188],[-2958,-2182],[-3003,-2202],[-2962,-2215],[-3005,-2233],[-3035,-2258],[-3065,-2254],[-3018,-2238]],[[-164,302],[-153,256],[-124,216],[-90,197],[-84,148],[-57,106],[-28,66],[-1,51],[-6,19],[-15,-16]],[[-3843,-1131],[-3875,-1100],[-3875,-1050],[-3894,-1039],[-3931,-1073],[-3974,-1097],[-3963,-1129]],[[494,81],[536,61],[541,16],[566,-27],[594,-69],[554,-94],[509,-117],[465,-140],[422,-165],[380,-192],[342,-225],[310,-263]],[[-3304,-2123],[-3336,-2175],[-3366,-2215],[-3407,-2243],[-3444,-2274],[-3466,-2319],[-3495,-2359],[-3518,-2403],[-3547,-2443],[-3581,-2480],[-3623,-2505],[-3656,-2542],[-3687,-2580]],[[-3050,-1392],[-3092,-1417],[-3117,-1459],[-3151,-1492],[-3178,-1535],[-3196,-1581],[-3215,-1626],[-3218,-1676],[-3221,-1725],[-3235,-1773],[-3244,-1820],[-3247,-1868],[-3251,-1923]],[[-3658,-832],[-3679,-860],[-3707,-895],[-3747,-925],[-3789,-948],[-3826,-979],[-3854,-1016],[-3876,-1040],[-3875,-1090],[-3839,-1132]],[[-744,-11],[-731,34],[-747,77],[-780,113],[-818,130],[-818,180],[-833,215],[-856,249]],[[-2386,501],[-2343,472],[-2321,428],[-2336,405],[-2379,430],[-2395,473],[-2402,517]],[[-664,-540],[-659,-504],[-697,-514],[-736,-544],[-778,-570],[-805,-610],[-809,-642],[-798,-608]]],
    /* זירות לתחרויות ניקוד: [x, z, רדיוס, שם] */
    "area":[[-1709,153,40,"פאמפ טרק"],[-120,175,35,"גינת תדהר"],[0,0,28,"רחבת המזרקות"],[49,-158,45,"5 קומות"]]};

  /* הגדרות הפעילויות. rew = [₪, XP, מוניטין] למקום ראשון. dur = שניות. diff = 1–3.
     route: נקודות ביקורת לפי הסדר (any:true = בכל סדר). score: ניקוד טריקים בתוך הזירה. par = זמן יעד (שנ') לנגד השעון */
  const DEFS = {
    downhill:   { name: 'מרוץ דאונהיל', desc: 'ירידה מהירה עם נקודות ביקורת. הראשון למטה מנצח.', kind: 'route', src: 'down', diff: 3, dur: 150, cpR: 14, rew: [260, 180, 8], mp: true, col: '#e8572f' },
    sprint:     { name: 'מרוץ ספרינט', desc: 'ספרינט קצר במישור. גז עד הסוף.', kind: 'route', src: 'flat', diff: 1, dur: 90, cpR: 12, rew: [160, 110, 4], mp: true, col: '#f2c230' },
    freestyle:  { name: 'תחרות פריסטייל', desc: 'דקה וחצי בזירה: פליפים, 360 ווילי. הניקוד הגבוה מנצח.', kind: 'score', src: 'area', diff: 2, dur: 90, target: 2500, rew: [220, 160, 8], mp: true, col: '#b05be0' },
    tricks:     { name: 'אתגר ניקוד טריקים', desc: 'תגיעו ליעד הניקוד בתוך הזירה לפני שהזמן נגמר.', kind: 'score', src: 'area', diff: 1, dur: 60, target: 1500, rew: [160, 120, 5], mp: true, col: '#ff7ac8' },
    checkpoint: { name: 'אתגר נקודות ביקורת', desc: 'לאסוף את כל הנקודות בפארק, בכל סדר שבא לכם.', kind: 'route', src: 'park', any: true, diff: 2, dur: 210, cpR: 10, rew: [200, 140, 6], mp: true, col: '#3fbf7f' },
    technical:  { name: 'שביל טכני', desc: 'שבילי עפר ומדרגות. אסור לפספס נקודה.', kind: 'route', src: 'trail', diff: 3, dur: 220, cpR: 10, rew: [240, 170, 8], mp: true, col: '#a8743a' },
    timetrial:  { name: 'נגד השעון', desc: 'שביל אופניים ארוך. מתחת לזמן היעד = פרס מלא.', kind: 'route', src: 'cyc', diff: 2, dur: 200, cpR: 14, par: 0, rew: [220, 150, 6], mp: true, col: '#2f8de4' },
    /* פעילויות קבוצתיות (רק כשיש 2+ רוכבים בחדר; min = משתתפים לפחות בזינוק). team = לפי חבורה (בלי חבורה = קבוצה של אחד), coop = כולם יחד */
    teamtt:     { name: 'נגד השעון קבוצתי', desc: 'כל חבורה רוכבת יחד. זמן הקבוצה = ממוצע הרוכבים שלה (+30 שנ\' לכל מי שלא סיים).', kind: 'route', src: 'cyc', diff: 2, dur: 220, cpR: 14, team: 1, min: 2, rew: [240, 170, 9], mp: true, col: '#1fb5c9' },
    crewbattle: { name: 'קרב חבורות', desc: 'הנקודות של כל חברי החבורה בזירה מצטברות. החבורה עם הכי הרבה מנצחת.', kind: 'score', src: 'area', diff: 2, dur: 90, target: 4000, team: 1, min: 2, rew: [240, 170, 9], mp: true, col: '#e0457b' },
    explore:    { name: 'סיור קבוצתי', desc: 'כולם יחד: לאסוף את כל הנקודות בפארק. כל נקודה שמישהו אוסף נספרת לכולם.', kind: 'route', src: 'park', any: true, coop: 1, diff: 1, dur: 240, cpR: 12, min: 2, rew: [180, 140, 7], mp: true, col: '#7bc96f' },
  };
  const TYPES = Object.keys(DEFS);
  const OPEN_MS = 90000, RES_MS = 40000, MAX_LIVE = 4, START_R = 25, MAX_P = 12, CD_MS = 10000;

  const routeLen = cp => { let L = 0; for (let i = 1; i < cp.length; i++) L += Math.hypot(cp[i][0] - cp[i - 1][0], cp[i][1] - cp[i - 1][1]); return L };
  const spotOf = (t, i) => SPOTS[DEFS[t].src][i];
  const startOf = (t, i) => { const s = spotOf(t, i); return DEFS[t].kind === 'route' ? s[0] : [s[0], s[1]] };
  /* זמן יעד לנגד השעון: 6.5 מ'/שנ' בממוצע */
  const parOf = (t, i) => DEFS[t].kind === 'route' ? Math.round(routeLen(spotOf(t, i)) / 6.5) : 0;

  /* פרס לפי מקום ואיכות: מקום 1 = 100%, 2 = 70%, 3 = 55%, אחר כך 45% */
  function reward(t, place, quality) {
    const f = [1, .7, .55][place] || .45, q = Math.max(.3, Math.min(1, quality));
    return DEFS[t].rew.map(v => Math.round(v * f * q));
  }

  /* מנהל האירועים: רץ בשרת (לכל החדר) או אצל הלקוח כשאין שרת (שחקן יחיד). אין בו טיימרים – רק tick(now). */
  class Host {
    constructor(o = {}) {
      this.rnd = o.rnd || Math.random; this.ev = new Map(); this.recent = []; this.seq = 0; this.out = []; this.paid = new Set();
      this.tag = (o.tag || Date.now().toString(36)).slice(-6); this.lastSpawn = 0; this.ver = 0; this.np = 1; /* np = רוכבים בחדר (קובע אם יש פעילויות קבוצתיות) */
    }
    pick(now) {
      const busyT = new Set([...this.ev.values()].map(e => e.t)), busyS = new Set([...this.ev.values()].map(e => e.src + e.s));
      const T = TYPES.filter(t => !busyT.has(t) && this.recent[0] !== t && (DEFS[t].min || 1) <= this.np);
      for (let k = 0; k < 20 && T.length; k++) {
        const t = T[Math.floor(this.rnd() * T.length)], L = SPOTS[DEFS[t].src], s = Math.floor(this.rnd() * L.length);
        const key = DEFS[t].src + s;
        if (busyS.has(key) || this.recent.includes(key)) continue;
        this.recent.unshift(t, key); this.recent.length = Math.min(this.recent.length, 14);
        const go = now + OPEN_MS + Math.round(this.rnd() * 30000);
        const e = { id: 'e' + this.tag + (++this.seq), t, s, src: DEFS[t].src, open: now, go, end: go + DEFS[t].dur * 1000, ph: 'open', P: new Map(), res: null, done: 0, rdy: 0 };
        this.ev.set(e.id, e); this.ver++; return e;
      }
      return null;
    }
    /* פעם בשנייה: יצירה, מעבר שלבים, ניקוי. מחזיר true אם הרשימה הציבורית השתנתה */
    tick(now) {
      const v0 = this.ver;
      for (const e of [...this.ev.values()]) {
        const D = DEFS[e.t];
        if (e.ph === 'open') {
          /* כולם כבר בקו הזינוק 5 שנ' (ועברו 25 שנ' מהפתיחה)? לא מחכים לסוף ההרשמה */
          if (e.P.size && now - e.open > 25000 && e.go - now > CD_MS + 1000) {
            const all = [...e.P.values()].every(p => p.near);
            e.rdy = all ? (e.rdy || now) : 0;
            if (all && now - e.rdy > 5000) { e.go = now + CD_MS; e.end = e.go + D.dur * 1000; this.ver++ }
          }
          if (now >= e.go) {
            for (const [id, p] of e.P) if (!p.near) { e.P.delete(id); this.out.push([id, { id: e.id, dns: 1 }]) }
            if (e.P.size < (D.min || 1)) { for (const id of e.P.keys()) this.out.push([id, { id: e.id, cancel: 1 }]); this.ev.delete(e.id); this.ver++; continue } /* לא מספיק רוכבים */
            e.ph = 'live'; this.ver++;
          }
        } else if (e.ph === 'live') {
          const left = [...e.P.values()].some(p => !p.at && !p.dq);
          if (now >= e.end || !left) this.finish(e, now);
        } else if (now - e.done > RES_MS) { this.ev.delete(e.id); this.ver++ }
      }
      const active = [...this.ev.values()].filter(e => e.ph !== 'done').length;
      if (active < MAX_LIVE && now - this.lastSpawn > (active < 2 ? 3000 : 20000)) { this.lastSpawn = now; this.pick(now) }
      return this.ver !== v0;
    }
    finish(e, now) {
      const D = DEFS[e.t], L = [...e.P.entries()].map(([id, p]) => ({ id, p }));
      let rk, tq = null, tpl = null;
      if (D.team) {
        /* קבוצות: route = ממוצע זמנים + 30 שנ' לכל מי שלא סיים; score = סכום */
        const T = new Map(); for (const a of L) { const k = a.p.tm; if (!T.has(k)) T.set(k, { lb: a.p.cn || a.p.nm, m: [] }); T.get(k).m.push(a.p) }
        const ts = [...T.entries()].map(([k, o]) => {
          const fin = o.m.filter(p => p.at && !p.dq);
          const v = D.kind === 'route' ? (fin.length ? fin.reduce((s, p) => s + p.at, 0) / fin.length + 30000 * (o.m.length - fin.length) : 0) : o.m.reduce((s, p) => s + (p.dq ? 0 : p.sc), 0);
          return { k, lb: o.lb, v, n: o.m.length };
        }).filter(o => o.v > 0).sort((a, b) => D.kind === 'route' ? a.v - b.v : b.v - a.v);
        tpl = new Map(ts.map((o, i) => [o.k, i])); tq = new Map(ts.map(o => [o.k, o.v]));
        rk = L.filter(a => tpl.has(a.p.tm)).sort((a, b) => tpl.get(a.p.tm) - tpl.get(b.p.tm));
        e.res = ts.slice(0, 8).map(o => [o.lb + (o.n > 1 ? ' (' + o.n + ')' : ''), Math.round(o.v)]);
      } else if (D.coop) {
        rk = L.filter(a => a.p.at && !a.p.dq && a.p.cp > 0).sort((a, b) => b.p.cp - a.p.cp);
        e.res = rk.slice(0, 8).map(a => [a.p.nm, a.p.cp]);
      } else {
        if (D.kind === 'route') rk = L.filter(a => a.p.at).sort((a, b) => a.p.at - b.p.at);
        else rk = L.filter(a => a.p.sc > 0 && !a.p.dq).sort((a, b) => b.p.sc - a.p.sc);
        e.res = rk.slice(0, 8).map(a => [a.p.nm, D.kind === 'route' ? a.p.at : a.p.sc]);
      }
      const par = parOf(e.t, e.s);
      e.ph = 'done'; e.done = now; this.ver++;
      for (const { id, p } of L) {
        const place = D.team ? (tpl.has(p.tm) ? tpl.get(p.tm) : -1) : D.coop ? (rk.some(a => a.id === id) ? 0 : -1) : rk.findIndex(a => a.id === id);
        let rew = [0, 0, 0];
        if (place >= 0) {
          const q = D.team && D.kind === 'score' ? tq.get(p.tm) / D.target : D.kind === 'score' ? p.sc / D.target : e.t === 'timetrial' ? (p.at / 1000 <= par ? 1 : .5) : 1;
          const k = p.key + ':' + e.id;
          if (!this.paid.has(k)) { this.paid.add(k); rew = reward(e.t, place, q) }
          if (this.paid.size > 5000) this.paid = new Set([...this.paid].slice(-2500));
        }
        /* _k/_n = מפתח ושם לטבלאות בשרת (נמחקים לפני שליחה) */
        this.out.push([id, { id: e.id, t: e.t, s: e.s, place: place >= 0 ? place + 1 : 0, of: D.team ? tpl.size : L.length, v: D.coop ? p.cp : D.kind === 'route' ? p.at || 0 : p.sc, dq: p.dq || 0, rew, res: e.res, par, team: D.team ? 1 : 0, coop: D.coop ? 1 : 0, _k: p.key, _n: p.nm, _c: p.crew || '' }]);
      }
    }
    join(id, key, nm, evId, crew, cn) {
      const e = this.ev.get(evId);
      if (!e || e.ph !== 'open' || e.P.has(id) || e.P.size >= MAX_P) return false;
      for (const o of this.ev.values()) if (o.ph !== 'done' && o.P.has(id)) return false; /* אירוע אחד בכל פעם */
      e.P.set(id, { key: String(key || id), nm: String(nm || 'רוכב').slice(0, 16), cp: 0, got: [], at: 0, sc: 0, dq: 0, near: false, lx: null, lz: 0, lt: 0,
        crew: crew ? String(crew) : '', cn: cn ? String(cn).slice(0, 20) : '', tm: crew ? 'c:' + crew : 'k:' + String(key || id) });
      this.ver++; return true;
    }
    leave(id, evId) { const e = this.ev.get(evId); if (e && e.ph === 'open' && e.P.delete(id)) { this.ver++; return true } return false }
    drop(id) { for (const e of this.ev.values()) if (e.ph === 'open' && e.P.delete(id)) this.ver++ }
    /* מיקום מאומת של שחקן: התקדמות בנקודות ביקורת נקבעת כאן בלבד (לא לפי הלקוח) */
    pose(id, x, z, now) {
      for (const e of this.ev.values()) {
        const p = e.P.get(id); if (!p || e.ph === 'done') continue;
        const D = DEFS[e.t], st = startOf(e.t, e.s);
        if (p.lx !== null && e.ph === 'live' && Math.hypot(x - p.lx, z - p.lz) > 90 && now - p.lt < 3000) p.dq = 1; /* קפיצה = שיגור */
        p.lx = x; p.lz = z; p.lt = now;
        if (e.ph === 'open') { p.near = Math.hypot(x - st[0], z - st[1]) < (D.kind === 'score' ? spotOf(e.t, e.s)[2] : START_R); continue }
        if (p.dq || p.at) continue;
        if (D.kind === 'score') { const a = spotOf(e.t, e.s); p.inA = Math.hypot(x - a[0], z - a[1]) < a[2] + 10; continue }
        const cp = spotOf(e.t, e.s);
        if (D.coop) { /* סיור קבוצתי: נקודה אחת לכולם */
          e.got = e.got || [];
          for (let i = 1; i < cp.length; i++) if (!e.got.includes(i) && Math.hypot(x - cp[i][0], z - cp[i][1]) < D.cpR) { e.got.push(i); p.cp++; this.ver++ }
          if (e.got.length >= cp.length - 1) for (const q of e.P.values()) if (!q.dq && !q.at) q.at = Math.max(1, now - e.go);
          continue;
        }
        if (D.any) {
          for (let i = 1; i < cp.length; i++) if (!p.got.includes(i) && Math.hypot(x - cp[i][0], z - cp[i][1]) < D.cpR) { p.got.push(i); p.cp = p.got.length; this.ver++ }
          if (p.got.length >= cp.length - 1) this.arrive(e, p, now);
        } else {
          const n = cp[p.cp + 1];
          if (n && Math.hypot(x - n[0], z - n[1]) < D.cpR) { p.cp++; this.ver++; if (p.cp >= cp.length - 1) this.arrive(e, p, now) }
        }
      }
    }
    arrive(e, p, now) {
      const t = now - e.go, min = routeLen(spotOf(e.t, e.s)) / 30 * 1000; /* מהר מ-30 מ'/שנ' בממוצע = לא אמין */
      if (t < min) p.dq = 1; else p.at = t;
      this.ver++;
    }
    /* נקודות טריקים: רק בתוך הזירה, ובקצב סביר */
    pts(id, v, now) {
      v = Number(v); if (!Number.isFinite(v) || v <= 0) return;
      for (const e of this.ev.values()) {
        const p = e.P.get(id); if (!p || e.ph !== 'live' || DEFS[e.t].kind !== 'score' || !p.inA || p.dq) continue;
        const cap = 600 + (now - e.go) / 1000 * 220;
        p.sc = Math.min(cap, p.sc + Math.min(v, 2500)); this.ver++;
      }
    }
    flush() { const o = this.out; this.out = []; return o }
    /* הרשימה הציבורית (קטנה): בלי מיקומים של שחקנים */
    list(now) {
      return { now, ev: [...this.ev.values()].map(e => ({ id: e.id, t: e.t, s: e.s, ph: e.ph, go: e.go, end: e.end, done: e.done,
        p: [...e.P.entries()].map(([id, p]) => [id, p.nm, p.cp, p.at || 0, Math.round(p.sc), p.dq, p.cn || '']), res: e.res, g: e.got ? e.got.length : undefined })) };
    }
  }
  return { SPOTS, DEFS, TYPES, Host, routeLen, spotOf, startOf, parOf, reward, CD_MS, START_R };
});
