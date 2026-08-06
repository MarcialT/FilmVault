# PROPUESTA · FilmVault

**Estudiante:** Marcial Trujillo  
**Cédula:** 31.104.891  
**Asignatura:** Programación Basada en Componentes  
**Universidad:** Universidad Rafael Urdaneta — Escuela de Ingeniería en Computación  
**Catedrático:** Ing. Victor Kneider  
**Período académico:** Trimestre 2026B  

---

## 1. Idea del proyecto

**FilmVault** es una aplicación web para gestionar un catálogo personal de películas. Permite al usuario descubrir películas mediante una API externa, marcar sus favoritas, y dejar reseñas con puntuación personal que otros usuarios pueden ver. El problema que resuelve es la dispersión que existe hoy en día entre múltiples plataformas de streaming y la falta de un espacio centralizado donde el usuario registre qué le gustó y qué opinó de cada película. La usaría cualquier aficionado al cine que quiera llevar un registro ordenado de su consumo audiovisual.

---

## 2. Justificación

El cine es un área de interés personal constante. La motivación surge de la necesidad real de tener un espacio propio donde registrar películas sin depender de cuentas en plataformas de terceros. Técnicamente, el dominio encaja de forma natural con todos los requerimientos del proyecto: las favoritas y reseñas justifican el estado global, la interacción con una API pública (TMDB) es directa y bien documentada, y las vistas (catálogo, detalle, mi vault) son semánticamente distintas y navegables mediante router.

---

## 3. Entidades

### Entidad 1: `Movie` (Película)

- **Atributos:** `id` (string, proveniente de TMDB), `title` (string), `overview` (string), `poster_path` (string), `release_date` (string), `genres` (array de strings), `vote_average` (number)
- **Relación:** Una película puede pertenecer a muchas colecciones (`Collection`) y puede tener cero o una reseña personal (`Review`).

### Entidad 2: `Favorites` (Favoritas)

- **Atributos:** `id` (string, UUID generado localmente), `movieIds` (array de strings referenciando IDs de `Movie`)
- **Relación:** Contiene referencias a las películas favoritas del usuario. Cada usuario tiene una única lista de favoritas.

### Entidad 3: `Review` (Reseña personal)

- **Atributos:** `id` (string, UUID generado localmente), `movieId` (string — referencia a `Movie`), `rating` (number, 1–5), `comment` (string), `createdAt` (ISO date string), `updatedAt` (ISO date string)
- **Relación:** Una reseña pertenece a exactamente una película (`Movie`) mediante `movieId`. Es visible para cualquier usuario que consulte el detalle de esa película, no solo para su autor.

---

## 4. Vistas

| Ruta               | Vista             | Descripción                                                                                                                                          |
|--------------------|-------------------|------------------------------------------------------------------------------------------------------------------------------------------------------|
| `/`                | Discover          | Vista principal de descubrimiento. Muestra películas separadas por plataforma de streaming (Netflix, Prime Video, Disney+, HBO Max) consumidas desde la API de TMDB. Incluye buscador en tiempo real. Cada tarjeta permite abrir el modal de detalle/acción. |
| `/vault`           | Mi Vault          | Muestra las películas favoritas del usuario y todas las reseñas que ha escrito, con acceso directo al detalle de cada película. |
| `/movie/:id`       | Detalle de película | Vista completa de una película: sinopsis, géneros, puntuación de TMDB, botón de favorito, mi reseña y las reseñas que otros usuarios dejaron sobre esa película. |

---

## 5. API externa

- **Nombre:** The Movie Database API (TMDB)
- **Documentación:** [https://developer.themoviedb.org/docs](https://developer.themoviedb.org/docs)
- **Endpoints a consumir:**
  - `GET /discover/movie?with_watch_providers={id}&watch_region=VE` — para mostrar películas disponibles por plataforma de streaming en la vista Discover.
  - `GET /search/movie?query={q}` — para el buscador en tiempo real de la vista Discover.
  - `GET /movie/{movie_id}` — para obtener el detalle completo de una película en la vista `/movie/:id`.

---
## 6. Wireframes

Wireframes diseñados en Figma. [Ver archivo fuente →](https://www.figma.com/design/rTC8n0tmLAjmYQPBC85cLX)

### Vista 1 · Discover (`/`)
### Vista 2 · Mi Vault (`/vault`)
### Vista 3 · Movie Detail (`/movie/:id`)


## 7. Stack adicional

- **`uuid`** (v4): para generar identificadores únicos locales de `Collection` y `Review` sin depender de un backend.
- **`date-fns`**: para formateo legible de fechas (`createdAt`, `updatedAt`) en la UI de reseñas y colecciones.
