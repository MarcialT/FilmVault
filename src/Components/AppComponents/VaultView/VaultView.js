import { emptyEl, buildMovieGrid } from '/utils/ui.js';
import { formatDate } from '/utils/format.js';
import { posterUrl } from '/utils/images.js';
import {
   getAllReviews,
   getFavoritesCollection,
   getCachedMovie,
   deleteReview,
   watchCollections,
   watchReviews,
   unwatch,
} from '/utils/vault.js';
import { openConfirmModal } from '/utils/modals.js';

export default class VaultView extends HTMLElement {
   static props = {};

   constructor(props) {
      super();
      slice.attachTemplate(this);
      this.$nav = this.querySelector('.view-nav');
      this.$favorites = this.querySelector('.vault__favorites');
      this.$reviews = this.querySelector('.vault__reviews');
      slice.controller.setComponentProps(this, props);
      this._watching = false;
   }

   async init() {
      const nav = await slice.build('TopNav');
      this.$nav.appendChild(nav);
      await this.renderAll();
   }

   connectedCallback() {
      if (this._watching || !window.slice?.context?.has?.('vault')) return;
      this._watching = true;
      watchCollections(this, () => this.renderFavorites());
      watchReviews(this, () => this.renderReviews());
   }

   disconnectedCallback() {
      this._watching = false;
      unwatch(this);
   }

   async update() {
      await this.renderAll();
   }

   async renderAll() {
      await Promise.all([this.renderFavorites(), this.renderReviews()]);
   }

   async renderFavorites() {
      const favorites = getFavoritesCollection();
      const movies = (favorites?.movieIds || []).map((id) => getCachedMovie(id)).filter(Boolean);

      this.$favorites.innerHTML = '';
      if (!movies.length) {
         this.$favorites.appendChild(
            emptyEl('Aun no tienes peliculas favoritas. Guarda alguna en "Favoritas" desde Descubrir o el detalle de la pelicula.')
         );
         return;
      }
      this.$favorites.appendChild(await buildMovieGrid(movies, { collectionId: favorites.id }));
   }

   async renderReviews() {
      const reviews = getAllReviews().sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

      this.$reviews.innerHTML = '';
      if (!reviews.length) {
         this.$reviews.appendChild(emptyEl('Aun no has escrito ninguna reseña. Anda al detalle de una pelicula para dejar la tuya.'));
         return;
      }

      const list = document.createElement('div');
      list.className = 'vault__review-list';
      for (const review of reviews) {
         list.appendChild(await this.reviewCard(review));
      }
      this.$reviews.appendChild(list);
   }

   async reviewCard(review) {
      const movie = review.movie;
      const card = document.createElement('article');
      card.className = 'review-card';

      const poster = document.createElement('div');
      poster.className = 'review-card__poster';
      const url = posterUrl(movie.poster_path, 'w154');
      if (url) {
         const img = document.createElement('img');
         img.src = url;
         img.alt = movie.title || '';
         img.loading = 'lazy';
         img.addEventListener('error', () => img.remove());
         poster.appendChild(img);
      } else {
         poster.textContent = (movie.title || '?').charAt(0).toUpperCase();
      }
      poster.addEventListener('click', () => slice.router.navigate(`/movie/${movie.id}`));

      const body = document.createElement('div');
      body.className = 'review-card__body';

      const title = document.createElement('h3');
      title.className = 'review-card__title';
      title.textContent = movie.title || 'Sin titulo';
      title.addEventListener('click', () => slice.router.navigate(`/movie/${movie.id}`));

      const stars = await slice.build('StarRating', { value: review.rating, readonly: true });

      const comment = document.createElement('p');
      comment.className = 'review-card__comment';
      comment.textContent = review.comment || 'Sin comentario.';

      const meta = document.createElement('div');
      meta.className = 'review-card__meta';

      const date = document.createElement('span');
      date.className = 'review-card__date';
      date.textContent = 'Actualizada el ' + formatDate(review.updatedAt);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'fv-btn fv-btn--danger review-card__delete';
      del.textContent = 'Eliminar';
      del.addEventListener('click', () =>
         openConfirmModal({
            title: 'Eliminar reseña',
            message: `¿Seguro que quieres eliminar tu reseña de "${movie.title}"?`,
            confirmText: 'Eliminar',
            onConfirm: () => deleteReview(movie.id),
         })
      );

      meta.append(date, del);
      body.append(title, stars, comment, meta);
      card.append(poster, body);
      return card;
   }
}

customElements.define('slice-vault-view', VaultView);
