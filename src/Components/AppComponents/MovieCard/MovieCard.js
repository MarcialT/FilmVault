import { posterUrl } from '/utils/images.js';
import { year, rating10 } from '/utils/format.js';
import { isSavedAnywhere, removeMovieFromCollection, watchCollections, unwatch } from '/utils/vault.js';
import { openSaveToCollectionModal } from '/utils/modals.js';

export default class MovieCard extends HTMLElement {
   static props = {
      movie: { type: 'object', default: null, required: true },

      collectionId: { type: 'string', default: null },
   };

   constructor(props) {
      super();
      slice.attachTemplate(this);
      this.$poster = this.querySelector('.mcard__poster');
      this.$placeholder = this.querySelector('.mcard__placeholder span');
      this.$rating = this.querySelector('.mcard__rating');
      this.$bookmark = this.querySelector('.mcard__bookmark');
      this.$title = this.querySelector('.mcard__title');
      this.$year = this.querySelector('.mcard__year');
      slice.controller.setComponentProps(this, props);
      this._watching = false;
   }

   init() {
      const movie = this.movie || {};

      this.$title.textContent = movie.title || 'Sin titulo';
      this.$year.textContent = year(movie.release_date);
      this.$placeholder.textContent = (movie.title || '?').charAt(0).toUpperCase();

      const score = rating10(movie.vote_average);
      if (score) {
         this.$rating.textContent = '★ ' + score;
      } else {
         this.$rating.style.display = 'none';
      }

      const url = posterUrl(movie.poster_path);
      if (url) {
         const img = document.createElement('img');
         img.className = 'mcard__img';
         img.loading = 'lazy';
         img.alt = movie.title || '';
         img.src = url;
         img.addEventListener('error', () => img.remove());
         this.$poster.insertBefore(img, this.$poster.firstChild);
      }

      this.addEventListener('click', () => slice.router.navigate(`/movie/${movie.id}`));

      if (this.collectionId) {

         this.$bookmark.classList.add('is-saved', 'mcard__bookmark--remove');
         this.$bookmark.title = 'Quitar de esta coleccion';
         this.$bookmark.setAttribute('aria-label', 'Quitar de esta coleccion');
         this.$bookmark.innerHTML =
            '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">' +
            '<line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
            '<line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
            '</svg>';
         this.$bookmark.addEventListener('click', (e) => {
            e.stopPropagation();
            removeMovieFromCollection(this.collectionId, movie.id);
         });
      } else {

         this.$bookmark.addEventListener('click', (e) => {
            e.stopPropagation();
            openSaveToCollectionModal(movie, () => this.refreshSaved());
         });
         this.refreshSaved();
      }
   }

   connectedCallback() {
      if (this._watching || this.collectionId || !window.slice?.context?.has?.('vault')) return;
      this._watching = true;
      watchCollections(this, () => this.refreshSaved());
   }

   disconnectedCallback() {
      this._watching = false;
      unwatch(this);
   }

   refreshSaved() {
      const saved = isSavedAnywhere(this.movie?.id);
      this.$bookmark.classList.toggle('is-saved', saved);
      this.$bookmark.title = saved ? 'Guardada en el Vault' : 'Guardar en una coleccion';
      this.$bookmark.setAttribute('aria-label', saved ? 'Guardada en el Vault' : 'Guardar en una coleccion');
   }
}

customElements.define('slice-movie-card', MovieCard);
