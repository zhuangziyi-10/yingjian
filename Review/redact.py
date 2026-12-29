"""Local export. Only numeric rectangles and a temporary copy of the video cross loopback."""
import json
import math
from pathlib import Path
import secrets
import shutil
import subprocess
import tempfile
import threading

import imageio_ffmpeg

_exports = {}
_lock = threading.Lock()
_slots = threading.BoundedSemaphore(1)


def graph(boxes):
    if not isinstance(boxes, list) or not 1 <= len(boxes) <= 1500:
        raise ValueError('请选中至少一处。单次最多支持 1500 个遮挡框。')
    ops = []
    for rect in boxes:
        if (not isinstance(rect, list) or len(rect) != 6 or
                not all(type(n) in (int, float) and math.isfinite(n) for n in rect)):
            raise ValueError('遮挡框无效，请重新选择。')
        a,b,x,y,r,d = rect
        if not (0 <= a < b and 0 <= x < r <= 1 and 0 <= y < d <= 1):
            raise ValueError('时间范围或遮挡框超出视频边界。')
        # Round outwards, including the last pixel. Expressions use post-rotation dimensions.
        ops.append(f"drawbox=x=floor(iw*{x:.9f}):y=floor(ih*{y:.9f}):"
                   f"w=ceil(iw*{r:.9f})-floor(iw*{x:.9f}):h=ceil(ih*{d:.9f})-floor(ih*{y:.9f}):"
                   f"color=black:t=fill:enable='gte(t,{a:.6f})*lt(t,{b:.6f})'")
    ops.append('pad=ceil(iw/2)*2:ceil(ih/2)*2')
    return ','.join(ops)


def encode(folder, keep_audio, report):
    args = [imageio_ffmpeg.get_ffmpeg_exe(), '-hide_banner', '-nostdin', '-loglevel', 'error',
            '-progress', 'pipe:1', '-nostats', '-protocol_whitelist', 'file',
            '-f', 'mov', '-enable_drefs', '0', '-use_absolute_path', '0', '-i', 'source.mp4',
            '-map', '0:V:0', '-map_metadata', '-1', '-map_metadata:s', '-1', '-map_chapters', '-1',
            '-/filter:v', 'boxes.txt', '-c:v', 'libx264', '-preset', 'veryfast',
            '-crf', '18', '-pix_fmt', 'yuv420p', '-fps_mode:v', 'passthrough', '-threads:v', '4']
    if keep_audio:
        args += ['-map', '0:a:0?', '-c:a', 'aac', '-b:a', '192k']
    else:
        args += ['-an']
    with subprocess.Popen(args + ['-movflags', '+faststart', 'result.mp4'], cwd=folder,
                          stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                          creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0)) as proc:
        try:
            for line in proc.stdout:
                if line.startswith(b'out_time_us='):
                    v = line.split(b'=')[1].strip()
                    if v.isdigit():
                        report(seconds=int(v)/1000000)
            if proc.wait() or not (folder/'result.mp4').stat().st_size:
                raise ValueError('编码失败，请检查剩余空间，或使用普通 H.264 MP4 重试。')
        finally:
            if proc.poll() is None:
                proc.kill()
                proc.wait()


def expire(token):
    with _lock:
        temp = _exports.pop(token, None)
    if temp:
        temp.cleanup()


def download(handler, token):
    with _lock:
        temp = _exports.pop(token, None)
    if not temp:
        return handler.send_error(404)
    try:
        path = Path(temp.name)/'result.mp4'
        with path.open('rb') as video:
            handler.send_response(200)
            handler.send_header('Content-Type','video/mp4')
            handler.send_header('Content-Disposition','attachment')
            handler.send_header('Content-Length',str(path.stat().st_size))
            handler.send_header('Cache-Control','no-store')
            handler.send_header('Cross-Origin-Resource-Policy','same-origin')
            handler.end_headers()
            shutil.copyfileobj(video, handler.wfile, length=1024*1024)
    finally:
        temp.cleanup()


def export(handler):
    try:
        size = int(handler.headers.get('Content-Length', '0'))
        prefix = int(handler.headers.get('X-Plan-Bytes', '0'))
        if not 0 < prefix <= 512000 or not prefix < size <= 8*1024**3:
            return handler.send_error(413)
    except ValueError:
        return handler.send_error(400)
    if not _slots.acquire(False):
        return handler.send_error(409)

    def report(**message):
        handler.wfile.write((json.dumps(message)+'\n').encode('ascii'))
        handler.wfile.flush()

    temp = None
    try:
        handler.send_response(200)
        handler.send_header('Content-Type', 'application/x-ndjson')
        handler.send_header('Cache-Control', 'no-store')
        handler.send_header('Connection','close')
        handler.end_headers()
        handler.connection.settimeout(60)
        plan = json.loads(handler.rfile.read(prefix))
        filters = graph(plan['boxes'])
        temp = tempfile.TemporaryDirectory(prefix='yingjian-')
        folder = Path(temp.name)
        (folder/'boxes.txt').write_text(filters, encoding='ascii')
        remaining = size-prefix
        if shutil.disk_usage(folder).free < remaining + 16*1024**2:
            raise ValueError('临时空间不足，请释放磁盘空间后重试。')
        with (folder/'source.mp4').open('wb') as video:
            while remaining:
                data = handler.rfile.read(min(remaining, 1024*1024))
                if not data:
                    raise ConnectionAbortedError()
                video.write(data)
                remaining -= len(data)
        report(seconds=0)
        encode(folder, plan.get('audio') is True, report)
        (folder/'source.mp4').unlink()
        (folder/'boxes.txt').unlink()
        token = secrets.token_urlsafe(24)
        with _lock:
            _exports[token] = temp
        temp = None
        timer = threading.Timer(600, expire, args=(token,))
        timer.daemon = True
        timer.start()
        report(download='/download/'+token)
    except ConnectionError:
        pass
    except ValueError as e:
        report(error=str(e))
    except Exception:
        report(error='无法生成视频，请检查本机临时目录、磁盘空间及视频格式。')
    finally:
        _slots.release()
        if temp:
            temp.cleanup()
