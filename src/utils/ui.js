export function spinnerEl() {
   const el = document.createElement('div');
   el.className = 'fv-spinner';
   return el;
}

export function emptyEl(message) {
   const el = document.createElement('div');
   el.className = 'fv-empty';
   el.textContent = message;
   return el;
}

export async function buildMovieGrid(movies, extraProps = {}) {
   const grid = document.createElement('div');
   grid.className = 'fv-grid';
   for (const movie of movies) {
      const card = await slice.build('MovieCard', { movie, ...extraProps });
      if (card) grid.appendChild(card);
   }
   return grid;
}

export async function buildMovieRow(movies, extraProps = {}) {
   const row = document.createElement('div');
   row.className = 'fv-row';
   for (const movie of movies) {
      const card = await slice.build('MovieCard', { movie, ...extraProps });
      if (card) row.appendChild(card);
   }
   return row;
}

export function debounce(fn, ms = 350) {
   let t;
   return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
   };
}
