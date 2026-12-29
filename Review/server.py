import sys, threading, webbrowser, json, urllib.request
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

root = Path(__file__).resolve().parent
sys.path.insert(0, str(root/'lib'))
from redact import download, export
host = '127.0.0.1:18764'
url = 'http://' + host
lock = threading.Lock()
engine = None

def read_frame(data):
    global engine
    import cv2, numpy as np
    from rapidocr_onnxruntime import RapidOCR
    if engine is None:
        # RapidOCR uses the short side as a minimum. Avoid upscaling 720p to 2276px wide.
        engine = RapidOCR(intra_op_num_threads=4, inter_op_num_threads=1, det_limit_side_len=960)
    im = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    h,w = im.shape[:2]
    result,_ = engine(im,use_cls=False)
    out = []
    for pts,txt,score in result or []:
        x,y = np.array(pts).T
        out.append([txt,*[round(float(n),5) for n in (min(x)/w,min(y)/h,np.ptp(x)/w,np.ptp(y)/h)]])
    return out

class Local(BaseHTTPRequestHandler):
    def log_message(self,*args): pass

    def send(self,body,mime='application/json',status=200):
        self.send_response(status)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; media-src blob:; object-src 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get('Host')!=host: return self.send_error(403)
        if self.path=='/health': return self.send(b'review-ok','text/plain')
        if self.path=='/favicon.ico': return self.send(b'', 'image/x-icon', 204)
        if self.path.startswith('/download/'):
            return download(self,self.path[10:])
        mime={'/':'text/html; charset=utf-8','/app.js':'text/javascript; charset=utf-8',
              '/redact.js':'text/javascript; charset=utf-8','/demo.mp4':'video/mp4'}.get(self.path)
        if not mime: return self.send_error(404)
        self.send((root/(self.path[1:] or 'index.html')).read_bytes(),mime)

    def do_POST(self):
        if self.path=='/redact' and self.headers.get('Host')==host and self.headers.get('Origin')==url and self.headers.get('Content-Type')=='application/octet-stream':
            return export(self)
        if self.path!='/ocr' or self.headers.get('Host')!=host or self.headers.get('Origin')!=url or self.headers.get('Content-Type')!='image/jpeg':
            return self.send_error(403)
        size=int(self.headers.get('Content-Length',0))
        if not 0<size<=16000000: return self.send_error(413)
        data=self.rfile.read(size)
        try:
            with lock: rows=read_frame(data)
        except Exception as exc:
            print(type(exc).__name__,flush=True)
            return self.send(b'[]',status=500)
        self.send(json.dumps(rows).encode())

if __name__=='__main__':
    try: server=ThreadingHTTPServer(('127.0.0.1',18764),Local)
    except OSError:
        with urllib.request.urlopen(url+'/health',timeout=2) as r:
            if r.read()!=b'review-ok': raise
        webbrowser.open(url)
    else:
        print(url,'  Keep this window open. Ctrl+C to stop.',flush=True)
        if '--silent' not in sys.argv: webbrowser.open(url)
        server.serve_forever()
