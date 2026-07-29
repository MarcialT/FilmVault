# 🎬 FilmVault

Catálogo personal de películas construido con **Slice.js**, el framework de
componentes del Ing. Victor Kneider.

> **Asignatura:** Programación Basada en Componentes · Universidad Rafael Urdaneta
> **Estudiante:** Marcial Trujillo · **C.I.:** 31.104.891 · **Período:** 2026B
> **Estado:** Versión final — las 3 vistas, el router con parámetros, el estado
> global persistente, los modales y el consumo de la API externa funcionan de
> extremo a extremo (verificado con pruebas E2E en navegador).

---

## ▶️ Cómo ejecutar

Necesitas **Node.js 20 o superior**. El proyecto usa el **flujo oficial de
Slice.js**: el framework y el CLI se instalan desde npm.

```bash
npm install     # solo la primera vez (descarga el framework + el CLI)
npm run dev     # arranca el servidor de desarrollo del CLI
```

Luego abre **http://localhost:3001** en el navegador.

> `npm install` ya se ejecutó, así que la carpeta `node_modules/` está lista y
> la app **funciona aunque no haya internet**. Solo necesitarías internet de
> nuevo si borras `node_modules/`.

### Otros comandos del CLI

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con recarga automática (puerto 3001). |
| `npm run build` | Empaqueta la app para producción. |
| `npm run component:create` | Genera un componente nuevo (carpeta `.js/.html/.css` + registro). |
| `npm run browse` / `npm run get` | Explora / instala componentes de la librería visual oficial. |

### Backend (obligatorio para datos reales y colecciones persistentes)

Desde esta versión, FilmVault **ya no llama a TMDB directamente ni guarda solo
en `localStorage`**: todo pasa por el backend en
[`../FilmVault-Backend`](../FilmVault-Backend), que persiste en PostgreSQL y
hace de proxy hacia TMDB (así la API key nunca viaja al navegador).

1. Levanta el backend (ver el README de `FilmVault-Backend`):
   ```bash
   cd ../FilmVault-Backend
   npm install && npm run migrate && npm run dev   # http://localhost:4000
   ```
2. En [`src/utils/apiConfig.js`](src/utils/apiConfig.js), la constante
   `API_BASE` ya apunta a `http://localhost:4000` cuando corres en
   `localhost` — no necesitas tocar nada para desarrollo local.
3. `localStorage` sigue usándose como **cache/offline-first**: la app arranca
   con el último estado conocido y se sincroniza con el backend en segundo
   plano (`initVault` en [`utils/vault.js`](src/utils/vault.js)). Si el
   backend no responde, sigues pudiendo navegar con los datos locales.

### Cuenta de usuario

FilmVault usa **Supabase Auth** (email + contraseña) — no hay modo anónimo.
La primera vez, entra a `/login`, pestaña **Crear cuenta**. Si tu proyecto de
Supabase tiene activa la confirmación de email (por defecto), revisa tu correo
antes de poder iniciar sesión. La URL y la clave pública de Supabase están en
[`src/utils/supabaseClient.js`](src/utils/supabaseClient.js).

---

## 🚀 Desplegar en Vercel

FilmVault es una SPA de front-end, así que se despliega como **sitio estático**.
El proyecto ya trae [`vercel.json`](vercel.json) y un script
[`scripts/build-vercel.mjs`](scripts/build-vercel.mjs) que ensambla la salida
(`dist-static/` = la app + el runtime de Slice.js).

**Antes de desplegar**, edita
[`src/utils/apiConfig.js`](src/utils/apiConfig.js) y reemplaza `PROD_BACKEND`
por la URL que te dé Railway al desplegar el backend:

```js
const PROD_BACKEND = 'https://TU-BACKEND.up.railway.app'; // <- pon aquí tu URL real de Railway
```

> Para apuntar un preview/staging a otro backend sin editar código, abre el
> sitio con `?api_base=https://mi-backend-staging.up.railway.app` una vez —
> queda recordado en `localStorage` de ese navegador.

**Opción A — CLI (la más rápida, sin necesidad de Git):**

```bash
npx vercel          # primera vez: inicia sesión y crea el proyecto (acepta los valores por defecto)
npx vercel --prod   # publica la versión de producción y te da la URL final
```

**Opción B — desde el panel de Vercel (con GitHub):** sube el repo a GitHub,
en <https://vercel.com/new> impórtalo y haz *Deploy* (Vercel detecta `vercel.json`
automáticamente).

> Recuerda además agregar la URL final de Vercel a la variable `CORS_ORIGIN`
> del backend en Railway, o el navegador bloqueará las peticiones por CORS.

---

## 🗺️ Vistas y rutas

| Ruta            | Vista             | Qué hace                                                                                   |
|-----------------|-------------------|--------------------------------------------------------------------------------------------|
| `/`             | `DiscoverView`    | Populares + tendencia semanal desde TMDB y **buscador en tiempo real**.                     |
| `/vault`        | `VaultView`       | Lista de **colecciones** con contadores; crear / eliminar colecciones y quitar películas.   |
| `/movie/${id}`  | `MovieDetailView` | Detalle completo + **guardar en colecciones** + **reseña personal** (crear/editar/eliminar). |
| `/404`          | `NotFoundView`    | Página para rutas inexistentes.                                                              |

La navegación es 100 % cliente mediante el **Router de Slice.js**
(parámetros dinámicos con la sintaxis `${id}`).

---

## 🧩 Cómo se mapea la propuesta al código

### Entidades

| Entidad        | Dónde vive                                                                 |
|----------------|---------------------------------------------------------------------------|
| **Movie**      | Llega normalizada desde [`TmdbService`](src/Components/Service/TmdbService/TmdbService.js); se cachea en el estado para el Vault. |
| **Collection** | Modelada en [`utils/vault.js`](src/utils/vault.js) (`id`, `name`, `description`, `createdAt`, `movieIds`). |
| **Review**     | También en [`utils/vault.js`](src/utils/vault.js) (`id`, `movieId`, `rating` 1–5, `comment`, `createdAt`, `updatedAt`). |

### Requisitos del proyecto cubiertos

- **Componentes** → todo es un componente de Slice.js (`slice.build`,
  `attachTemplate`, `init`, `props`, `customElements.define`).
- **Estado global** → `ContextManager` (`slice.context`), contexto `vault`
  con cache local en `localStorage` (offline-first) y **persistencia real en
  PostgreSQL** vía el backend en [`../FilmVault-Backend`](../FilmVault-Backend/README.md).
  Las colecciones se siembran la primera vez que una cuenta nueva llega al servidor.
- **Autenticación** → Supabase Auth (email + contraseña). El JWT de sesión
  viaja como `Authorization: Bearer` en cada request; el backend lo verifica
  contra Supabase antes de leer/escribir los datos de ese usuario.
- **API externa** → un **componente de tipo Service** (`TmdbService`) encapsula
  los 4 endpoints de TMDB de la propuesta, consumidos a través del proxy del
  backend (la API key de TMDB vive solo en el servidor).
- **Router** → 3 vistas navegables + ruta con parámetro dinámico (`/movie/${id}`).
- **Stack (uuid / date-fns)** → su función se cubre con APIs nativas del navegador
  (`crypto.randomUUID()` e `Intl.DateTimeFormat`) en [utils/format.js](src/utils/format.js).
  Slice.js carga los componentes como módulos ES en el navegador, donde los
  *bare imports* (`import 'uuid'`) no resuelven sin empaquetador; las APIs
  nativas cumplen el mismo rol sin dependencias y sin paso de build en desarrollo.

---

## 📁 Estructura

```
FilmVault/
├── package.json              # dependencias (framework + CLI) y scripts
├── api/                      # servidor Express del framework (flujo oficial)
├── node_modules/             # framework Slice.js + CLI (instalado por npm)
└── src/
    ├── App/                  # index.html · index.js (arranque) · style.css
    ├── routes.js             # definición de rutas
    ├── sliceConfig.json      # configuración del framework
    ├── Themes/Slice.css      # tema (design tokens)
    ├── Styles/sliceStyles.css# estilos base + utilidades
    ├── utils/                # vault (estado+sync), apiConfig (fetch al backend), format, images, ui, services, modals
    └── Components/
        ├── components.js     # registro de componentes
        ├── AppComponents/    # DiscoverView, VaultView, MovieDetailView, NotFoundView,
        │                     # TopNav, MovieCard, StarRating, Modal
        └── Service/
            └── TmdbService/  # API externa (+ tmdb.config.js, ahora apuntando al proxy del backend)
```

El backend vive en un proyecto hermano, [`../FilmVault-Backend`](../FilmVault-Backend/README.md)
(Node.js + Express + PostgreSQL), con su propio despliegue en Railway.

> El runtime del framework Slice.js vive en `node_modules/slicejs-web-framework`
> (instalado desde npm, flujo oficial). Todo el código propio de FilmVault está
> en `src/`. El servidor de `api/` sirve `/Slice` desde `node_modules` y `src/`
> como raíz web.

---

## ✅ Funcionalidades (versión final)

- [x] Estructura de proyecto Slice.js (flujo oficial) que corre con un comando.
- [x] Las **3 vistas** de la propuesta, navegables por el router (parámetro `${id}`).
- [x] Consumo de la **API de TMDB** (populares, tendencia, búsqueda, detalle).
- [x] **Buscador en tiempo real** con *debounce*.
- [x] **Estado global persistente** (colecciones + reseñas + cache) con `ContextManager`,
      sincronizado con un backend propio (Node.js + Express + PostgreSQL).
- [x] **Colecciones**: crear, **editar** y eliminar mediante **modales**.
- [x] **Reseñas**: crear, editar y eliminar (estrellas 1–5 + comentario).
- [x] **Guardar en colección** desde la tarjeta mediante modal de acción.
- [x] **Borrado en cascada**: al sacar una película del vault se elimina su reseña.
- [x] Reactividad en vivo (badge del nav, estado de tarjetas) vía `watch` con limpieza.
- [x] Componentes reutilizables: `TopNav`, `MovieCard`, `StarRating`, `Modal`.
- [x] Backend propio (Express + PostgreSQL) con cuentas reales vía Supabase
      Auth, proxy de TMDB y despliegue en Railway + Supabase.

## 🔜 Mejoras futuras (fuera del alcance de la propuesta)

- Paginación / *scroll* infinito y filtros por género en Discover.
- Orden y filtros dentro de cada colección del Vault.
- Sincronización entre tarjetas duplicadas de la misma película.
