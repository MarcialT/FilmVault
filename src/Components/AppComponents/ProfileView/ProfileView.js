import { supabase } from '/utils/supabaseClient.js';
import { formatDate } from '/utils/format.js';
import { apiFetch, API_BASE } from '/utils/apiConfig.js';
import { getFavoritesCollection, getAllReviews, watchCollections, watchReviews, unwatch } from '/utils/vault.js';
import { openConfirmModal } from '/utils/modals.js';

const USERNAME_PATTERN = /^[a-zA-Z0-9_.]{3,20}$/;
const MAX_AVATAR_BYTES = 3 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const PASSWORD_RULES = [
   { key: 'length', label: '8 caracteres', test: (p) => p.length >= 8 },
   { key: 'upper', label: 'una mayúscula', test: (p) => /[A-Z]/.test(p) },
   { key: 'lower', label: 'una minúscula', test: (p) => /[a-z]/.test(p) },
   { key: 'number', label: 'un número', test: (p) => /[0-9]/.test(p) },
   { key: 'special', label: 'un carácter especial', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

function passwordMissingRules(value) {
   return PASSWORD_RULES.filter((rule) => !rule.test(value)).map((rule) => rule.label);
}

async function checkUsernameAvailable(username) {
   const res = await fetch(`${API_BASE}/api/users/check-username?username=${encodeURIComponent(username)}`);
   if (!res.ok) throw new Error('No se pudo verificar el nombre de usuario.');
   return res.json();
}

function labeledInput(labelText, { type = 'text', value = '', placeholder = '', autocomplete = '' } = {}) {
   const label = document.createElement('label');
   label.className = 'modal__label';
   label.textContent = labelText;
   const input = document.createElement('input');
   input.className = 'modal__input';
   input.type = type;
   input.value = value;
   input.placeholder = placeholder;
   input.autocomplete = autocomplete;
   label.appendChild(input);
   return { label, input };
}

function modalButton(text, variant) {
   const b = document.createElement('button');
   b.type = 'button';
   b.className = `fv-btn fv-btn--${variant}`;
   b.textContent = text;
   return b;
}

export default class ProfileView extends HTMLElement {
   static props = {};

   constructor(props) {
      super();
      slice.attachTemplate(this);
      this.$nav = this.querySelector('.view-nav');
      this.$avatar = this.querySelector('.profile__avatar');
      this.$avatarEdit = this.querySelector('.profile__avatar-edit');
      this.$avatarInput = this.querySelector('.profile__avatar-input');
      this.$username = this.querySelector('.profile__username');
      this.$email = this.querySelector('.profile__email');
      this.$since = this.querySelector('.profile__since');
      this.$banner = this.querySelector('.profile__banner');
      this.$stats = {
         favorites: this.querySelector('[data-stat="favorites"]'),
         reviews: this.querySelector('[data-stat="reviews"]'),
      };
      this.$usernameValue = this.querySelector('[data-row="username"] .profile__row-value');
      this.$emailValue = this.querySelector('[data-row="email"] .profile__row-value');
      this.$usernameEdit = this.querySelector('[data-row="username"] .profile__row-edit');
      this.$emailEdit = this.querySelector('[data-row="email"] .profile__row-edit');
      this.$passwordEdit = this.querySelector('[data-row="password"] .profile__row-edit');
      this.$logout = this.querySelector('.profile__logout');
      slice.controller.setComponentProps(this, props);
      this._watching = false;
      this._profile = null;
   }

   async init() {
      const nav = await slice.build('TopNav');
      this.$nav.appendChild(nav);

      this._profile = await apiFetch('/api/users/me');
      this.renderIdentity();
      this.renderStats();

      this.$avatarEdit.addEventListener('click', () => this.$avatarInput.click());
      this.$avatarInput.addEventListener('change', () => this.onAvatarSelected());

      this.$usernameEdit.addEventListener('click', () => this.openUsernameModal());
      this.$emailEdit.addEventListener('click', () => this.openEmailModal());
      this.$passwordEdit.addEventListener('click', () => this.openChangePasswordModal());

      this.$logout.addEventListener('click', () =>
         openConfirmModal({
            title: 'Cerrar sesión',
            message: '¿Seguro que quieres cerrar sesión?',
            confirmText: 'Cerrar sesión',
            onConfirm: () => supabase.auth.signOut(),
         })
      );
   }

   connectedCallback() {
      if (this._watching || !window.slice?.context?.has?.('vault')) return;
      this._watching = true;
      watchCollections(this, () => this.renderStats());
      watchReviews(this, () => this.renderStats());
   }

   disconnectedCallback() {
      this._watching = false;
      unwatch(this);
   }

   showBanner(message, { error = false } = {}) {
      this.$banner.textContent = message;
      this.$banner.hidden = !message;
      this.$banner.classList.toggle('is-error', error);
   }

   renderIdentity() {
      const { username, email, avatarUrl, createdAt } = this._profile;

      this.$avatar.innerHTML = '';
      if (avatarUrl) {
         const img = document.createElement('img');
         img.src = avatarUrl;
         img.alt = username || '';
         this.$avatar.appendChild(img);
      } else {
         this.$avatar.textContent = (username || email || '?').charAt(0).toUpperCase();
      }

      this.$username.textContent = username || 'Usuario';
      this.$usernameValue.textContent = username || '—';
      this.$email.textContent = email || '';
      this.$emailValue.textContent = email || '—';
      this.$since.textContent = createdAt ? `Miembro desde ${formatDate(createdAt)}` : '';
   }

   renderStats() {
      const favorites = getFavoritesCollection();
      const reviews = getAllReviews();

      this.$stats.favorites.textContent = favorites?.movieIds.length || 0;
      this.$stats.reviews.textContent = reviews.length;
   }

   async onAvatarSelected() {
      const file = this.$avatarInput.files[0];
      this.$avatarInput.value = '';
      if (!file) return;

      if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
         this.showBanner('La imagen debe ser PNG, JPEG o WEBP.', { error: true });
         return;
      }
      if (file.size > MAX_AVATAR_BYTES) {
         this.showBanner('La imagen no puede pesar más de 3MB.', { error: true });
         return;
      }

      this.showBanner('');
      this.$avatarEdit.disabled = true;
      try {
         const form = new FormData();
         form.append('avatar', file);
         const { avatarUrl } = await apiFetch('/api/users/me/avatar', { method: 'POST', body: form });
         this._profile.avatarUrl = avatarUrl;
         this.renderIdentity();
      } catch (err) {
         this.showBanner(err.message, { error: true });
      } finally {
         this.$avatarEdit.disabled = false;
      }
   }

   async openUsernameModal() {
      const currentUsername = this._profile.username || '';
      const modal = await slice.build('Modal', { title: 'Cambiar nombre de usuario' });

      const { label, input } = labeledInput('Nombre de usuario', {
         value: currentUsername,
         placeholder: 'ana_garcia',
         autocomplete: 'username',
      });
      const hint = document.createElement('p');
      hint.className = 'auth__field-hint';
      hint.style.margin = '-8px 0 0';

      modal.$body.append(label, hint);

      let checkToken = 0;
      let lastChecked = { value: currentUsername.toLowerCase(), available: true };
      input.addEventListener('input', () => {
         const value = input.value.trim();
         clearTimeout(this._usernameDebounce);
         hint.classList.remove('is-valid');

         if (!value) {
            hint.textContent = '';
            return;
         }
         if (!USERNAME_PATTERN.test(value)) {
            hint.textContent = 'Usa 3-20 letras, números, "_" o ".".';
            return;
         }
         if (value.toLowerCase() === currentUsername.toLowerCase()) {
            hint.textContent = '';
            return;
         }

         hint.textContent = 'Verificando disponibilidad…';
         const token = ++checkToken;
         this._usernameDebounce = setTimeout(async () => {
            try {
               const { available } = await checkUsernameAvailable(value);
               if (token !== checkToken) return;
               lastChecked = { value: value.toLowerCase(), available };
               if (available) {
                  hint.textContent = 'Disponible.';
                  hint.classList.add('is-valid');
               } else {
                  hint.textContent = 'Ese nombre de usuario ya está en uso.';
               }
            } catch {
               if (token !== checkToken) return;
               hint.textContent = 'No se pudo verificar el nombre de usuario.';
            }
         }, 400);
      });

      const cancelBtn = modalButton('Cancelar', 'ghost');
      cancelBtn.addEventListener('click', () => modal.close());

      const submitBtn = modalButton('Guardar', 'primary');
      submitBtn.addEventListener('click', async () => {
         const value = input.value.trim();
         if (!USERNAME_PATTERN.test(value)) {
            hint.textContent = 'Usa 3-20 letras, números, "_" o ".".';
            return;
         }
         if (value.toLowerCase() !== currentUsername.toLowerCase() && lastChecked.value === value.toLowerCase() && !lastChecked.available) {
            hint.textContent = 'Ese nombre de usuario ya está en uso.';
            return;
         }

         submitBtn.disabled = true;
         try {
            await apiFetch('/api/users/me', { method: 'PATCH', body: { username: value } });
            this._profile.username = value;
            this.renderIdentity();
            modal.close();
         } catch (err) {
            hint.textContent = err.message;
         } finally {
            submitBtn.disabled = false;
         }
      });

      modal.$footer.append(cancelBtn, submitBtn);
      modal.open();
   }

   async openEmailModal() {
      const modal = await slice.build('Modal', { title: 'Cambiar correo' });

      const { label, input } = labeledInput('Nuevo correo', {
         type: 'email',
         placeholder: 'tu@correo.com',
         autocomplete: 'email',
      });
      const error = document.createElement('p');
      error.className = 'modal__message';
      error.style.color = 'var(--danger)';

      modal.$body.append(label, error);

      const cancelBtn = modalButton('Cancelar', 'ghost');
      cancelBtn.addEventListener('click', () => modal.close());

      const submitBtn = modalButton('Guardar', 'primary');
      submitBtn.addEventListener('click', async () => {
         const value = input.value.trim();
         if (!value || !value.includes('@')) {
            error.textContent = 'Ingresa un correo válido.';
            return;
         }
         if (value.toLowerCase() === (this._profile.email || '').toLowerCase()) {
            error.textContent = 'Ese ya es tu correo actual.';
            return;
         }

         submitBtn.disabled = true;
         try {
            const { error: authError } = await supabase.auth.updateUser({ email: value });
            if (authError) throw authError;
            modal.close();
            this.showBanner(
               `Te enviamos un enlace de confirmación a ${value} (y a tu correo actual). El cambio se aplica cuando lo confirmes.`
            );
         } catch (err) {
            error.textContent = err.message;
         } finally {
            submitBtn.disabled = false;
         }
      });

      modal.$footer.append(cancelBtn, submitBtn);
      modal.open();
   }

   async openChangePasswordModal() {
      const modal = await slice.build('Modal', { title: 'Cambiar contraseña' });

      const { label: newLabel, input: newInput } = labeledInput('Nueva contraseña', {
         type: 'password',
         autocomplete: 'new-password',
      });
      const { label: confirmLabel, input: confirmInput } = labeledInput('Confirmar contraseña', {
         type: 'password',
         autocomplete: 'new-password',
      });

      const error = document.createElement('p');
      error.className = 'modal__message';
      error.style.color = 'var(--danger)';

      modal.$body.append(newLabel, confirmLabel, error);

      const cancelBtn = modalButton('Cancelar', 'ghost');
      cancelBtn.addEventListener('click', () => modal.close());

      const submitBtn = modalButton('Guardar', 'primary');
      submitBtn.addEventListener('click', async () => {
         const value = newInput.value;
         const missing = passwordMissingRules(value);
         if (missing.length) {
            error.textContent = `Falta: ${missing.join(', ')}.`;
            return;
         }
         if (value !== confirmInput.value) {
            error.textContent = 'Las contraseñas no coinciden.';
            return;
         }

         submitBtn.disabled = true;
         try {
            const { error: authError } = await supabase.auth.updateUser({ password: value });
            if (authError) throw authError;
            modal.close();
         } catch (err) {
            error.textContent = err.message;
         } finally {
            submitBtn.disabled = false;
         }
      });

      modal.$footer.append(cancelBtn, submitBtn);
      modal.open();
   }
}

customElements.define('slice-profile-view', ProfileView);
