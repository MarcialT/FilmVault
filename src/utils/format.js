export function uuid() {
   if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
   }

   return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

export function nowISO() {
   return new Date().toISOString();
}

export function formatDate(iso) {
   if (!iso) return '';
   try {
      return new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' }).format(
         new Date(iso)
      );
   } catch {
      return iso;
   }
}

export function year(releaseDate) {
   if (!releaseDate) return '—';
   return String(releaseDate).slice(0, 4);
}

export function rating10(value) {
   const n = Number(value);
   if (!Number.isFinite(n) || n <= 0) return null;
   return n.toFixed(1);
}
