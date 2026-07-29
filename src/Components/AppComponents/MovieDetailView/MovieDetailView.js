import { getTmdb } from '/utils/services.js';
import { spinnerEl, emptyEl } from '/utils/ui.js';
import { posterUrl, backdropUrl } from '/utils/images.js';
import { year, rating10, formatDate } from '/utils/format.js';
import {
   getCollections,
   isInCollection,
   toggleMovieInCollection,
   getReview,
   saveReview,
   deleteReview,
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
      this._draftRating = 0;
   }

   async init() {
      const nav = await slice.build('TopNav');
      this.$nav.appendChild(nav);
      await this.load();
   }

   connectedCallback() {
      // Sin esto, la lista de "Guardar en colección" y el estado guardado/no
      // guardado se quedaban con la foto del primer render y nunca se
      // refrescaban cuando el sync con el backend llegaba después (a
      // diferencia de TopNav/MovieCard/VaultView, que sí escuchan el vault).
      if (this._watching || !window.slice?.context?.has?.('vault')) return;
      this._watching = true;
      watchCollections(this, () => {
         this.renderCollections();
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
               <div class="detail__collections">
                  <h3 class="fv-section-title">Guardar en coleccion</h3>
                  <div class="detail__chips"></div>
               </div>
            </div>
         </div>
         <section class="detail__review">
            <h3 class="fv-section-title">Mi reseña</h3>
            <div class="review"></div>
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

      this.renderCollections();
      this.renderReview();
   }

   renderCollections() {
      const wrap = this.$content.querySelector('.detail__chips');
      if (!wrap || !this._movie) return;
      wrap.innerHTML = '';

      const collections = getCollections();
      if (!collections.length) {
         wrap.appendChild(emptyEl('No hay colecciones. Crea una en Mi Vault.'));
         return;
      }

      collections.forEach((col) => {
         const active = isInCollection(col.id, this._movie.id);
         const chip = document.createElement('button');
         chip.type = 'button';
         chip.className = 'detail-chip' + (active ? ' is-active' : '');
         chip.innerHTML = `<span class="detail-chip__tick">${active ? '✓' : '+'}</span> ${col.name}`;
         chip.addEventListener('click', () => {
            toggleMovieInCollection(col.id, this._movie);

            this.renderCollections();
            this.renderReview();
         });
         wrap.appendChild(chip);
      });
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
}

customElements.define('slice-movie-detail-view', MovieDetailView);
