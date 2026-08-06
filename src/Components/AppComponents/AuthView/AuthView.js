import { supabase } from '/utils/supabaseClient.js';
import { API_BASE } from '/utils/apiConfig.js';

const USERNAME_PATTERN = /^[a-zA-Z0-9_.]{3,20}$/;

async function checkUsernameAvailable(username) {
   const res = await fetch(`${API_BASE}/api/users/check-username?username=${encodeURIComponent(username)}`);
   if (!res.ok) throw new Error('No se pudo verificar el nombre de usuario.');
   return res.json();
}

// La verificación de credenciales cuando se ingresa un username corre en el
// backend (con la clave de servicio) en vez de resolver el correo real en el
// navegador: así, probar con un username no revela si existe ni a qué correo
// pertenece — se responde igual de genérico que un correo/contraseña inválidos.
async function loginWithIdentifier(identifier, password) {
   const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password }),
   });
   const data = await res.json().catch(() => ({}));
   if (!res.ok) throw new Error(data.error || 'Correo o contraseña incorrectos.');
   return data.session;
}

const PASSWORD_RULES = [
   { key: 'length', label: '8 caracteres', test: (p) => p.length >= 8 },
   { key: 'upper', label: 'una mayúscula', test: (p) => /[A-Z]/.test(p) },
   { key: 'lower', label: 'una minúscula', test: (p) => /[a-z]/.test(p) },
   { key: 'number', label: 'un número', test: (p) => /[0-9]/.test(p) },
   { key: 'special', label: 'un carácter especial', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

function checkPassword(value) {
   const missing = PASSWORD_RULES.filter((rule) => !rule.test(value));
   return { missing, allValid: missing.length === 0 };
}

export default class AuthView extends HTMLElement {
   static props = {};

   constructor(props) {
      super();
      slice.attachTemplate(this);
      this.$tabsWrap = this.querySelector('.auth__tabs');
      this.$tabs = [...this.querySelectorAll('.auth__tab')];
      this.$subtitle = this.querySelector('.auth__subtitle');
      this.$form = this.querySelector('.auth__form');

      this.$nameRow = this.querySelector('.auth__row');
      this.$username = this.querySelector('input[name="username"]');
      this.$usernameHint = this.$nameRow.querySelector('.auth__field-hint');
      this._usernameCheckToken = 0;

      this.$email = this.querySelector('input[name="email"]');
      this.$emailLabelText = this.querySelector('.auth__email-label-text');

      this.$passwordLabel = this.querySelector('.auth__label--password');
      this.$password = this.querySelector('input[name="password"]');
      this.$passwordHint = this.$passwordLabel.querySelector('.auth__password-hint');
      this.$forgotLink = this.querySelector('.auth__forgot-link');

      this.$newPasswordLabel = this.querySelector('.auth__label--reset-only');
      this.$newPassword = this.querySelector('input[name="newPassword"]');
      this.$newPasswordHint = this.$newPasswordLabel.querySelector('.auth__password-hint');

      this.$confirmLabel = this.$form.querySelector('input[name="confirmPassword"]').closest('.auth__label');
      this.$confirmPassword = this.querySelector('input[name="confirmPassword"]');

      this.$termsLabel = this.querySelector('.auth__checkbox');
      this.$terms = this.querySelector('input[name="terms"]');

      this.$error = this.querySelector('.auth__error');
      this.$submit = this.querySelector('.auth__submit');
      this.$backLink = this.querySelector('.auth__back-link');
      this.$hint = this.querySelector('.auth__hint');

      slice.controller.setComponentProps(this, props);
      this._mode = 'login';
   }

   async init() {
      const isRecovery = window.location.hash.includes('type=recovery') || window.location.search.includes('type=recovery');

      if (isRecovery) {
         this.setMode('recovery');
      } else {
         const { data } = await supabase.auth.getSession();
         if (data.session) {
            slice.router.navigate('/');
            return;
         }
         this.setMode('login');
      }

      this.$tabs.forEach((tab) => tab.addEventListener('click', () => this.setMode(tab.dataset.mode)));
      this.$forgotLink.addEventListener('click', (e) => {
         e.preventDefault();
         this.setMode('forgot');
      });
      this.$backLink.addEventListener('click', (e) => {
         e.preventDefault();
         this.setMode('login');
      });
      this.$form.addEventListener('submit', (e) => this.submit(e));

      this.querySelectorAll('.auth__toggle-visibility').forEach((btn) => {
         btn.addEventListener('click', () => this.toggleVisibility(btn));
      });

      this.$password.addEventListener('input', () => {
         if (this._mode !== 'signup') return;
         this.onPasswordInput(this.$password.value, this.$passwordHint);
      });
      this.$newPassword.addEventListener('input', () => this.onPasswordInput(this.$newPassword.value, this.$newPasswordHint));

      this.$username.addEventListener('input', () => {
         if (this._mode !== 'signup') return;
         this.onUsernameInput(this.$username.value.trim());
      });
   }

   onUsernameInput(username) {
      clearTimeout(this._usernameDebounce);
      this.$usernameHint.classList.remove('is-valid');

      if (!username) {
         this.$usernameHint.textContent = '';
         return;
      }
      if (!USERNAME_PATTERN.test(username)) {
         this.$usernameHint.textContent = 'Usa 3-20 letras, números, "_" o ".".';
         return;
      }

      this.$usernameHint.textContent = 'Verificando disponibilidad…';
      const token = ++this._usernameCheckToken;
      this._usernameDebounce = setTimeout(async () => {
         try {
            const { available } = await checkUsernameAvailable(username);
            if (token !== this._usernameCheckToken) return;
            if (available) {
               this.$usernameHint.textContent = 'Disponible.';
               this.$usernameHint.classList.add('is-valid');
            } else {
               this.$usernameHint.textContent = 'Ese nombre de usuario ya está en uso.';
            }
         } catch {
            if (token !== this._usernameCheckToken) return;
            this.$usernameHint.textContent = 'No se pudo verificar el nombre de usuario.';
         }
      }, 400);
   }

   toggleVisibility(btn) {
      const input = this.querySelector(`input[name="${btn.dataset.target}"]`);
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
      btn.classList.toggle('is-active', show);
   }

   onPasswordInput(value, hintEl) {
      if (!value) {
         hintEl.textContent = '';
         return;
      }
      const { missing } = checkPassword(value);
      hintEl.textContent = missing.length ? `Falta: ${missing.map((r) => r.label).join(', ')}.` : '';
   }

   setMode(mode) {
      this._mode = mode;
      this.$error.textContent = '';
      this.$hint.textContent = '';

      const isLogin = mode === 'login';
      const isSignup = mode === 'signup';
      const isForgot = mode === 'forgot';
      const isRecovery = mode === 'recovery';

      this.$tabsWrap.hidden = isForgot || isRecovery;
      this.$tabs.forEach((tab) => tab.classList.toggle('is-active', tab.dataset.mode === mode));

      this.$nameRow.hidden = !isSignup;
      this.$username.required = isSignup;
      if (!isSignup) {
         this.$username.value = '';
         this.$usernameHint.textContent = '';
         this.$usernameHint.classList.remove('is-valid');
      }

      this.$email.closest('.auth__label').hidden = isRecovery;
      this.$email.required = !isRecovery;
      // Solo el login acepta nombre de usuario además de correo: signUp/reset
      // de contraseña de Supabase Auth necesitan un correo real, así que ahí
      // el campo se mantiene como <input type="email">.
      this.$email.type = isLogin ? 'text' : 'email';
      this.$emailLabelText.textContent = isLogin ? 'Correo o nombre de usuario' : 'Correo';
      this.$email.placeholder = isLogin ? 'tu@correo.com o nombre de usuario' : 'tu@correo.com';

      this.$passwordLabel.hidden = isForgot || isRecovery;
      this.$password.required = isLogin || isSignup;
      this.$forgotLink.hidden = !isLogin;

      this.$newPasswordLabel.hidden = !isRecovery;
      this.$newPassword.required = isRecovery;

      this.$confirmLabel.hidden = !(isSignup || isRecovery);
      this.$confirmPassword.required = isSignup || isRecovery;

      this.$termsLabel.hidden = !isSignup;
      this.$terms.required = isSignup;

      this.$backLink.hidden = !(isForgot || isRecovery);

      this.$password.value = '';
      this.$newPassword.value = '';
      this.$confirmPassword.value = '';
      this.onPasswordInput('', this.$passwordHint);
      this.onPasswordInput('', this.$newPasswordHint);

      if (isLogin) {
         this.$subtitle.textContent = '';
         this.$submit.textContent = 'Iniciar sesión';
         this.$password.autocomplete = 'current-password';
      } else if (isSignup) {
         this.$subtitle.textContent = '';
         this.$submit.textContent = 'Crear cuenta';
         this.$password.autocomplete = 'new-password';
      } else if (isForgot) {
         this.$subtitle.textContent = 'Te enviaremos un enlace para restablecer tu contraseña.';
         this.$submit.textContent = 'Enviar enlace';
      } else if (isRecovery) {
         this.$subtitle.textContent = 'Elige una nueva contraseña para tu cuenta.';
         this.$submit.textContent = 'Guardar contraseña';
      }
   }

   async submit(e) {
      e.preventDefault();
      this.$error.textContent = '';
      this.$hint.textContent = '';

      if (this._mode === 'login') return this.submitLogin();
      if (this._mode === 'signup') return this.submitSignup();
      if (this._mode === 'forgot') return this.submitForgot();
      if (this._mode === 'recovery') return this.submitRecovery();
   }

   async submitLogin() {
      const identifier = this.$email.value.trim();
      const password = this.$password.value;
      if (!identifier || !password) {
         this.$error.textContent = 'Completa tu correo/usuario y contraseña.';
         return;
      }

      this.$submit.disabled = true;
      try {
         const session = await loginWithIdentifier(identifier, password);
         const { error } = await supabase.auth.setSession({
            access_token: session.access_token,
            refresh_token: session.refresh_token,
         });
         if (error) throw error;
         slice.router.navigate('/');
      } catch (err) {
         this.$error.textContent = translateAuthError(err.message);
      } finally {
         this.$submit.disabled = false;
      }
   }

   async submitSignup() {
      const username = this.$username.value.trim();
      const email = this.$email.value.trim();
      const password = this.$password.value;
      const confirmPassword = this.$confirmPassword.value;

      if (!username) {
         this.$error.textContent = 'Ingresa un nombre de usuario.';
         return;
      }
      if (!USERNAME_PATTERN.test(username)) {
         this.$error.textContent = 'El nombre de usuario debe tener 3-20 caracteres (letras, números, "_" o ".").';
         return;
      }
      if (!email) {
         this.$error.textContent = 'Ingresa un correo válido.';
         return;
      }
      if (!checkPassword(password).allValid) {
         this.$error.textContent = 'La contraseña no cumple con todos los requisitos de seguridad.';
         return;
      }
      if (password !== confirmPassword) {
         this.$error.textContent = 'Las contraseñas no coinciden.';
         return;
      }
      if (!this.$terms.checked) {
         this.$error.textContent = 'Debes aceptar los términos de uso para continuar.';
         return;
      }

      this.$submit.disabled = true;
      try {
         const { available } = await checkUsernameAvailable(username);
         if (!available) {
            this.$error.textContent = 'Ese nombre de usuario ya está en uso.';
            return;
         }

         const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
               data: { username },
            },
         });
         if (error) throw error;

         if (data.session) {
            slice.router.navigate('/');
            return;
         }

         this.$hint.textContent = 'Cuenta creada. Revisa tu correo para confirmarla y luego entra.';
         this.setMode('login');
      } catch (err) {
         this.$error.textContent = translateAuthError(err.message);
      } finally {
         this.$submit.disabled = false;
      }
   }

   async submitForgot() {
      const email = this.$email.value.trim();
      if (!email) {
         this.$error.textContent = 'Ingresa el correo asociado a tu cuenta.';
         return;
      }

      this.$submit.disabled = true;
      try {
         const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}${window.location.pathname}`,
         });
         if (error) throw error;
         this.$hint.textContent = 'Si el correo existe, te enviamos un enlace para restablecer tu contraseña.';
      } catch (err) {
         this.$error.textContent = translateAuthError(err.message);
      } finally {
         this.$submit.disabled = false;
      }
   }

   async submitRecovery() {
      const newPassword = this.$newPassword.value;
      const confirmPassword = this.$confirmPassword.value;

      if (!checkPassword(newPassword).allValid) {
         this.$error.textContent = 'La contraseña no cumple con todos los requisitos de seguridad.';
         return;
      }
      if (newPassword !== confirmPassword) {
         this.$error.textContent = 'Las contraseñas no coinciden.';
         return;
      }

      this.$submit.disabled = true;
      try {
         const { error } = await supabase.auth.updateUser({ password: newPassword });
         if (error) throw error;
         slice.router.navigate('/');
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
      'Email not confirmed': 'Debes confirmar tu correo antes de entrar.',
      'Unable to validate email address: invalid format': 'El formato del correo no es válido.',
      'For security purposes, you can only request this after 60 seconds.':
         'Por seguridad, espera 60 segundos antes de volver a intentarlo.',
      'Auth session missing!': 'El enlace expiró o no es válido. Solicita uno nuevo.',
   };
   return known[message] || message;
}

customElements.define('slice-auth-view', AuthView);
