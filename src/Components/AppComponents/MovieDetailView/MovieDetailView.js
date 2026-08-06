import { getTmdb } from '/utils/services.js';
import { spinnerEl, emptyEl } from '/utils/ui.js';
import { posterUrl, backdropUrl } from '/utils/images.js';
import { year, rating10, formatDate } from '/utils/format.js';
import {
   isFavorite,
   toggleFavorite,
   getReview,
   saveReview,
   deleteReview,
   fetchCommunityReviews,
   watchCollections,
   unwatch,
} from '/utils/vault.js';
import { openConfirmModal } from '/utils/modals.js';

export default class MovieDetailView extends HTMLElement {
   static props = {};

   constructor(props) {
      super();
      slice.attachTemplate(this);
      this.$nav = this.querySelector('.view-nav');
      this.$content = this.querySelector('.detail__content');
      slice.controller.setComponentProps(this, props);
      this._ltoken = 0;
      this._ctoken = 0;
      this._draftRating = 0;
   }

   async init() {
      const nav = await slice.build('TopNav');
      this.$nav.appendChild(nav);
      await this.load();
   }

   connectedCallback() {
      // Sin esto, el estado de favorito y la reseña se quedaban con la foto
      // del primer render y nunca se refrescaban cuando el sync con el
      // backend llegaba después (a diferencia de TopNav/MovieCard/VaultView,
      // que sí escuchan el vault).
      if (this._watching || !window.slice?.context?.has?.('vault')) return;
      this._watching = true;
      watchCollections(this, () => {
         this.renderFavorite();
         this.renderReview();
      });
   }

   disconnectedCallback() {
      this._watching = false;
      unwatch(this);
   }

   async update() {
      await this.load();
   }

   getId() {
      const m = window.location.pathname.match(/\/movie\/(.+)$/);
      if (m) return decodeURIComponent(m[1]);
      return this.params?.id ?? null;
   }

   async load() {
      const token = ++this._ltoken;
      this._movie = null;
      this.$content.innerHTML = '';
      this.$content.appendChild(spinnerEl());

      let movie = null;
      try {
         const tmdb = await getTmdb();
         movie = await tmdb.detail(this.getId());
      } catch (err) {
         if (token !== this._ltoken) return;
         this.$content.innerHTML = '';
         this.$content.appendChild(emptyEl('No pudimos cargar esta pelicula. Revisa tu conexion e intenta de nuevo.'));
         return;
      }
      if (token !== this._ltoken) return;

      if (!movie) {
         this.$content.innerHTML = '';
         this.$content.appendChild(emptyEl('No encontramos esta pelicula.'));
         return;
      }

      this._movie = movie;
      this.renderMovie(movie);
   }

   renderMovie(movie) {
      const score = rating10(movie.vote_average);

      this.$content.innerHTML = `
         <button class="detail__back fv-btn fv-btn--ghost" type="button">← Volver</button>
         <div class="detail__banner"></div>
         <div class="detail__main">
            <div class="detail__poster"><div class="detail__poster-ph"></div></div>
            <div class="detail__info">
               <h1 class="detail__title"></h1>
               <div class="detail__facts"></div>
               <div class="detail__genres"></div>
               <p class="detail__overview"></p>
               <button class="detail__favorite fv-btn" type="button"></button>
            </div>
         </div>
         <section class="detail__review">
            <h3 class="fv-section-title">Mi reseña</h3>
            <div class="review"></div>
         </section>
         <section class="detail__community">
            <h3 class="fv-section-title">Reseñas de la comunidad</h3>
            <div class="community"></div>
         </section>`;

      this.$content.querySelector('.detail__back').addEventListener('click', () => {
         if (window.history.length > 1) window.history.back();
         else slice.router.navigate('/');
      });

      const banner = this.$content.querySelector('.detail__banner');
      const bd = backdropUrl(movie.backdrop_path);
      if (bd) banner.style.backgroundImage = `url("${bd}")`;
      else banner.classList.add('detail__banner--empty');

      const posterBox = this.$content.querySelector('.detail__poster');
      const ph = posterBox.querySelector('.detail__poster-ph');
      ph.textContent = (movie.title || '?').charAt(0).toUpperCase();
      const pUrl = posterUrl(movie.poster_path, 'w342');
      if (pUrl) {
         const img = document.createElement('img');
         img.alt = movie.title || '';
         img.src = pUrl;
         img.addEventListener('error', () => img.remove());
         posterBox.insertBefore(img, ph);
      }

      this.$content.querySelector('.detail__title').textContent = movie.title;
      this.$content.querySelector('.detail__facts').innerHTML =
         `<span>${year(movie.release_date)}</span>` + (score ? `<span class="detail__star">★ ${score}</span>` : '');

      const genresEl = this.$content.querySelector('.detail__genres');
      (movie.genres || []).forEach((g) => {
         const chip = document.createElement('span');
         chip.className = 'fv-chip';
         chip.textContent = g;
         genresEl.appendChild(chip);
      });

      this.$content.querySelector('.detail__overview').textContent =
         movie.overview || 'Sin sinopsis disponible.';

      this.renderFavorite();
      this.renderReview();
      this.renderCommunityReviews();
   }

   renderFavorite() {
      const btn = this.$content.querySelector('.detail__favorite');
      if (!btn || !this._movie) return;

      const active = isFavorite(this._movie.id);
      btn.className = 'detail__favorite fv-btn ' + (active ? 'fv-btn--primary' : 'fv-btn--ghost');
      btn.innerHTML = active ? '★ En favoritas' : '☆ Guardar en favoritas';
      btn.onclick = () => {
         toggleFavorite(this._movie);
         this.renderFavorite();
      };
   }

   async renderReview() {
      const box = this.$content.querySelector('.review');
      if (!box || !this._movie) return;
      box.innerHTML = '';

      const existing = getReview(this._movie.id);
      this._draftRating = existing?.rating || 0;

      const error = document.createElement('p');
      error.className = 'review__error';

      const stars = await slice.build('StarRating', {
         value: this._draftRating,
         onChange: (n) => {
            this._draftRating = n;
            error.textContent = '';
         },
      });
      box.appendChild(stars);

      const ta = document.createElement('textarea');
      ta.className = 'review__text';
      ta.placeholder = 'Escribe tu opinion sobre la pelicula...';
      ta.maxLength = 500;
      ta.value = existing?.comment || '';
      box.appendChild(ta);

      box.appendChild(error);

      const actions = document.createElement('div');
      actions.className = 'review__actions';

      const save = document.createElement('button');
      save.className = 'fv-btn fv-btn--primary';
      save.textContent = existing ? 'Actualizar reseña' : 'Guardar reseña';
      save.addEventListener('click', () => {
         if (!this._draftRating) {
            error.textContent = 'Selecciona una puntuacion (1 a 5 estrellas).';
            return;
         }
         saveReview(this._movie, { rating: this._draftRating, comment: ta.value.trim() });
         this.renderReview();
      });
      actions.appendChild(save);

      if (existing) {
         const del = document.createElement('button');
         del.className = 'fv-btn fv-btn--danger';
         del.textContent = 'Eliminar';
         del.addEventListener('click', () =>
            openConfirmModal({
               title: 'Eliminar reseña',
               message: '¿Seguro que quieres eliminar tu reseña de esta pelicula?',
               confirmText: 'Eliminar',
               onConfirm: () => {
                  deleteReview(this._movie.id);
                  this.renderReview();
               },
            })
         );
         actions.appendChild(del);

         const meta = document.createElement('span');
         meta.className = 'review__meta';
         meta.textContent = 'Actualizada el ' + formatDate(existing.updatedAt);
         actions.appendChild(meta);
      }

      box.appendChild(actions);
   }

   async renderCommunityReviews() {
      const box = this.$content.querySelector('.community');
      if (!box || !this._movie) return;
      const token = ++this._ctoken;
      box.innerHTML = '';
      box.appendChild(spinnerEl());

      let reviews = [];
      try {
         reviews = await fetchCommunityReviews(this._movie.id);
      } catch (err) {
         if (token !== this._ctoken) return;
         box.innerHTML = '';
         box.appendChild(emptyEl('No pudimos cargar las reseñas de la comunidad.'));
         return;
      }
      if (token !== this._ctoken) return;

      box.innerHTML = '';
      if (!reviews.length) {
         box.appendChild(emptyEl('Todavia nadie mas ha reseñado esta pelicula.'));
         return;
      }

      for (const review of reviews) {
         const card = document.createElement('article');
         card.className = 'community-review';

         const head = document.createElement('div');
         head.className = 'community-review__head';
         const author = document.createElement('span');
         author.className = 'community-review__author';
         author.textContent = review.username;
         head.appendChild(author);
         head.appendChild(await slice.build('StarRating', { value: review.rating, readonly: true }));

         const comment = document.createElement('p');
         comment.className = 'community-review__comment';
         comment.textContent = review.comment || 'Sin comentario.';

         const date = document.createElement('span');
         date.className = 'community-review__date';
         date.textContent = formatDate(review.updatedAt);

         card.append(head, comment, date);
         box.appendChild(card);
      }
   }
}

customElements.define('slice-movie-detail-view', MovieDetailView);
