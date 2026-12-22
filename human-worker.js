/* בונה רשתות מפורטות של דמויות ומפענח את הטקסטורות ברקע, כדי שהמשחק לא ייתקע */
import { humanCore } from './human-core.js';
let H = null;
async function tex(d) {
  const N = d.tex, K = d.L.length, out = new Uint8Array(N * N * 4 * K), cv = new OffscreenCanvas(N, N * 2), x = cv.getContext('2d', { willReadFrequently: true });
  const im = async n => createImageBitmap(await (await fetch(d.base + n + '.webp')).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  await Promise.all(d.L.map(async (n, l) => { const [a, b] = await Promise.all([im(n + '_c'), im(n + '_n')]); x.drawImage(a, 0, 0, N, N * 2); const A = x.getImageData(0, 0, N, N * 2).data; x.drawImage(b, 0, 0, N, N); const B = x.getImageData(0, 0, N, N).data, o = l * N * N * 4, M = N * N * 4; for (let i = 0; i < M; i += 4) { out[o + i] = A[i]; out[o + i + 1] = A[M + i]; out[o + i + 2] = B[i]; out[o + i + 3] = B[i + 1]; } }));
  postMessage({ tex: out, n: N }, [out.buffer]);
}
onmessage = e => { const d = e.data; if (d.bin) { H = humanCore(d.bin); return; } if (d.tex) { tex(d).catch(x => postMessage({ texErr: String(x) })); return; } try { const g = H.build(d.s, d.lod); postMessage({ id: d.id, g }, [g.pos.buffer, g.nor.buffer, g.uv.buffer, g.aA.buffer, g.c1.buffer, g.c2.buffer, g.aL.buffer, g.si.buffer, g.sw.buffer, g.ix.buffer]); } catch (x) { postMessage({ id: d.id, err: String(x) }); } };
