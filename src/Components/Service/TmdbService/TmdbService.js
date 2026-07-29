import { TMDB_CONFIG } from '/Components/Service/TmdbService/tmdb.config.js';

export default class TmdbService {
   constructor(props = {}) {
      this.cfg = { ...TMDB_CONFIG, ...props };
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
      if (this._cache.has(cacheKey)) return this._cache.get(cacheKey);

      const res = await fetch(cacheKey, { headers: { accept: 'application/json' } });
      if (!res.ok) throw new Error(`TMDB ${res.status} ${res.statusText}`);
      const json = await res.json();
      this._cache.set(cacheKey, json);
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
