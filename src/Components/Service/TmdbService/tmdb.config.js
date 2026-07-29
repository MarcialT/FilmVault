import { API_BASE } from '/utils/apiConfig.js';

// El backend de FilmVault hace de proxy hacia TMDB, así que aquí ya no vive
// ninguna API key: solo apuntamos al mismo backend que persiste el vault.
export const TMDB_CONFIG = {
   apiBase: `${API_BASE}/api/tmdb`,
   imageBase: 'https://image.tmdb.org/t/p',
};
