import { getCollections, watchCollections, unwatch } from '/utils/vault.js';

const LINKS = [
   { label: 'Descubrir', path: '/' },
   { label: 'Mi Vault', path: '/vault', badge: true },
];

export default class TopNav extends HTMLElement {
   constructor(props) {
      super();
      slice.attachTemplate(this);
      this.$brand = this.querySelector('.topnav__brand');
      this.$links = this.querySelector('.topnav__links');
      slice.controller.setComponentProps(this, props);
   }

   init() {
      const current = window.location.pathname;

      this.$brand.addEventListener('click', (e) => {
         e.preventDefault();
         slice.router.navigate('/');
      });

      LINKS.forEach((link) => {
         const a = document.createElement('a');
         a.className = 'topnav__link';
         a.href = link.path;
         a.textContent = link.label;

         const active = link.path === '/' ? current === '/' : current.startsWith(link.path);
         if (active) a.classList.add('is-active');

         if (link.badge) {
            this.$badge = document.createElement('span');
            this.$badge.className = 'topnav__badge';
            a.appendChild(this.$badge);
         }

         a.addEventListener('click', (e) => {
            e.preventDefault();
            slice.router.navigate(link.path);
         });

         this.$links.appendChild(a);
      });

      this.refreshBadge();
   }

   connectedCallback() {
      if (this._watching || !window.slice?.context?.has?.('vault')) return;
      this._watching = true;
      watchCollections(this, () => this.refreshBadge());
      this.refreshBadge();
   }

   disconnectedCallback() {
      this._watching = false;
      unwatch(this);
   }

   refreshBadge() {
      if (!this.$badge) return;
      const ids = new Set();
      getCollections().forEach((c) => c.movieIds.forEach((id) => ids.add(id)));
      const n = ids.size;
      this.$badge.textContent = n;
      this.$badge.style.display = n > 0 ? 'inline-flex' : 'none';
   }
}

customElements.define('slice-top-nav', TopNav);
