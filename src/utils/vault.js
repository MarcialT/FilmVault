import { uuid, nowISO } from '/utils/format.js';

const CTX = 'vault';

export const COLLECTION_PALETTE = ['#f5c518', '#6d6cff', '#2ecc71', '#ff5a5f', '#f39c12', '#26c6da'];

function seedState() {
   const now = nowISO();
   const seed = (name, description, color) => ({
      id: uuid(), name, description, color, coverMovieId: null, createdAt: now, movieIds: [],
   });
   return {
      collections: [
         seed('Pendientes', 'Peliculas que quiero ver', '#6d6cff'),
         seed('Vistas', 'Peliculas que ya vi', '#2ecc71'),
         seed('Favoritas', 'Mis imprescindibles', '#f5c518'),
      ],
      reviews: {},
      movies: {},
   };
}

export function initVault() {
   if (!slice.context.has(CTX)) {
      slice.context.create(CTX, seedState(), { persist: true, storageKey: 'filmvault_state' });
   }
}

function state() {
   return slice.context.getState(CTX) || seedState();
}

function commit(updater) {
   slice.context.setState(CTX, updater);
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
   return collection;
}

export function updateCollection(id, patch) {
   commit((prev) => ({
      ...prev,
      collections: prev.collections.map((c) => (c.id === id ? { ...c, ...patch } : c)),
   }));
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
   return copy;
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
            });
         }
      }

      return { ...prev, collections, reviews, movies };
   });
}

export function cacheMovie(movie) {
   if (!movie || movie.id == null) return;
   const id = key(movie.id);
   const minimal = {
      id,
      title: movie.title || movie.name || 'Sin titulo',
      poster_path: movie.poster_path || null,
      release_date: movie.release_date || '',
      vote_average: movie.vote_average || 0,
   };
   commit((prev) => ({ ...prev, movies: { ...prev.movies, [id]: minimal } }));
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
   cacheMovie(movie);
   commit((prev) => ({
      ...prev,
      collections: prev.collections.map((c) =>
         c.id === collectionId && !c.movieIds.includes(id) ? { ...c, movieIds: [...c.movieIds, id] } : c
      ),
   }));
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

export function saveReview(movieId, { rating, comment }) {
   const id = key(movieId);
   const now = nowISO();
   commit((prev) => {
      const existing = prev.reviews[id];
      const review = existing
         ? { ...existing, rating, comment, updatedAt: now }
         : { id: uuid(), movieId: id, rating, comment, createdAt: now, updatedAt: now };
      return { ...prev, reviews: { ...prev.reviews, [id]: review } };
   });
   return getReview(id);
}

export function deleteReview(movieId) {
   const id = key(movieId);
   commit((prev) => {
      const reviews = { ...prev.reviews };
      delete reviews[id];
      return { ...prev, reviews };
   });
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
