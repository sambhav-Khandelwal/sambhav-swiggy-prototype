import { createServer } from 'node:http';
import { stat, readFile } from 'node:fs/promises';
import { dirname, resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=dirname(fileURLToPath(import.meta.url));
const types = { '.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8','.png':'image/png','.svg':'image/svg+xml' };
const flag = name => { const index=process.argv.indexOf(name,2); return index===-1?undefined:process.argv[index+1]; };
const port=Number(flag('--port') ?? process.env.PORT ?? 4173);
const host=flag('--host') ?? '127.0.0.1';
createServer(async (req,res) => {
  try {
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
    const path = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const relative = path.replace(/^\/+/, '').replace(/\/$/,'');
    const requested = resolve(root, relative || 'index.html');
    if (!requested.startsWith(root+sep) || relative.split('/').some(part=>part.startsWith('.'))) { res.writeHead(403).end(); return; }
    let file = requested;
    if ((await stat(requested)).isDirectory()) file=resolve(requested,'index.html');
    const mime = types[extname(file)];
    if (!mime) { res.writeHead(404).end(); return; }
    const bytes=await readFile(file);
    res.writeHead(200,{'Content-Type':mime,'Content-Length':bytes.length,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'}).end(req.method==='HEAD'?undefined:bytes);
  } catch {
    res.writeHead(404,{'Content-Type':'text/plain'}).end('Page unavailable');
  }
}).listen(port,host,()=>console.log(`DemandDrop listening on http://localhost:${port}`));
