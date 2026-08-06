import { API_BASE } from '/utils/apiConfig.js';

// El backend de FilmVault hace de proxy hacia TMDB, así que aquí ya no vive
// ninguna API key: solo apuntamos al mismo backend que persiste el vault.
export const TMDB_CONFIG = {
   apiBase: `${API_BASE}/api/tmdb`,
   imageBase: 'https://image.tmdb.org/t/p',
};

// IDs de proveedor estándar de TMDB (independientes de región).
export const STREAMING_PROVIDERS = [
   { id: 8, label: 'Netflix' },
   { id: 119, label: 'Prime Video' },
   { id: 337, label: 'Disney+' },
   { id: 1899, label: 'HBO Max' },
];
