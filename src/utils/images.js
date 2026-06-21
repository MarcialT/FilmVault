import { TMDB_CONFIG } from '/Components/Service/TmdbService/tmdb.config.js';

export function posterUrl(path, size = 'w342') {
   return path ? `${TMDB_CONFIG.imageBase}/${size}${path}` : null;
}

export function backdropUrl(path, size = 'w1280') {
   return path ? `${TMDB_CONFIG.imageBase}/${size}${path}` : null;
}
