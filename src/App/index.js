import '/Slice/Slice.js';
import { initVault } from '/utils/vault.js';

initVault();

slice.router.afterEach((to) => {
   document.title = to?.metadata?.title ?? 'FilmVault';
   document.querySelectorAll('slice-modal').forEach((m) => m.close?.());
});

await slice.router.start();
