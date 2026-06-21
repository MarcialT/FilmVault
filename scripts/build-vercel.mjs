// Build estático para Vercel (sin empaquetar).
//
// FilmVault es una SPA de puro front-end (Slice.js): el navegador carga los
// componentes como módulos ES. Para hosting estático ensamblamos la raíz web:
//   - todo el contenido de  src/            -> raíz
//   - el runtime del framework  /Slice/     -> /Slice
// y dejamos que Slice.js corra en su modo de desarrollo (carga por módulos).
// El SPA fallback (rutas -> /App/index.html) lo configura vercel.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url)) + '/..';
const OUT = path.join(ROOT, 'dist-static');
const SLICE_SRC = path.join(ROOT, 'node_modules', 'slicejs-web-framework', 'Slice');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// 1) Aplicación (raíz web)
fs.cpSync(path.join(ROOT, 'src'), OUT, { recursive: true });

// 2) Runtime del framework en /Slice
if (!fs.existsSync(SLICE_SRC)) {
   console.error('No se encontró slicejs-web-framework en node_modules. ¿Corriste npm install?');
   process.exit(1);
}
fs.cpSync(SLICE_SRC, path.join(OUT, 'Slice'), { recursive: true });

// 3) Garantizar modo desarrollo en estático: sin carpeta bundles, Slice.js NO
//    intenta cargar el bundle config (que requeriría el servidor de producción).
fs.rmSync(path.join(OUT, 'bundles'), { recursive: true, force: true });

console.log('✅ Salida estática lista en dist-static/ (src + /Slice, sin bundles).');
