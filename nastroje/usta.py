#!/usr/bin/env python3
"""Spočítá pohyb úst z nahrávek: hlasy/*.mp3 -> hlasy/usta.json (15 hodnot za vteřinu, 0-9).
Bere v úvahu okolní hlasitost, takže se pusa otevírá i v tichých pasážích. Spustit ve složce hry."""
import json,subprocess,numpy as np
ids=json.load(open('hlasy/seznam.json'));out={}
for k in ids:
    a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'hlasy/{k}.mp3','-af','highpass=f=120','-ac','1','-ar','15000','-f','f32le','-'],capture_output=True).stdout,np.float32)
    n=int(np.ceil(len(a)/1000));r=np.sqrt((np.pad(a,(0,n*1000-len(a))).reshape(n,1000)**2).mean(1));g=r/max(1e-6,np.percentile(r,95))
    loc=np.array([max(.22,g[max(0,i-5):i+6].max()) for i in range(n)]);x=np.clip((g/loc-.16)/.8,0,1)**.8;x[g<.05]=0
    out[k]=''.join(str(int(round(v*9))) for v in x)
json.dump(out,open('hlasy/usta.json','w'),separators=(',',':'))
