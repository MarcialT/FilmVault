export async function getTmdb() {
   if (window.slice.tmdb) return window.slice.tmdb;
   window.slice.tmdb = await slice.build('TmdbService', { sliceId: 'tmdb-service' });
   return window.slice.tmdb;
}
