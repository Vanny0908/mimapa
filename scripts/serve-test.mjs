// Servidor exclusivo de pruebas: simula la subruta de GitHub Pages.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
const root=path.resolve('dist');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.woff2':'font/woff2'};
http.createServer(async(req,res)=>{
  try {
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(!pathname.startsWith('/mimapa/')){res.writeHead(404).end();return;}
    const file=path.resolve(root,pathname.slice('/mimapa/'.length)||'index.html');
    if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
    const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'}).end(data);
  }catch{res.writeHead(404).end();}
}).listen(4173,'127.0.0.1',()=>console.log('Pruebas Pages: http://localhost:4173/mimapa/'));
