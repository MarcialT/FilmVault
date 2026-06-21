import {
   getCollections,
   getCachedMovie,
   createCollection,
   updateCollection,
   isInCollection,
   toggleMovieInCollection,
   COLLECTION_PALETTE,
} from '/utils/vault.js';
import { posterUrl } from '/utils/images.js';

function labeledInput(labelText, { value = '', placeholder = '', maxLength = 60 } = {}) {
   const label = document.createElement('label');
   label.className = 'modal__label';
   label.textContent = labelText;
   const input = document.createElement('input');
   input.className = 'modal__input';
   input.value = value;
   input.placeholder = placeholder;
   input.maxLength = maxLength;
   label.appendChild(input);
   return { label, input };
}

function button(text, variant, onClick) {
   const b = document.createElement('button');
   b.type = 'button';
   b.className = `fv-btn fv-btn--${variant}`;
   b.textContent = text;
   b.addEventListener('click', onClick);
   return b;
}

function colorPicker(selected) {
   const field = document.createElement('div');
   field.className = 'modal__field';
   const label = document.createElement('span');
   label.className = 'modal__label-text';
   label.textContent = 'Color';
   const row = document.createElement('div');
   row.className = 'modal__swatches';

   let current = selected || COLLECTION_PALETTE[0];
   const swatches = [];
   COLLECTION_PALETTE.forEach((color) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'modal__swatch' + (color === current ? ' is-active' : '');
      b.style.setProperty('--swatch', color);
      b.setAttribute('aria-label', `Color ${color}`);
      b.addEventListener('click', () => {
         current = color;
         swatches.forEach((s) => s.classList.toggle('is-active', s === b));
      });
      swatches.push(b);
      row.appendChild(b);
   });

   field.append(label, row);
   return { el: field, get: () => current };
}

function coverPicker(collection) {
   const movies = collection.movieIds.map((id) => getCachedMovie(id)).filter((m) => m && m.poster_path);
   if (!movies.length) return null;

   const field = document.createElement('div');
   field.className = 'modal__field';
   const label = document.createElement('span');
   label.className = 'modal__label-text';
   label.textContent = 'Portada';
   const row = document.createElement('div');
   row.className = 'modal__covers';

   const fixed = movies.some((m) => m.id === String(collection.coverMovieId));
   let current = fixed ? String(collection.coverMovieId) : null;
   const options = [];
   const mark = () => options.forEach((o) => o.el.classList.toggle('is-active', o.value === current));

   const auto = document.createElement('button');
   auto.type = 'button';
   auto.className = 'modal__cover modal__cover--auto';
   auto.textContent = 'Auto';
   auto.addEventListener('click', () => { current = null; mark(); });
   options.push({ el: auto, value: null });
   row.appendChild(auto);

   movies.forEach((m) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'modal__cover';
      const img = document.createElement('img');
      img.src = posterUrl(m.poster_path, 'w154');
      img.alt = m.title || '';
      img.loading = 'lazy';
      b.appendChild(img);
      b.addEventListener('click', () => { current = m.id; mark(); });
      options.push({ el: b, value: m.id });
      row.appendChild(b);
   });

   mark();
   field.append(label, row);
   return { el: field, get: () => current };
}

export async function openCollectionFormModal({ collection = null, onDone = null } = {}) {
   const isEdit = !!collection;
   const modal = await slice.build('Modal', { title: isEdit ? 'Editar colección' : 'Nueva colección' });

   const name = labeledInput('Nombre', {
      value: collection?.name || '',
      placeholder: 'Ej: Clásicos',
      maxLength: 40,
   });
   const desc = labeledInput('Descripción (opcional)', {
      value: collection?.description || '',
      placeholder: 'Una breve descripción',
      maxLength: 80,
   });
   const color = colorPicker(collection?.color);
   modal.$body.append(name.label, desc.label, color.el);

   const cover = isEdit ? coverPicker(collection) : null;
   if (cover) modal.$body.appendChild(cover.el);

   name.input.addEventListener('input', () => {
      name.input.style.borderColor = '';
   });

   const submit = () => {
      const n = name.input.value.trim();
      if (!n) {
         name.input.focus();
         name.input.style.borderColor = 'var(--danger)';
         return;
      }
      if (isEdit) {
         const patch = { name: n, description: desc.input.value.trim(), color: color.get() };
         if (cover) patch.coverMovieId = cover.get();
         updateCollection(collection.id, patch);
      } else {
         createCollection(n, desc.input.value.trim(), color.get());
      }
      modal.close();
      onDone?.();
   };

   [name.input, desc.input].forEach((i) =>
      i.addEventListener('keydown', (e) => {
         if (e.key === 'Enter') submit();
      })
   );

   modal.$footer.append(
      button('Cancelar', 'ghost', () => modal.close()),
      button(isEdit ? 'Guardar cambios' : 'Crear', 'primary', submit)
   );
   modal.open();
}

export async function openConfirmModal({ title, message, confirmText = 'Eliminar', danger = true, onConfirm }) {
   const modal = await slice.build('Modal', { title });
   const p = document.createElement('p');
   p.className = 'modal__message';
   p.textContent = message;
   modal.$body.appendChild(p);

   modal.$footer.append(
      button('Cancelar', 'ghost', () => modal.close()),
      button(confirmText, danger ? 'danger' : 'primary', () => {
         modal.close();
         onConfirm?.();
      })
   );
   modal.open();
}

export async function openSaveToCollectionModal(movie, onChange) {
   const modal = await slice.build('Modal', { title: `Guardar “${movie.title}”` });

   const renderBody = () => {
      modal.$body.innerHTML = '';
      const cols = getCollections();

      if (!cols.length) {
         const msg = document.createElement('p');
         msg.className = 'modal__message';
         msg.textContent = 'Aún no tienes colecciones. Crea una para guardar la película.';
         modal.$body.appendChild(msg);
         modal.$body.appendChild(
            button('+ Nueva colección', 'primary', async () => {
               modal.close();

               await openCollectionFormModal({ onDone: () => openSaveToCollectionModal(movie, onChange) });
            })
         );
         return;
      }

      const list = document.createElement('div');
      list.className = 'modal__collections';
      cols.forEach((col) => {
         const active = isInCollection(col.id, movie.id);
         const row = document.createElement('div');
         row.className = 'modal-col' + (active ? ' is-active' : '');
         row.innerHTML = `<span class="modal-col__name"></span><span class="modal-col__check">${active ? '✓' : ''}</span>`;
         row.querySelector('.modal-col__name').textContent = col.name;
         row.addEventListener('click', () => {
            toggleMovieInCollection(col.id, movie);
            onChange?.();
            renderBody();
         });
         list.appendChild(row);
      });
      modal.$body.appendChild(list);
   };

   renderBody();
   modal.$footer.append(button('Listo', 'primary', () => modal.close()));
   modal.open();
}
