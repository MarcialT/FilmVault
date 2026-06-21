import { emptyEl, buildMovieGrid, debounce } from '/utils/ui.js';
import { formatDate } from '/utils/format.js';
import { posterUrl } from '/utils/images.js';
import {
   getCollections,
   getCachedMovie,
   getCollectionCoverMovie,
   deleteCollection,
   duplicateCollection,
   moveCollection,
   watchCollections,
   unwatch,
} from '/utils/vault.js';
import { openCollectionFormModal, openConfirmModal } from '/utils/modals.js';

const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function textBtn(text, variant, onClick) {
   const b = document.createElement('button');
   b.type = 'button';
   b.className = `fv-btn fv-btn--${variant} vcol__btn`;
   b.textContent = text;
   b.addEventListener('click', onClick);
   return b;
}

function arrowBtn(glyph, label, disabled, onClick) {
   const b = document.createElement('button');
   b.type = 'button';
   b.className = 'vcol__arrow';
   b.textContent = glyph;
   b.title = label;
   b.setAttribute('aria-label', label);
   b.disabled = !!disabled;
   if (!disabled) b.addEventListener('click', onClick);
   return b;
}

export default class VaultView extends HTMLElement {
   static props = {};

   constructor(props) {
      super();
      slice.attachTemplate(this);
      this.$nav = this.querySelector('.view-nav');
      this.$new = this.querySelector('.vault__new');
      this.$toolbar = this.querySelector('.vault__toolbar');
      this.$search = this.querySelector('.vault__search-input');
      this.$sort = this.querySelector('.vault__sort-select');
      this.$list = this.querySelector('.vault__list');
      slice.controller.setComponentProps(this, props);
      this._rtoken = 0;
      this._watching = false;
      this._query = '';
      this._sort = 'custom';
   }

   async init() {
      const nav = await slice.build('TopNav');
      this.$nav.appendChild(nav);
      this.$new.addEventListener('click', () => openCollectionFormModal({}));

      this.$search.addEventListener(
         'input',
         debounce(() => {
            this._query = this.$search.value;
            this.renderCollections();
         }, 200)
      );
      this.$sort.addEventListener('change', () => {
         this._sort = this.$sort.value;
         this.renderCollections();
      });

      await this.renderCollections();
   }

   connectedCallback() {
      if (this._watching || !window.slice?.context?.has?.('vault')) return;
      this._watching = true;
      watchCollections(this, () => this.renderCollections());
   }

   disconnectedCallback() {
      this._watching = false;
      unwatch(this);
   }

   async update() {
      await this.renderCollections();
   }

   applyFilters(collections) {
      const q = norm(this._query).trim();
      let list = q
         ? collections.filter((c) => norm(c.name).includes(q) || norm(c.description).includes(q))
         : [...collections];

      switch (this._sort) {
         case 'name':
            list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
            break;
         case 'recent':
            list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
            break;
         case 'count':
            list.sort((a, b) => b.movieIds.length - a.movieIds.length);
            break;

      }
      return list;
   }

   async renderCollections() {
      const token = ++this._rtoken;
      const all = getCollections();

      this.$toolbar.hidden = all.length === 0;

      if (!all.length) {
         this.$list.innerHTML = '';
         this.$list.appendChild(emptyEl('Aun no tienes colecciones. Crea una para empezar.'));
         return;
      }

      const canReorder = this._sort === 'custom' && !this._query.trim();
      const visible = this.applyFilters(all);

      if (!visible.length) {
         this.$list.innerHTML = '';
         this.$list.appendChild(emptyEl(`No hay colecciones que coincidan con "${this._query.trim()}".`));
         return;
      }

      const frag = document.createDocumentFragment();
      for (let i = 0; i < visible.length; i++) {
         const block = await this.collectionBlock(visible[i], { index: i, total: visible.length, canReorder });
         if (token !== this._rtoken) return;
         frag.appendChild(block);
      }
      this.$list.innerHTML = '';
      this.$list.appendChild(frag);
   }

   async collectionBlock(col, { index, total, canReorder }) {
      const section = document.createElement('section');
      section.className = 'vcol';
      section.style.setProperty('--vcol-color', col.color || 'var(--primary)');

      const count = col.movieIds.length;
      const head = document.createElement('div');
      head.className = 'vcol__head';

      const cover = document.createElement('div');
      cover.className = 'vcol__cover';
      const coverMovie = getCollectionCoverMovie(col);
      const coverUrl = coverMovie ? posterUrl(coverMovie.poster_path, 'w154') : null;
      const fillInitial = () => {
         cover.classList.add('vcol__cover--empty');
         cover.textContent = (col.name || '?').charAt(0).toUpperCase();
      };
      if (coverUrl) {
         const img = document.createElement('img');
         img.src = coverUrl;
         img.alt = '';
         img.loading = 'lazy';
         img.addEventListener('error', () => {
            img.remove();
            fillInitial();
         });
         cover.appendChild(img);
      } else {
         fillInitial();
      }

      const meta = document.createElement('div');
      meta.className = 'vcol__meta';
      meta.innerHTML = `
         <div class="vcol__title-row">
            <span class="vcol__dot"></span>
            <h2 class="vcol__name"></h2>
            <span class="fv-chip vcol__count">${count} ${count === 1 ? 'pelicula' : 'peliculas'}</span>
         </div>
         <div class="vcol__sub"></div>`;
      meta.querySelector('.vcol__name').textContent = col.name;
      meta.querySelector('.vcol__sub').textContent =
         (col.description ? col.description + ' · ' : '') + 'Creada el ' + formatDate(col.createdAt);

      const actions = document.createElement('div');
      actions.className = 'vcol__actions';

      if (canReorder && total > 1) {
         const reorder = document.createElement('div');
         reorder.className = 'vcol__reorder';
         reorder.append(
            arrowBtn('▲', 'Subir colección', index === 0, () => moveCollection(col.id, -1)),
            arrowBtn('▼', 'Bajar colección', index === total - 1, () => moveCollection(col.id, +1))
         );
         actions.appendChild(reorder);
      }

      actions.append(
         textBtn('Editar', 'ghost', () => openCollectionFormModal({ collection: col })),
         textBtn('Duplicar', 'ghost', () => duplicateCollection(col.id)),
         textBtn('Eliminar', 'danger', () =>
            openConfirmModal({
               title: 'Eliminar colección',
               message: `¿Eliminar la colección "${col.name}"? Esta acción no se puede deshacer.`,
               confirmText: 'Eliminar',
               onConfirm: () => deleteCollection(col.id),
            })
         )
      );

      head.append(cover, meta, actions);
      section.appendChild(head);

      const movies = col.movieIds.map((id) => getCachedMovie(id)).filter(Boolean);
      if (!movies.length) {
         section.appendChild(emptyEl('Coleccion vacia. Guarda peliculas desde Descubrir.'));
      } else {
         section.appendChild(await buildMovieGrid(movies, { collectionId: col.id }));
      }

      return section;
   }
}

customElements.define('slice-vault-view', VaultView);
