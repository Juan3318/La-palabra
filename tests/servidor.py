# Sirve la app con las cabeceras de _headers (las de /*), como Cloudflare
import http.server,sys,re
cab=[l.strip().split(': ',1) for l in open('_headers') if re.match(r'  (Content-Security-Policy|X-Content|Referrer|Permissions)',l)]
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        for k,v in cab: self.send_header(k,v)
        super().end_headers()
    def log_message(self,*a): pass
http.server.ThreadingHTTPServer(('',int(sys.argv[1])),H).serve_forever()
