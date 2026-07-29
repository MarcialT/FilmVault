const routes = [
   { path: '/login',       component: 'AuthView',        metadata: { title: 'FilmVault · Entrar' } },
   { path: '/',            component: 'DiscoverView',    metadata: { title: 'FilmVault · Descubrir' } },
   { path: '/vault',       component: 'VaultView',       metadata: { title: 'FilmVault · Mi Vault' } },
   { path: '/movie/${id}', component: 'MovieDetailView', metadata: { title: 'FilmVault · Pelicula' } },
   { path: '/404',         component: 'NotFoundView',    metadata: { title: 'FilmVault · No encontrado' } },
];

export default routes;
