const routes = [
   { path: '/login',       component: 'AuthView',        metadata: { title: 'FilmVault · Entrar' } },
   { path: '/',            component: 'DiscoverView',    metadata: { title: 'FilmVault · Descubrir' } },
   { path: '/vault',       component: 'VaultView',       metadata: { title: 'FilmVault · Mi Vault' } },
   { path: '/profile',     component: 'ProfileView',     metadata: { title: 'FilmVault · Perfil' } },
   { path: '/movie/${id}', component: 'MovieDetailView', metadata: { title: 'FilmVault · Pelicula' } },
   { path: '/404',         component: 'NotFoundView',    metadata: { title: 'FilmVault · No encontrado' } },
];

export default routes;
