function button(text, variant, onClick) {
   const b = document.createElement('button');
   b.type = 'button';
   b.className = `fv-btn fv-btn--${variant}`;
   b.textContent = text;
   b.addEventListener('click', onClick);
   return b;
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
