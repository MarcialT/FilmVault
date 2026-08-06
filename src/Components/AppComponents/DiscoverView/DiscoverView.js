import { getTmdb } from '/utils/services.js';
import { spinnerEl, emptyEl, buildMovieGrid, buildMovieRow, debounce } from '/utils/ui.js';
import { STREAMING_PROVIDERS } from '/Components/Service/TmdbService/tmdb.config.js';

export default class DiscoverView extends HTMLElement {
   static props = {};

   constructor(props) {
      super();
      slice.attachTemplate(this);
      this.$nav = this.querySelector('.view-nav');
      this.$input = this.querySelector('.hero__input');
      this.$results = this.querySelector('.discover__results');
      slice.controller.setComponentProps(this, props);
      this._token = 0;
   }

   async init() {
      const nav = await slice.build('TopNav');
      this.$nav.appendChild(nav);

      const onType = debounce((q) => {
         q.trim() ? this.renderSearch(q.trim()) : this.renderDefault();
      }, 350);
      this.$input.addEventListener('input', (e) => onType(e.target.value));

      await this.renderDefault();
   }

   async sectionEl(title, movies, { horizontal = false } = {}) {
      const wrap = document.createElement('section');
      wrap.className = 'disc-section';
      const h = document.createElement('h2');
      h.className = 'fv-section-title';
      h.textContent = title;
      wrap.appendChild(h);

      if (!movies.length) {
         wrap.appendChild(emptyEl('Sin resultados.'));
         return wrap;
      }

      if (!horizontal) {
         wrap.appendChild(await buildMovieGrid(movies));
         return wrap;
      }

      const row = await buildMovieRow(movies);
      const rowWrap = document.createElement('div');
      rowWrap.className = 'fv-row-wrap';
      const prevBtn = this.rowArrowEl('prev', row);
      const nextBtn = this.rowArrowEl('next', row);
      rowWrap.append(prevBtn, row, nextBtn);
      wrap.appendChild(rowWrap);

      const syncArrows = () => {
         const max = row.scrollWidth - row.clientWidth;
         prevBtn.hidden = row.scrollLeft <= 4;
         nextBtn.hidden = max <= 4 || row.scrollLeft >= max - 4;
      };
      row.addEventListener('scroll', syncArrows, { passive: true });
      requestAnimationFrame(syncArrows);

      return wrap;
   }

   rowArrowEl(direction, row) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `fv-row-arrow fv-row-arrow--${direction}`;
      btn.setAttribute('aria-label', direction === 'prev' ? 'Ver anteriores' : 'Ver mas');
      const points = direction === 'prev' ? '15 6 9 12 15 18' : '9 6 15 12 9 18';
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none"><polyline points="${points}" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      btn.hidden = direction === 'prev';
      btn.addEventListener('click', () => {
         row.scrollBy({ left: direction === 'prev' ? -row.clientWidth * 0.8 : row.clientWidth * 0.8, behavior: 'smooth' });
      });
      return btn;
   }

   async renderDefault() {
      const token = ++this._token;
      this.$results.innerHTML = '';
      this.$results.appendChild(spinnerEl());

      try {
         const tmdb = await getTmdb();
         const byPlatform = await Promise.all(
            STREAMING_PROVIDERS.map((p) => tmdb.byProvider(p.id))
         );
         if (token !== this._token) return;

         this.$results.innerHTML = '';
         for (let i = 0; i < STREAMING_PROVIDERS.length; i++) {
            this.$results.appendChild(
               await this.sectionEl(STREAMING_PROVIDERS[i].label, byPlatform[i], { horizontal: true })
            );
         }
      } catch (err) {
         if (token !== this._token) return;
         this.$results.innerHTML = '';
         this.$results.appendChild(emptyEl('No pudimos cargar las peliculas. Revisa tu conexion e intenta de nuevo.'));
      }
   }

   async renderSearch(q) {
      const token = ++this._token;
      this.$results.innerHTML = '';
      this.$results.appendChild(spinnerEl());

      try {
         const tmdb = await getTmdb();
         const movies = await tmdb.search(q);
         if (token !== this._token) return;

         this.$results.innerHTML = '';
         if (!movies.length) {
            this.$results.appendChild(emptyEl(`No encontramos resultados para “${q}”.`));
            return;
         }
         this.$results.appendChild(await this.sectionEl(`Resultados para “${q}”`, movies));
      } catch (err) {
         if (token !== this._token) return;
         this.$results.innerHTML = '';
         this.$results.appendChild(emptyEl('No pudimos completar la busqueda. Intenta de nuevo.'));
      }
   }
}

customElements.define('slice-discover-view', DiscoverView);
