import { uuid, nowISO } from '/utils/format.js';
import { apiFetch } from '/utils/apiConfig.js';

const CTX = 'vault';

export const COLLECTION_PALETTE = ['#f5c518', '#6d6cff', '#2ecc71', '#ff5a5f', '#f39c12', '#26c6da'];

function emptyState() {
   return { collections: [], reviews: {}, movies: {} };
}

// Las colecciones por defecto (Pendientes/Vistas/Favoritas) las siembra el
// backend la primera vez que ve a un usuario (ver seedDefaultCollectionsIfEmpty
// en routes/state.js). Sembrarlas también aquí en el cliente duplicaba el set
// completo tras el primer syncFromServer(), porque cada lado generaba sus
// propios ids y mergeServerState no tenía forma de saber que eran "la misma"
// colección semántica.
export function initVault() {
   if (!slice.context.has(CTX)) {
      slice.context.create(CTX, emptyState(), { persist: true, storageKey: 'filmvault_state' });
   }
   syncFromServer();
}

// El servidor es la fuente de verdad, pero no queremos pisar cambios locales
// que el usuario hizo en la ventana entre el primer render y que resuelva este
// fetch (ej: crea una colección justo antes de que llegue la respuesta): en vez
// de reemplazar todo el estado, se fusiona conservando lo local que el servidor
// todavía no conoce.
function mergeServerState(local, remote) {
   const remoteIds = new Set(remote.collections.map((c) => c.id));
   const localOnlyCollections = local.collections.filter((c) => !remoteIds.has(c.id));
   return {
      collections: [...remote.collections, ...localOnlyCollections],
      reviews: { ...local.reviews, ...remote.reviews },
      movies: { ...local.movies, ...remote.movies },
   };
}

export async function syncFromServer() {
   try {
      const remote = await apiFetch('/api/state');
      if (remote) commit((local) => mergeServerState(local, remote));
   } catch (err) {
      slice.logger?.logWarning?.(
         'vault',
         `No se pudo sincronizar con el servidor (${err.message}). Usando datos locales.`
      );
   }
}

function state() {
   return slice.context.getState(CTX) || emptyState();
}

function commit(updater) {
   slice.context.setState(CTX, updater);
}

// Devuelve la promesa (ya resuelta, nunca rechazada: el error queda solo
// logueado) para que un puñado de mutaciones puedan encadenar un segundo
// request DESPUÉS de que el primero se asiente, sin volverse "fire and forget"
// paralelo. Necesario porque `movies` tiene FK entrante desde collection_movies
// y reviews: si el POST a /api/movies y el siguiente request llegan al
// servidor fuera de orden, el segundo puede violar la FK.
function persist(path, options) {
   return apiFetch(path, options).catch((err) => {
      slice.logger?.logError?.('vault', `Fallo al sincronizar con el servidor: ${err.message}`);
   });
}

function persistCollection(collection) {
   if (!collection) return;
   persist('/api/collections', {
      method: 'POST',
      body: {
         id: collection.id,
         name: collection.name,
         description: collection.description,
         color: collection.color,
         coverMovieId: collection.coverMovieId,
         createdAt: collection.createdAt,
      },
   });
}

function persistMovie(movie) {
   return persist('/api/movies', { method: 'POST', body: movie });
}

const key = (id) => String(id);

export function getCollections() {
   return state().collections;
}

export function getCollection(id) {
   return state().collections.find((c) => c.id === id) || null;
}

export function createCollection(name, description = '', color = null) {
   const collection = {
      id: uuid(),
      name: (name || 'Sin nombre').trim(),
      description: (description || '').trim(),
      color: color || null,
      coverMovieId: null,
      createdAt: nowISO(),
      movieIds: [],
   };
   commit((prev) => ({ ...prev, collections: [...prev.collections, collection] }));
   persistCollection(collection);
   return collection;
}

export function updateCollection(id, patch) {
   commit((prev) => ({
      ...prev,
      collections: prev.collections.map((c) => (c.id === id ? { ...c, ...patch } : c)),
   }));
   persistCollection(getCollection(id));
}

function nextCopyName(base) {
   const taken = new Set(getCollections().map((c) => c.name));
   let name = `${base} (copia)`;
   for (let n = 2; taken.has(name); n++) name = `${base} (copia ${n})`;
   return name;
}

export function duplicateCollection(id) {
   const src = getCollection(id);
   if (!src) return null;
   const copy = {
      id: uuid(),
      name: nextCopyName(src.name),
      description: src.description,
      color: src.color || null,
      coverMovieId: src.coverMovieId || null,
      createdAt: nowISO(),
      movieIds: [...src.movieIds],
   };
   commit((prev) => {
      const i = prev.collections.findIndex((c) => c.id === id);
      const collections = [...prev.collections];
      collections.splice(i < 0 ? collections.length : i + 1, 0, copy);
      return { ...prev, collections };
   });
   persistCollection(copy);
   copy.movieIds.forEach((movieId) => {
      persist(`/api/collections/${copy.id}/movies`, { method: 'POST', body: { movieId } });
   });
   // El backend siempre inserta colecciones nuevas al final (sort_order = max+1);
   // localmente la copia se inserta justo después del original, así que sin esto
   // el orden diverge y la copia "salta" al final en el siguiente sync.
   persistOrder();
   return copy;
}

function persistOrder() {
   persist('/api/collections/reorder', {
      method: 'POST',
      body: { order: getCollections().map((c) => c.id) },
   });
}

export function moveCollection(id, dir) {
   commit((prev) => {
      const collections = [...prev.collections];
      const i = collections.findIndex((c) => c.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= collections.length) return prev;
      [collections[i], collections[j]] = [collections[j], collections[i]];
      return { ...prev, collections };
   });
   persistOrder();
}

export function getCollectionCoverMovie(col) {
   if (!col) return null;
   const movies = state().movies;
   if (col.coverMovieId && movies[key(col.coverMovieId)]) return movies[key(col.coverMovieId)];
   for (const mid of col.movieIds) {
      const m = movies[key(mid)];
      if (m && m.poster_path) return m;
   }
   return null;
}

export function deleteCollection(id) {
   commit((prev) => {
      const removed = prev.collections.find((c) => c.id === id);
      const collections = prev.collections.filter((c) => c.id !== id);

      let { reviews, movies } = prev;
      if (removed) {
         const orphaned = removed.movieIds.filter((mid) => !collections.some((c) => c.movieIds.includes(mid)));
         if (orphaned.length) {
            reviews = { ...prev.reviews };
            movies = { ...prev.movies };
            orphaned.forEach((mid) => {
               delete reviews[mid];
               delete movies[mid];
               persist(`/api/reviews/${mid}`, { method: 'DELETE' });
            });
         }
      }

      return { ...prev, collections, reviews, movies };
   });
   persist(`/api/collections/${id}`, { method: 'DELETE' });
}

export function cacheMovie(movie) {
   if (!movie || movie.id == null) return Promise.resolve();
   const id = key(movie.id);
   const minimal = {
      id,
      title: movie.title || movie.name || 'Sin titulo',
      poster_path: movie.poster_path || null,
      release_date: movie.release_date || '',
      vote_average: movie.vote_average || 0,
   };
   commit((prev) => ({ ...prev, movies: { ...prev.movies, [id]: minimal } }));
   return persistMovie(minimal);
}

export function getCachedMovie(id) {
   return state().movies[key(id)] || null;
}

export function isInCollection(collectionId, movieId) {
   const col = getCollection(collectionId);
   return !!col && col.movieIds.includes(key(movieId));
}

export function collectionsContaining(movieId) {
   const id = key(movieId);
   return state()
      .collections.filter((c) => c.movieIds.includes(id))
      .map((c) => c.id);
}

export function isSavedAnywhere(movieId) {
   return collectionsContaining(movieId).length > 0;
}

export function addMovieToCollection(collectionId, movie) {
   const id = key(movie.id);
   commit((prev) => ({
      ...prev,
      collections: prev.collections.map((c) =>
         c.id === collectionId && !c.movieIds.includes(id) ? { ...c, movieIds: [...c.movieIds, id] } : c
      ),
   }));
   // Encadenado (no en paralelo): collection_movies.movie_id tiene FK a
   // movies(id), así que la fila de la película debe existir en el servidor
   // antes de intentar vincularla a la colección.
   cacheMovie(movie).then(() =>
      persist(`/api/collections/${collectionId}/movies`, { method: 'POST', body: { movieId: id } })
   );
}

export function removeMovieFromCollection(collectionId, movieId) {
   const id = key(movieId);
   commit((prev) => {
      const collections = prev.collections.map((c) =>
         c.id === collectionId ? { ...c, movieIds: c.movieIds.filter((m) => m !== id) } : c
      );

      const stillSaved = collections.some((c) => c.movieIds.includes(id));
      let { reviews, movies } = prev;
      if (!stillSaved) {
         reviews = { ...prev.reviews };
         delete reviews[id];
         movies = { ...prev.movies };
         delete movies[id];
      }

      return { ...prev, collections, reviews, movies };
   });
   persist(`/api/collections/${collectionId}/movies/${id}`, { method: 'DELETE' });
   if (!isSavedAnywhere(id)) {
      persist(`/api/reviews/${id}`, { method: 'DELETE' });
   }
}

export function toggleMovieInCollection(collectionId, movie) {
   if (isInCollection(collectionId, movie.id)) {
      removeMovieFromCollection(collectionId, movie.id);
      return false;
   }
   addMovieToCollection(collectionId, movie);
   return true;
}

export function getReview(movieId) {
   return state().reviews[key(movieId)] || null;
}

// Recibe la película completa (no solo su id): reviews.movie_id tiene FK a
// movies(id) en el servidor, así que hay que asegurar que la película esté
// cacheada ahí antes de guardar la reseña (una reseña se puede crear sin
// haber guardado la película en ninguna colección).
export function saveReview(movie, { rating, comment }) {
   const id = key(movie.id);
   const now = nowISO();
   commit((prev) => {
      const existing = prev.reviews[id];
      const review = existing
         ? { ...existing, rating, comment, updatedAt: now }
         : { id: uuid(), movieId: id, rating, comment, createdAt: now, updatedAt: now };
      return { ...prev, reviews: { ...prev.reviews, [id]: review } };
   });
   cacheMovie(movie).then(() => persist(`/api/reviews/${id}`, { method: 'PUT', body: { rating, comment } }));
   return getReview(id);
}

export function deleteReview(movieId) {
   const id = key(movieId);
   commit((prev) => {
      const reviews = { ...prev.reviews };
      delete reviews[id];
      return { ...prev, reviews };
   });
   persist(`/api/reviews/${id}`, { method: 'DELETE' });
}

export function watchVault(component, callback, selector) {
   return slice.context.watch(CTX, component, callback, selector);
}

export function watchCollections(component, callback) {
   return slice.context.watch(CTX, component, callback, (s) => s.collections);
}

export function unwatch(component) {
   if (component?.sliceId) slice.events?.cleanupComponent?.(component.sliceId);
}
