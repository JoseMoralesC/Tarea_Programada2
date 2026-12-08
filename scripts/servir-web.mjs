// Servidor estático mínimo para la carpeta web/ (sin dependencias).
// Uso: npm run web  →  http://localhost:5500/
// La web consume la API GraphQL (npm start) indicada en web/js/config.js.
import {createServer} from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import {extname, join, normalize, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const raiz = resolve(fileURLToPath(new URL('../web/', import.meta.url)));
const puerto = Number(process.env.WEB_PORT ?? 5500);
const tipos = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
    '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8',
};

createServer(async (solicitud, respuesta) => {
    try {
        const ruta = decodeURIComponent(new URL(solicitud.url, 'http://localhost').pathname);
        let archivo = normalize(join(raiz, ruta));
        if (archivo !== raiz && !archivo.startsWith(raiz + sep)) throw Object.assign(new Error(), {code: 'ENOENT'});
        if ((await stat(archivo)).isDirectory()) archivo = join(archivo, 'index.html');
        const contenido = await readFile(archivo);
        respuesta.writeHead(200, {'Content-Type': tipos[extname(archivo)] ?? 'application/octet-stream'});
        respuesta.end(contenido);
    } catch {
        respuesta.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
        respuesta.end('No encontrado');
    }
}).listen(puerto, () => console.log(`Sitio web en http://localhost:${puerto}/`));
