// URL del backend de FilmVault. En local apunta al servidor Express en :4000.
// Antes de desplegar en Vercel, reemplaza el valor de producción por la URL
// que te da Railway (ej: 'https://filmvault-backend-production.up.railway.app').
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

export const API_BASE = LOCAL_HOSTS.has(window.location.hostname)
   ? 'http://localhost:4000'
   : 'https://filmvault-backend-production.up.railway.app';

const USER_ID_KEY = 'filmvault_uid';

export function getUserId() {
   let id = localStorage.getItem(USER_ID_KEY);
   if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(USER_ID_KEY, id);
   }
   return id;
}

export async function apiFetch(path, { method = 'GET', body } = {}) {
   const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
         'Content-Type': 'application/json',
         'x-user-id': getUserId(),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
   });

   if (!res.ok) {
      let message = `${res.status} ${res.statusText}`;
      try {
         const data = await res.json();
         if (data?.error) message = data.error;
      } catch {
         // respuesta sin cuerpo JSON, se conserva el mensaje por defecto
      }
      throw new Error(message);
   }

   if (res.status === 204) return null;
   const contentType = res.headers.get('content-type') || '';
   return contentType.includes('application/json') ? res.json() : null;
}
