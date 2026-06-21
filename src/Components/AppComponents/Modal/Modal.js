export default class Modal extends HTMLElement {
   static props = {
      title: { type: 'string', default: '' },
      onClose: { type: 'function', default: null },
   };

   constructor(props) {
      super();
      slice.attachTemplate(this);
      this.$backdrop = this.querySelector('.modal__backdrop');
      this.$dialog = this.querySelector('.modal__dialog');
      this.$title = this.querySelector('.modal__title');
      this.$close = this.querySelector('.modal__close');
      this.$body = this.querySelector('.modal__body');
      this.$footer = this.querySelector('.modal__footer');
      slice.controller.setComponentProps(this, props);
   }

   init() {
      this.$title.textContent = this.title || '';

      this.$close.addEventListener('click', () => this.close());
      this.$backdrop.addEventListener('click', (e) => {
         if (e.target === this.$backdrop) this.close();
      });
      this._onKey = (e) => {
         if (e.key === 'Escape') this.close();
      };
   }

   open() {
      document.body.appendChild(this);
      document.addEventListener('keydown', this._onKey);

      requestAnimationFrame(() => {
         this.classList.add('is-open');
         const focusable = this.$body.querySelector('input, textarea, button') || this.$close;
         focusable?.focus();
      });
   }

   close() {
      if (this._isClosing) return;
      this._isClosing = true;
      document.removeEventListener('keydown', this._onKey);
      this.classList.remove('is-open');
      if (typeof this.onClose === 'function') this.onClose();

      setTimeout(() => {
         this.remove();
         try {
            slice.controller.destroyComponent(this.sliceId);
         } catch (_) {

         }
      }, 180);
   }

   disconnectedCallback() {
      document.removeEventListener('keydown', this._onKey);
   }
}

customElements.define('slice-modal', Modal);
