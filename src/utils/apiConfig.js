import { getAccessToken } from '/utils/supabaseClient.js';

// URL del backend de FilmVault. En local apunta al servidor Express en :4000.
// Antes de desplegar en Vercel, reemplaza PROD_BACKEND por la URL que te da
// Railway (ej: 'https://filmvault-backend-production.up.railway.app').
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);
const PROD_BACKEND = 'https://filmvault-backend-production.up.railway.app';
const OVERRIDE_KEY = 'filmvault_api_base_override';

function resolveApiBase() {
   if (LOCAL_HOSTS.has(window.location.hostname)) return 'http://localhost:4000';

   // Sin esto, CUALQUIER dominio que no fuera localhost (un preview de Vercel,
   // un dominio de staging) caía silenciosamente sobre el backend de
   // producción. Con ?api_base=https://mi-backend-staging.up.railway.app se
   // puede apuntar un build a otro backend sin tocar el código; queda
   // recordado en localStorage para las siguientes visitas.
   const fromQuery = new URLSearchParams(window.location.search).get('api_base');
   if (fromQuery) {
      localStorage.setItem(OVERRIDE_KEY, fromQuery);
      return fromQuery;
   }

   return localStorage.getItem(OVERRIDE_KEY) || PROD_BACKEND;
}

export const API_BASE = resolveApiBase();

export async function apiFetch(path, { method = 'GET', body } = {}) {
   // La identidad ya no la elige el cliente (antes: un UUID autogenerado en
   // x-user-id, aceptado sin verificación) — viaja el JWT real de la sesión
   // de Supabase Auth, y el backend lo valida contra Supabase en cada request.
   const token = await getAccessToken();
   if (!token) throw new Error('No hay sesión activa.');

   // FormData (subida de archivos) necesita que el browser fije su propio
   // Content-Type con el boundary del multipart; forzar 'application/json'
   // aquí encima rompería el parseo en el servidor.
   const isFormData = body instanceof FormData;

   const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
         ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
         Authorization: `Bearer ${token}`,
      },
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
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
