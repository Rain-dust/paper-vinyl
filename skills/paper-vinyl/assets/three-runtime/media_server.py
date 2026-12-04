"""Local static-file server with range support for seeking the soundtrack."""
import http.server,re
from pathlib import Path
class MediaHandler(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        self.remaining=None
        field=self.headers.get('Range')
        file=Path(self.translate_path(self.path))
        if not field or not file.is_file():
            return super().send_head()
        match=re.fullmatch(r'bytes=(\d*)-(\d*)',field.strip())
        size=file.stat().st_size
        if not match or not (match[1] or match[2]):
            return super().send_head()
        first=max(0,size-int(match[2])) if not match[1] else int(match[1])
        last=min(size-1,int(match[2])) if match[1] and match[2] else size-1
        if first>last or first>=size:
            self.send_response(416);self.send_header('Content-Range',f'bytes */{size}');self.end_headers();return None
        handle=file.open('rb');handle.seek(first);self.remaining=last-first+1
        self.send_response(206);self.send_header('Content-Type',self.guess_type(str(file)))
        self.send_header('Content-Range',f'bytes {first}-{last}/{size}')
        self.send_header('Content-Length',str(self.remaining));self.end_headers();return handle
    def end_headers(self):
        self.send_header('Accept-Ranges','bytes');super().end_headers()
    def copyfile(self,source,output):
        try:
            if self.remaining is None:return super().copyfile(source,output)
            while self.remaining:
                chunk=source.read(min(128*1024,self.remaining))
                if not chunk:break
                output.write(chunk);self.remaining-=len(chunk)
        except (BrokenPipeError,ConnectionResetError,ConnectionAbortedError):
            pass
