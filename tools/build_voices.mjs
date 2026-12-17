/* קריינות: node tools/build_voices.mjs – מקליט לקבצים (בלי להשמיע) את השורות החדשות ב-story-data.js.
   קול: Microsoft Asaf (he-IL, של Windows) → ffmpeg rubberband, עם גובה ותיבת תהודה אחרת לכל דמות. */
import { allLines, CHARS, vid } from '../story-data.js';
import { existsSync, mkdirSync, writeFileSync, rmSync, readdirSync } from 'fs';
import { execFileSync, spawnSync } from 'child_process';
import { tmpdir } from 'os'; import { join } from 'path';
const root = new URL('..', import.meta.url), out = decodeURIComponent(new URL('voice/', root).pathname).replace(/^\/([A-Z]:)/i, '$1'); mkdirSync(out, { recursive: true });
const L = [...new Map(allLines().map(l => [vid(...l), l])).entries()], keep = new Set(L.map(([i]) => i + '.mp3'));
for (const f of readdirSync(out)) if (f.endsWith('.mp3') && !keep.has(f)) rmSync(join(out, f));
const todo = L.filter(([i]) => !existsSync(join(out, i + '.mp3'))); console.log(L.length + ' lines, ' + todo.length + ' to record'); if (!todo.length) process.exit();
const tmp = join(tmpdir(), 'drop-voice'); mkdirSync(tmp, { recursive: true });
writeFileSync(join(tmp, 'l.json'), '﻿' + JSON.stringify(todo.map(([i, l]) => ({ i, t: l[1], r: CHARS[l[0]].voice.r }))), 'utf8');
writeFileSync(join(tmp, 'v.ps1'), `Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$m=([System.WindowsRuntimeSystemExtensions].GetMethods()|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'})[0].MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
$s=New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$s.Voice=[Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices|?{$_.Language -eq 'he-IL'}|select -First 1
$J=[IO.File]::ReadAllText('${tmp.replace(/\\/g, '/')}/l.json')|ConvertFrom-Json
foreach($q in $J){$s.Options.SpeakingRate=$q.r;$k=$m.Invoke($null,@($s.SynthesizeTextToStreamAsync($q.t)));$k.Wait()|Out-Null;$a=[System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($k.Result);$f=[IO.File]::Create('${tmp.replace(/\\/g, '/')}/'+$q.i+'.wav');$a.CopyTo($f);$f.Close()}`);
execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(tmp, 'v.ps1')], { stdio: 'inherit' });
let n = 0; for (const [i, l] of todo) { const v = CHARS[l[0]].voice, p = 2 ** (v.st / 12);
  /* f: שינוי התיבה דרך קצב הדגימה, ואז תיקון הגובה (בשמירת התיבה) והאורך */
  const af = `aresample=44100,asetrate=${Math.round(44100 * v.f)},aresample=44100,rubberband=pitch=${(p / v.f).toFixed(4)}:tempo=${(1 / v.f).toFixed(4)}:formant=preserved,silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,highpass=f=70,acompressor=threshold=-20dB:ratio=3:makeup=2,loudnorm=I=-16:TP=-1.5,aresample=44100`;
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', join(tmp, i + '.wav'), '-af', af, '-ac', '1', '-b:a', '56k', join(out, i + '.mp3')], { encoding: 'utf8' }); if (r.status) console.log(i, r.stderr); else n++; }
console.log(n + ' recorded'); rmSync(tmp, { recursive: true, force: true });
