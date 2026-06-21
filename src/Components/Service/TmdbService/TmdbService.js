import { TMDB_CONFIG } from '/Components/Service/TmdbService/tmdb.config.js';

export default class TmdbService {
   constructor(props = {}) {
      this.cfg = { ...TMDB_CONFIG, ...props };

      this._cache = new Map();
   }

   async init() {
      slice.logger?.logInfo?.('TmdbService', 'Modo de datos: API en vivo (TMDB)');
   }

   imageUrl(path, size = 'w500') {
      if (!path) return null;
      return `${this.cfg.imageBase}/${size}${path}`;
   }

   async _get(endpoint, params = {}) {
      const url = new URL(`${this.cfg.apiBase}${endpoint}`);
      url.searchParams.set('language', this.cfg.language);
      url.searchParams.set('api_key', this.cfg.apiKey);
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

   _normalizeListItem(m) {
      return {
         id: m.id,
         title: m.title || m.name || 'Sin titulo',
         poster_path: m.poster_path || null,
         backdrop_path: m.backdrop_path || null,
         release_date: m.release_date || '',
         vote_average: m.vote_average || 0,
      };
   }

   _normalizeDetail(m) {
      return {
         id: m.id,
         title: m.title || m.name || 'Sin titulo',
         overview: m.overview || '',
         poster_path: m.poster_path || null,
         backdrop_path: m.backdrop_path || null,
         release_date: m.release_date || '',
         vote_average: m.vote_average || 0,
         genres: Array.isArray(m.genres)
            ? m.genres.map((g) => (typeof g === 'string' ? g : g.name))
            : [],
      };
   }

   async popular() {
      const data = await this._get('/movie/popular', { page: 1 });
      return (data.results ?? []).map((m) => this._normalizeListItem(m));
   }

   async trending() {
      const data = await this._get('/trending/movie/week');
      return (data.results ?? []).map((m) => this._normalizeListItem(m));
   }

   async search(query) {
      const q = (query || '').trim();
      if (!q) return [];
      const data = await this._get('/search/movie', { query: q, include_adult: false, page: 1 });
      return (data.results ?? []).map((m) => this._normalizeListItem(m));
   }

   async detail(id) {
      const data = await this._get(`/movie/${id}`);
      return this._normalizeDetail(data);
   }
}
