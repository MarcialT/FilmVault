export default class StarRating extends HTMLElement {
   static props = {
      value: { type: 'number', default: 0 },
      readonly: { type: 'boolean', default: false },
      onChange: { type: 'function', default: null },
   };

   constructor(props) {
      super();
      slice.attachTemplate(this);
      this.$stars = this.querySelector('.stars');
      slice.controller.setComponentProps(this, props);
   }

   init() {
      this._current = Number(this.value) || 0;
      this.$buttons = [];

      for (let i = 1; i <= 5; i++) {
         const star = document.createElement('button');
         star.type = 'button';
         star.className = 'stars__star';
         star.dataset.value = i;
         star.textContent = '★';
         star.setAttribute('aria-label', `${i} de 5`);

         if (!this.readonly) {
            star.addEventListener('click', () => this.select(i));
            star.addEventListener('mouseenter', () => this.paint(i));
            star.addEventListener('mouseleave', () => this.paint(this._current));
         } else {
            star.classList.add('is-readonly');
         }

         this.$buttons.push(star);
         this.$stars.appendChild(star);
      }

      this.paint(this._current);
   }

   paint(n) {
      this.$buttons.forEach((b, idx) => b.classList.toggle('is-on', idx < n));
   }

   select(n) {
      this._current = n;
      this.paint(n);
      if (typeof this.onChange === 'function') this.onChange(n);
   }

   getValue() {
      return this._current;
   }

   setValue(n) {
      this._current = Number(n) || 0;
      this.paint(this._current);
   }
}

customElements.define('slice-star-rating', StarRating);
