# Analiza una pieza y la cierra en bucle: quita el principio y el final apagados y funde la cola con la cabeza.
import sys, subprocess, json, numpy as np
SR = 44100
def load(p): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True,check=True).stdout,np.float32).reshape(-1,2).astype(np.float64)
def rms(x, w): n=len(x)//w; return np.sqrt((x[:n*w]**2).reshape(n,-1).mean(1)+1e-12)
def close(x, fade=8.0):
    e = rms(x, SR); smooth = np.convolve(e, np.ones(5)/5, 'same'); ref = np.median(smooth); ok = np.where(smooth > ref*0.6)[0]
    a, b = int(ok[0])*SR, min(len(x), (int(ok[-1])+1)*SR); y = x[a:b]; f = int(fade*SR); n = len(y)-f
    p = np.linspace(0, np.pi/2, f)[:,None]; out = y[:n].copy(); out[:f] = y[:f]*np.sin(p) + y[n:]*np.cos(p)
    return out, a/SR, b/SR
if __name__ == '__main__':
    src, dst = sys.argv[1:3]; x = load(src); y, a, b = close(x)
    e = 20*np.log10(rms(x, SR*10)); print(src, 'dura %.1f s; nivel cada 10 s:' % (len(x)/SR), ' '.join('%.0f'%v for v in e))
    g = 10**(-22/20)/np.sqrt((y**2).mean()); g = min(g, 0.8/np.abs(y).max()); y *= g
    j = np.abs(np.diff(np.vstack([y[-2000:], y[:2000]]).mean(1))); seam = np.abs(y[0]-y[-1]).max(); typ = np.abs(np.diff(y,axis=0)).max()
    print('  usado %.0f-%.0f s, bucle %.1f s, costura %.5f (paso maximo normal %.5f), nivel %.1f dB' % (a,b,len(y)/SR,seam,typ,20*np.log10(np.sqrt((y**2).mean()))))
    ext = np.vstack([y, y[:SR*2]]).astype(np.float32) # 2 s de sobra: el reproductor repite entre 1 y 1+L y no nota el relleno del MP3
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ac','2','-ar',str(SR),'-i','-','-c:a','libmp3lame','-b:a','160k',dst],input=ext.tobytes(),check=True)
    json.dump({'loop': len(y)/SR}, open(dst+'.json','w'))
