import { supabase } from '/utils/supabaseClient.js';

export default class AuthView extends HTMLElement {
   static props = {};

   constructor(props) {
      super();
      slice.attachTemplate(this);
      this.$tabs = [...this.querySelectorAll('.auth__tab')];
      this.$form = this.querySelector('.auth__form');
      this.$email = this.querySelector('input[name="email"]');
      this.$password = this.querySelector('input[name="password"]');
      this.$error = this.querySelector('.auth__error');
      this.$submit = this.querySelector('.auth__submit');
      this.$hint = this.querySelector('.auth__hint');
      slice.controller.setComponentProps(this, props);
      this._mode = 'login';
   }

   async init() {
      const { data } = await supabase.auth.getSession();
      if (data.session) {
         slice.router.navigate('/');
         return;
      }

      this.$tabs.forEach((tab) => tab.addEventListener('click', () => this.setMode(tab.dataset.mode)));
      this.$form.addEventListener('submit', (e) => this.submit(e));
   }

   setMode(mode) {
      this._mode = mode;
      this.$tabs.forEach((tab) => tab.classList.toggle('is-active', tab.dataset.mode === mode));
      this.$submit.textContent = mode === 'login' ? 'Entrar' : 'Crear cuenta';
      this.$password.autocomplete = mode === 'login' ? 'current-password' : 'new-password';
      this.$error.textContent = '';
      this.$hint.textContent = '';
   }

   async submit(e) {
      e.preventDefault();
      const email = this.$email.value.trim();
      const password = this.$password.value;
      this.$error.textContent = '';
      this.$hint.textContent = '';
      this.$submit.disabled = true;

      try {
         if (this._mode === 'login') {
            const { error } = await supabase.auth.signInWithPassword({ email, password });
            if (error) throw error;
            slice.router.navigate('/');
            return;
         }

         const { data, error } = await supabase.auth.signUp({ email, password });
         if (error) throw error;

         if (data.session) {
            slice.router.navigate('/');
            return;
         }

         // Confirmación de email activada en Supabase: todavía no hay sesión.
         this.$hint.textContent = 'Cuenta creada. Revisa tu correo para confirmarla y luego entra.';
         this.setMode('login');
      } catch (err) {
         this.$error.textContent = translateAuthError(err.message);
      } finally {
         this.$submit.disabled = false;
      }
   }
}

function translateAuthError(message) {
   const known = {
      'Invalid login credentials': 'Correo o contraseña incorrectos.',
      'User already registered': 'Ya existe una cuenta con ese correo.',
      'Password should be at least 6 characters': 'La contraseña debe tener al menos 6 caracteres.',
   };
   return known[message] || message;
}

customElements.define('slice-auth-view', AuthView);
