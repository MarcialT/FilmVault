import '/Slice/Slice.js';
import { initVault, syncFromServer } from '/utils/vault.js';
import { supabase } from '/utils/supabaseClient.js';

initVault();

const PUBLIC_ROUTES = new Set(['/login']);

supabase.auth.onAuthStateChange((event) => {
   if (event === 'SIGNED_IN') syncFromServer();
   if (event === 'SIGNED_OUT') slice.router.navigate('/login');
});

// Sin este guard, cualquiera podía navegar directo a /vault o /movie/:id sin
// haber iniciado sesión (el backend rechazaría las llamadas, pero la UI se
// quedaría mostrando pantallas vacías/rotas en vez de mandar a /login).
slice.router.beforeEach(async (to, from, next) => {
   const { data } = await supabase.auth.getSession();
   const authed = !!data.session;

   if (!authed && !PUBLIC_ROUTES.has(to.path)) return next('/login');
   if (authed && PUBLIC_ROUTES.has(to.path)) return next('/');
   next();
});

slice.router.afterEach((to) => {
   document.title = to?.metadata?.title ?? 'FilmVault';
   document.querySelectorAll('slice-modal').forEach((m) => m.close?.());
});

await slice.router.start();
