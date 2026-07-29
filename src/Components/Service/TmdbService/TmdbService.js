import { TMDB_CONFIG } from '/Components/Service/TmdbService/tmdb.config.js';

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 100;

export default class TmdbService {
   constructor(props = {}) {
      this.cfg = { ...TMDB_CONFIG, ...props };
      // TmdbService vive como singleton durante toda la sesión (ver
      // utils/services.js), así que sin límite ni expiración este Map crecía
      // sin fin y nunca reflejaba datos actualizados del backend.
      this._cache = new Map();
   }

   async init() {
      slice.logger?.logInfo?.('TmdbService', 'Modo de datos: API en vivo (proxy del backend)');
   }

   imageUrl(path, size = 'w500') {
      if (!path) return null;
      return `${this.cfg.imageBase}/${size}${path}`;
   }

   async _get(endpoint, params = {}) {
      const url = new URL(`${this.cfg.apiBase}${endpoint}`);
      for (const [k, v] of Object.entries(params)) {
         if (v != null && v !== '') url.searchParams.set(k, v);
      }

      const cacheKey = url.toString();
      const cached = this._cache.get(cacheKey);
      if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.data;

      const res = await fetch(cacheKey, { headers: { accept: 'application/json' } });
      if (!res.ok) throw new Error(`TMDB ${res.status} ${res.statusText}`);
      const json = await res.json();

      for (const [k, v] of this._cache) {
         if (Date.now() - v.at >= CACHE_TTL_MS) this._cache.delete(k);
      }
      if (this._cache.size >= CACHE_MAX_ENTRIES) {
         this._cache.delete(this._cache.keys().next().value);
      }
      this._cache.set(cacheKey, { data: json, at: Date.now() });
      return json;
   }

   async popular() {
      return this._get('/popular');
   }

   async trending() {
      return this._get('/trending');
   }

   async search(query) {
      const q = (query || '').trim();
      if (!q) return [];
      return this._get('/search', { q });
   }

   async detail(id) {
      return this._get(`/movie/${id}`);
   }
}
