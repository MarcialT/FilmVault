export default class NotFoundView extends HTMLElement {
   static props = {};

   constructor(props) {
      super();
      slice.attachTemplate(this);
      this.$nav = this.querySelector('.view-nav');
      this.$home = this.querySelector('.notfound__home');
      slice.controller.setComponentProps(this, props);
   }

   async init() {
      const nav = await slice.build('TopNav');
      this.$nav.appendChild(nav);
      this.$home.addEventListener('click', () => slice.router.navigate('/'));
   }
}

customElements.define('slice-not-found-view', NotFoundView);
