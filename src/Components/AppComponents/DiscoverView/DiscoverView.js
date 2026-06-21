import { getTmdb } from '/utils/services.js';
import { spinnerEl, emptyEl, buildMovieGrid, debounce } from '/utils/ui.js';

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

   async sectionEl(title, movies) {
      const wrap = document.createElement('section');
      wrap.className = 'disc-section';
      const h = document.createElement('h2');
      h.className = 'fv-section-title';
      h.textContent = title;
      wrap.appendChild(h);
      wrap.appendChild(movies.length ? await buildMovieGrid(movies) : emptyEl('Sin resultados.'));
      return wrap;
   }

   async renderDefault() {
      const token = ++this._token;
      this.$results.innerHTML = '';
      this.$results.appendChild(spinnerEl());

      try {
         const tmdb = await getTmdb();
         const [popular, trending] = await Promise.all([tmdb.popular(), tmdb.trending()]);
         if (token !== this._token) return;

         this.$results.innerHTML = '';
         this.$results.appendChild(await this.sectionEl('Populares', popular.slice(0, 18)));
         this.$results.appendChild(await this.sectionEl('Tendencia de la semana', trending.slice(0, 12)));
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
