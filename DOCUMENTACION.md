# Sitio de la Biblioteca Popular Edgar Morisoli

Documentación del proyecto: cómo está armado, cómo se actualiza el contenido y
qué falta.

---

## 1. Cómo trabajar con el proyecto

```bash
npm install          # una sola vez
npm run build        # genera el CSS y las páginas de public/
npm run serve        # servidor local en http://localhost:3000
npm run dev          # vigila los cambios de CSS (no regenera el HTML)
```

> **Importante:** los archivos de `public/*.html` **se generan**. No los edites a
> mano: se pisan en el próximo `npm run build`. El contenido de cada página se
> edita en `src/paginas/`.

### Estructura

```
src/
  input.css              Colores, tipografías y componentes (Tailwind v4)
  datos/
    sitio.js             ← DATOS INSTITUCIONALES: horarios, contacto, menú,
                           URL de las hojas de talleres y de lecturas
    catalogo.js          Títulos destacados que se muestran en Catálogo e Inicio
    libros-info.json     Tapas y sinopsis encontradas (lo genera npm run libros)
    lectura.js           Enlaces de "Lectura virtual 24/7"
  parciales/
    layout.html          Esqueleto común de todas las páginas
    header.html          Encabezado, menú y botón del catálogo
    footer.html          Pie de página
    loader.html          Pantalla de carga (el libro animado)
  paginas/               El contenido propio de cada página
api/
  catalogo.js            Función de Vercel: busca en DigiBepé (GET /api/catalogo)
  libro.js               Función de Vercel: tapa y sinopsis (GET /api/libro)
lib/
  koha.js                Lee las respuestas del catálogo Koha
build.js                 Arma las páginas combinando lo de arriba
servidor-dev.js          Servidor local (sirve public/)
scripts/
  sync-instagram.py      Baja las últimas publicaciones de Instagram
  buscar-libros.js       Busca tapas y sinopsis de los libros (npm run libros)
  fuentes-libros.js      Consultas a Google Books y Open Library
.github/workflows/
  instagram-sync.yml     Corre el script de arriba 5 veces por día
public/                  ← Lo que se publica. Los .html son GENERADOS.
  js/                    JavaScript del navegador (se edita acá)
  assets/img/            Imágenes
  vendor/                Librerías de terceros copiadas (Pannellum)
  data/noticias.json     ← GENERADO por la Action de Instagram
  noticias/*.jpg         ← GENERADO por la Action de Instagram
```

### Por qué hay un generador

El encabezado y el pie estaban copiados en los ocho HTML. Esa duplicación hizo
que el sitio se desincronizara: el CSS se migró a una paleta nueva y los HTML
quedaron con la vieja, así que dejaron de aplicarse los colores. Ahora el menú
se edita en un solo lugar (`src/datos/sitio.js`) y el generador lo escribe en
todas las páginas.

---

## 2. Actualizar los datos de la biblioteca

Todo lo institucional está en **`src/datos/sitio.js`**: horarios, dirección,
teléfono, correo, redes, registro de CONABIP y el menú.

> Las páginas de `src/paginas/` empiezan con un comentario con `titulo` y
> `descripcion`.

Ese archivo alimenta a la vez:

- el pie de página de todas las páginas,
- el acordeón de horarios del inicio,
- la sección de horarios de Quiénes Somos,
- el cartel de "abierto ahora / cerrado", que se calcula en el navegador,
- el WhatsApp de los talleres que no tienen número propio en la hoja.

**Si cambia un horario, se cambia ahí y en ningún otro lado.** Después,
`npm run build`.

### Cómo se escriben los horarios

```js
export const HORARIOS = {
  0: [],                                        // domingo
  1: [],                                        // lunes
  2: [[9, 0, 12, 30], [16, 30, 20, 0]],         // martes: 9:00-12:30 y 16:30-20:00
  ...
};
```

Cada tramo es `[horaDesde, minutoDesde, horaHasta, minutoHasta]`. El generador
agrupa solo los días seguidos con el mismo horario ("Martes a viernes").

---

## 3. Talleres desde Google Sheets

La planilla es **"Talleres en Pagina web"**, pestaña **Talleres**:
<https://docs.google.com/spreadsheets/d/1ecs1NkXN51SLfBm957ZRhZJ9f0ywrHgHSXLXI7mKbBQ/edit>

Está restringida (sólo la puede editar quien es dueño). Publicarla en la web no
cambia eso: publicar genera una copia de **sólo lectura** del CSV, sin dar
acceso al documento.

### 3.1 Columnas

La fila 1 tiene los nombres de las columnas. No distinguen mayúsculas, tildes,
espacios ni guiones bajos: `dias_horarios`, "Días horarios" y `DIASHORARIOS`
son lo mismo.

| Columna | Para qué sirve |
|---|---|
| `id` | Identificador propio. No se muestra. |
| `activo` | `SI` para mostrar el taller. `PROXIMAMENTE` lo muestra como anticipo (tarjeta "Próximamente", sin horario ni WhatsApp). Cualquier otra cosa (`NO`, vacío, "pausado") lo oculta sin borrar la fila. |
| `titulo` | Nombre del taller. **Es el único imprescindible.** |
| `categoria` | Etiqueta arriba de la tarjeta: "Infancias", "Adultxs mayores"… |
| `dias_horarios` | Texto libre: "Martes 17 hs", "Último viernes de cada mes". |
| `tallerista` | Quién lo da. Se muestra como "A cargo de …". |
| `descripcion` | Texto breve de la tarjeta. |
| `foto_url` | Enlace a la foto (ver 3.3). Vacío = imagen por defecto. |
| `contacto_wsp` | WhatsApp de quien da el taller (ver 3.4). Vacío = el de la biblioteca. |

Si una celda está vacía, esa línea directamente no aparece en la tarjeta.

**Filas de ejemplo.** Las celdas que sólo traen el texto de plantilla
("TITULO", "CATEGORIAS", "Horarios", "Nombre de Tallerista", "Descripcion") se
toman como vacías, y un título con "En construcción" o "Próximamente" convierte
la fila en una tarjeta de "Próximamente". Así una fila de ejemplo nunca se
publica como si fuera un taller real. Los talleres confirmados van siempre
antes que los anticipos.

### 3.2 Publicar la hoja y conectarla al sitio (una sola vez)

1. En la planilla: **Archivo → Compartir → Publicar en la web**.
2. En el primer desplegable elegir la pestaña **Talleres** (no "Todo el
   documento"); en el segundo, **Valores separados por comas (.csv)**.
3. **Publicar** y copiar la URL. Tiene la forma
   `https://docs.google.com/spreadsheets/d/e/2PACX-…/pub?gid=0&single=true&output=csv`.
4. Pegarla en `src/datos/sitio.js`, en `HOJA_TALLERES_CSV`.
5. `npm run build`, commit y push.

**Ya está publicada** (desde el 2026-09-30) y la URL está cargada en `sitio.js`.
Si Google no responde, el sitio muestra `TALLERES_RESPALDO` (los talleres
escritos en `sitio.js`) y un aviso.

### 3.3 Fotos desde Google Drive

1. Subir la foto a una carpeta de Drive.
2. Compartirla como **"Cualquier persona con el enlace: Lector"**.
3. Copiar el enlace (`https://drive.google.com/file/d/…/view?usp=sharing`) y
   pegarlo tal cual en `foto_url`.

Ese enlace abre una página de vista previa, no la imagen, así que puesto en un
`<img>` no mostraría nada. `urlDeImagen()` (en `public/js/fuente-datos.js`)
saca el ID del archivo y lo convierte a `https://lh3.googleusercontent.com/d/ID`,
el servidor de imágenes de Google, que entrega el archivo directo. Si la foto es
privada o el enlace está roto, la tarjeta vuelve sola a la imagen por defecto.

Las tarjetas van de a tres por fila y recortan la foto a 4:3 (pedida a 600 px
de ancho con `=w600`). Al tocar una tarjeta se abre la ficha del taller
(`#ficha-taller`): la foto entera a la izquierda (a 1600 px) y los datos y el
botón de WhatsApp a la derecha. En celular, la foto va arriba. Si el tamaño
pedido falla, se prueba la dirección original antes de la imagen por defecto.

### 3.4 WhatsApp

El botón "Consultar por WhatsApp" (en la ficha del taller) abre un chat con el mensaje ya escrito:
*«¡Hola! Quisiera consultar por el taller de {titulo} en la Biblioteca.»*

En `contacto_wsp` se puede escribir el número como salga: `2954610340`,
`+54 9 2954 61-0340`… El sitio se queda con los dígitos y, si son 10
(característica + número), le agrega el `549` de Argentina.

> La columna está en formato **Texto sin formato** (Formato → Número). Si se
> dejara en automático, Sheets podría convertir un número largo en `5,49E+12`
> y perder dígitos.

### 3.5 Cómo funciona la conexión (en vivo)

```
navegador ──fetch──▶ CSV publicado de Google ──▶ csv.js lo convierte en objetos
                                               ──▶ talleres.js arma las tarjetas
```

Cada visita pide el CSV en el momento, desde el navegador. **No hay que volver
a publicar el sitio para que se vean los cambios**: se edita la planilla y se
recarga la página.

Google tarda **unos minutos** (en general menos de 5) en actualizar la copia
publicada después de cada cambio: es la única demora, y no depende del sitio.

Para que el navegador pueda hacer ese pedido, la CSP de `vercel.json` permite
conexiones (`connect-src`) a `docs.google.com` y a `*.googleusercontent.com`
(Google redirige el CSV publicado a ese dominio). Es lo único que se abrió:
scripts y estilos siguen limitados al propio sitio.

---

## 4. Catálogo

El acervo está catalogado en **DigiBepé**, el sistema de CONABIP. El catálogo
público de la biblioteca es **http://4124.bepe.ar** (el número es el registro de
CONABIP, 4124).

En la página de Catálogo hay un buscador que muestra los resultados **en la
misma página** (con tapa, autor, editorial y año), más los títulos destacados. Al tocar un libro
(en Catálogo o en Novedades de Inicio) se abre una **ficha en un modal** con
tapa, sinopsis, editorial, año, páginas e ISBN, un botón para consultar
disponibilidad por WhatsApp. El sitio no tiene enlaces a DigiBepé: todo se muestra dentro de la página.

### Estado actual: buscador conectado y activo

El catálogo está conectado a **http://4124.bepe.ar/cgi-bin/koha/opac-main.pl** con
`catalogoDisponible: true` en `src/datos/sitio.js`. El buscador permite realizar
consultas directas abriendo los resultados en Koha / DigiBepé en una pestaña nueva.
### Cómo funciona el buscador

El navegador no puede leer `http://4124.bepe.ar` desde un sitio HTTPS, así que
la búsqueda pasa por una **función de Vercel**:

```
navegador → /api/catalogo?q=...&idx=ti  →  (servidor) DigiBepé en formato RSS
          ← JSON con título, autor, ISBN, editorial, año
```

- `api/catalogo.js` recibe la búsqueda y `lib/koha.js` lee la respuesta de Koha
  (RSS; si no, la página HTML de resultados). Vercel guarda cada búsqueda 10
  minutos en caché.
- Si DigiBepé no responde (503, demora de más de 8 s), la página muestra un
  aviso con WhatsApp y correo en lugar de romperse.
- Las tapas de los resultados salen de Google Books **por ISBN**, sin API key ni
  cuota; si Google no la tiene, de Open Library. Si el resultado no tiene ISBN
  o ninguna sirvió, se pide a `/api/libro` por título y autor (Google, Open
  Library y Apple Books). Si tampoco hay, queda la tapa de diseño.
- La sinopsis se pide a `api/libro.js` recién cuando alguien abre la ficha (una
  consulta por libro, con un día de caché).
- La búsqueda queda en la dirección (`catalogo.html?q=almada&idx=au`), así que
  se puede compartir.
- Local: `npm run serve` atiende también `/api/...` con los mismos archivos.

### API key de Google Books (variable de entorno, nunca en el repositorio)

La key **no se escribe en ningún archivo**. Se carga una sola vez en Vercel:

1. Vercel → el proyecto → **Settings → Environment Variables**.
2. Nombre `GOOGLE_BOOKS_API_KEY`, valor la key, entornos Production y Preview.
3. Redeploy (Deployments → ⋯ → Redeploy).

Con eso la usan las dos partes: `api/libro.js` (tapas y sinopsis que faltan) y
`npm run build`, que antes de armar las páginas busca tapas y sinopsis de los
libros destacados que todavía no estén en `src/datos/libros-info.json` (tope
de 60 segundos; si falla, el deploy sigue igual). **Sin key también corre**:
usa Open Library y Apple Books, que no la piden.

En la key de Google Cloud conviene dejar **Restricciones de API → Books API**.
No hace falta restringirla por sitio web: nunca llega al navegador.

### Tapas y sinopsis de los libros

Las tarjetas ya no enlazan a DigiBepé (respondía 503 casi siempre): abren la
ficha del libro dentro del sitio.

Las tapas y sinopsis **no** se piden al abrir la página. Se buscan una vez, a
mano, y quedan guardadas en `src/datos/libros-info.json`:

```
npm run libros            # busca solo los libros que todavía no tienen datos
npm run libros -- --todos # vuelve a buscar todos
npm run build
```

- Busca por **título + autor** (no por ISBN) en Google Books y, si falta algo,
  en Open Library. Si después de las dos el libro sigue sin tapa, prueba en
  **Apple Books** (iTunes Search API: gratuita, sin key ni registro; tiendas de
  México y España, que tienen el catálogo en castellano). Un resultado solo se acepta si coincide el título completo y
  el apellido del autor; si no, el libro queda con la tapa de diseño.
- Los ISBN que estaban cargados se quitaron: varios eran de otros libros
  («Ladrilleros» mostraba una novela de Petros Márkaris y «El resplandor», la
  tapa de «It»).
- **Google Books sin API key** usa una cuota compartida que suele estar agotada
  (error 429). Con una key gratuita de Google Cloud (API "Books") hay sinopsis en
  castellano:
  `$env:GOOGLE_BOOKS_API_KEY="tu-key"; npm run libros` (PowerShell).
- Si una fuente está caída, el libro no se guarda y se reintenta en la próxima
  corrida.
- Correcciones a mano en `catalogo.js`, libro por libro: `portada` (URL https o
  `false`), `sinopsis`, `buscarComo` (otro título para buscar, p. ej. el
  original en inglés), `editorial`, `anio`, `paginas`, `isbn`. Siempre ganan
  sobre lo encontrado.
- **Respaldo en el navegador.** Cada tarjeta lleva varias tapas en orden: la
  guardada, la de Google por ISBN y la de Open Library por ISBN. Si una no
  carga o es una imagen vacía (1 px de Open Library, cartel de 128×170 de
  Google), se prueba la siguiente. Si se acaban, o el libro no tenía ninguna,
  se pide a `/api/libro` por título y autor (una vez por libro; Vercel guarda la
  respuesta un día). Recién ahí queda la tapa de diseño.
- Lo ideal es que `libros-info.json` esté completo en el repositorio: así las
  tapas salen directo del HTML y no hace falta consultar nada al abrir la
  página. Correr `npm run libros` y subir el JSON con el resto de los cambios.

### Catálogo de respaldo (hoja de Google)

DigiBepé se cae seguido (503). Para que igual se pueda buscar, hay una copia del
catálogo en la hoja **Catálogo de respaldo** (Drive → Recursos Web Biblioteca →
Catalogo), con un renglón por título: ID, título, autor, otros autores,
editorial, lugar, año, ISBN, materias, colección, signatura, tipo, cantidad de
ejemplares, disponibles, prestados, solo sala y la fecha de actualización.

- **La biblioteca** la usa directo en Google Sheets cuando el OPAC no anda
  (Ctrl+F, o Datos → Crear filtro para filtrar por autor o materia).
- **El sitio** la usa solo: si `/api/catalogo` no logra respuesta de DigiBepé,
  busca en la hoja (título, autor, materia, ISBN o todo, como Koha) y la página
  avisa que los resultados salen de la copia y que la disponibilidad se consulta
  por WhatsApp o en el mostrador. No se muestra "Disponible / Prestado": la
  copia es del día en que se exportó. Apenas DigiBepé vuelve, se usa otra vez
  DigiBepé (la respuesta de respaldo se guarda en caché solo 2 minutos).
- Todo es gratis: la hoja se lee como CSV publicado, igual que la de talleres,
  y la búsqueda se hace en la propia función de Vercel.

**Sincronizar (cada vez que se cargan libros nuevos, por ejemplo una vez por mes):**

1. En DigiBepé (intranet de Koha): Herramientas → Exportar datos →
   Exportar registros bibliográficos, con los ejemplares incluidos y formato
   **MARC binario (.mrc)**.
2. En la carpeta del proyecto:
   `npm run catalogo:respaldo -- ruta\al\koha.mrc`
   Deja `catalogo-respaldo.csv` en la raíz (no se sube al repositorio: está en
   `.gitignore`, igual que los `.mrc`).
3. En la hoja: **Archivo → Importar → Subir** el CSV, y elegir
   - Ubicación: **Reemplazar hoja actual**
   - Tipo de separador: **Coma**
   - **Destildar "Convertir texto en números, fechas y fórmulas"**. Si queda
     tildado, Sheets convierte los ISBN en números (pierden la X final y pueden
     salir en notación científica) y el buscador por ISBN deja de encontrarlos.
4. La primera vez, publicarla: **Archivo → Compartir → Publicar en la web** →
   la pestaña del catálogo → **Valores separados por comas (.csv)** → Publicar.
   Copiar la dirección en `catalogoRespaldo` de `src/datos/sitio.js`, hacer
   build y subir. Las siguientes veces no hace falta: el enlace publicado sigue
   igual y Google lo actualiza solo (puede tardar unos minutos).

Si la hoja no está publicada (Google devuelve una página de inicio de sesión)
o está vacía, el buscador muestra el aviso de error de siempre.

### Limitación conocida: el catálogo no tiene HTTPS

(Resuelto para el buscador con `/api/catalogo`; lo de abajo explica por qué.)

El servidor de CONABIP responde por `http://`, y su certificado de HTTPS es de
otro dominio (`catalogo.colectivo.conabip.gob.ar`). Consecuencias comprobadas:

- **No se puede mostrar dentro del sitio** (ni en un iframe ni leyéndolo con
  JavaScript): el navegador bloquea contenido HTTP dentro de una página HTTPS.
- **Un formulario apuntando directo al catálogo tampoco funciona**: la cabecera
  `upgrade-insecure-requests` del sitio lo reescribe a HTTPS y falla.
- **Los enlaces y las pestañas nuevas sí funcionan**, y por eso el buscador abre
  el catálogo con `window.open` en lugar de enviar un formulario.

Al entrar, el navegador puede avisar que el sitio "no es seguro". Es del sistema
de CONABIP, no de este sitio; la página lo aclara.

**Qué se podría pedir:** que CONABIP habilite HTTPS en `4124.bepe.ar`. Si algún
día lo hacen, se podría integrar la búsqueda dentro del sitio.

### Lectura virtual 24/7

Al final de la página de Catálogo, la sección `#lectura-virtual` reúne lectura
para cuando la biblioteca está cerrada. Los enlaces están en
**`src/datos/lectura.js`**; se agregan ahí y se corre `npm run build`.

- **Rincón Pampeano / Edgar Morisoli**: empieza vacío, con un aviso de "en
  preparación". Morisoli es un autor contemporáneo y su obra sigue protegida
  (en Argentina, hasta 70 años después de la muerte del autor): sólo se pueden
  cargar textos con permiso de sus herederos o editoriales, o publicaciones ya
  difundidas oficialmente.
- **Bibliotecas digitales gratuitas**: Catálogo colectivo de CONABIP,
  Biblioteca del Congreso, Biblioteca Virtual Miguel de Cervantes y Project
  Gutenberg en español (verificados el 2026-09-30).
- **Visor en pantalla** (`#visor-lectura`): el contenedor está preparado para
  PDF.js o StPageFlip. Los PDF tendrían que estar en el propio sitio
  (`public/lecturas/`), porque la CSP no deja leer archivos de otros dominios.

---

## 5. Noticias de Instagram

Las noticias son las últimas **12 publicaciones de
[@bibliotecaedgarmorisoli](https://www.instagram.com/bibliotecaedgarmorisoli)**,
copiadas al sitio automáticamente.

```
GitHub Action (cada 3 horas, de 9 a 21 hs de Argentina)
  └─ scripts/sync-instagram.py  (lee el feed JSON de Behold)
       ├─ public/noticias/{shortcode}.jpg   la foto de cada publicación
       └─ public/data/noticias.json         texto resumido, fecha y enlace
  └─ si hubo cambios: commit + push  ──▶  Vercel publica solo
```

- Las fotos se **copian** al sitio porque los enlaces del CDN de Instagram
  vencen a los pocos días.
- Si no hay publicaciones nuevas, no hay commit (y no hay deploy).
- Las fotos de publicaciones que ya salieron de las últimas 12 se borran, para
  que el repositorio no crezca para siempre.
- La página (`public/js/noticias.js`) sólo lee el JSON. No carga nada de
  Instagram ni de Meta en cada visita.
- Para correrlo a mano: pestaña **Actions → Sincronizar Instagram → Run
  workflow**.

### 5.1 Cómo se lee Instagram: el feed de Behold

Hasta noviembre de 2026 el script abría el perfil público con Playwright (un
Chromium sin ventana). Dejó de funcionar porque Instagram bloquea a los
servidores de GitHub (IP de datacenter) cuando entran sin sesión. Ahora lee un
**feed JSON de [Behold](https://behold.so)**: un servicio que se conecta a la
cuenta de Instagram con la API oficial y publica las últimas publicaciones en
una URL fija (`https://feeds.behold.so/...`). Behold guarda y renueva el token
de Instagram: en el repositorio no hay ningún token que vencer.

- La URL del feed se guarda en el secret `BEHOLD_URL` del repositorio
  (Settings → Secrets and variables → Actions). Se arma en el panel de Behold:
  *Add Feed → JSON*.
- En el panel del feed conviene poner **12 publicaciones** (el plan gratuito
  de Behold llega hasta 6; el script toma las que vengan, hasta 12) y dejar
  vacía la lista de dominios permitidos, o la Action podría quedar bloqueada.
- Usa `id`, `permalink`, `timestamp`, `mediaType`, `mediaUrl`,
  `thumbnailUrl`, `caption`, `altText` y `children` de cada publicación. De
  los videos se guarda la miniatura (`thumbnailUrl`); de los carruseles, la
  primera imagen. Se usan las imágenes originales de Instagram (JPEG) y no las
  de `sizes`, que son WebP: la página sólo acepta `.jpg`. El script verifica
  que lo bajado sea de verdad un JPEG.
- El `id` del JSON y el nombre de la foto siguen siendo el **shortcode** del
  enlace (`instagram.com/p/{shortcode}/`), como antes. Si el enlace viniera
  raro se usa el ID numérico; si ninguno sirve como nombre de archivo, la
  publicación se saltea con un aviso amarillo.
- El `alt` es el texto alternativo de Instagram (`altText`). Los reels no lo
  tienen: para esos se arma uno con el tipo y la fecha ("Video publicado por
  la Biblioteca Edgar Morisoli el 28 de septiembre de 2026.").

**Qué puede fallar:** si falta `BEHOLD_URL`, el feed no responde, devuelve un
error o viene vacío, el script **no toca nada** (el sitio sigue mostrando lo
último bueno) y la Action termina **en rojo**, así GitHub manda el aviso por
mail. Lo más común es que Behold haya perdido la conexión con la cuenta de
Instagram (por ejemplo, si se cambió la contraseña): hay que volver a
conectarla desde el panel de Behold. La URL del feed no cambia.

### 5.2 Formato de `noticias.json`

```json
{
  "actualizado": "2026-09-30T18:00-03:00",
  "perfil": "https://www.instagram.com/bibliotecaedgarmorisoli/",
  "noticias": [
    {
      "id": "shortcode",
      "url": "https://www.instagram.com/p/shortcode/",
      "imagen": "/noticias/shortcode.jpg",
      "alt": "Foto publicada por la Biblioteca Edgar Morisoli el 28 de septiembre de 2026.",
      "caption": "primeros 220 caracteres del texto…",
      "fecha": "2026-09-28"
    }
  ]
}
```

La fecha va en formato ISO y la página la muestra como "28 de septiembre de
2026". Por seguridad, la página sólo acepta fotos de `/noticias/` y enlaces a
`https://www.instagram.com/`.

---

## 6. Loaders de sección (el libro animado)

El libro animado vive en `src/parciales/loader.html`. `build.js` lo inserta
donde una página pone el marcador `{{LOADER_LIBRO}}`: hoy está dentro de los
bloques grises de carga de talleres (Inicio y Talleres) y de noticias.

- **No tapa la página.** Antes era una pantalla completa que esperaba a que
  llegaran los datos de Google Sheets; eso demoraba todo lo que se ve (y bajaba
  el puntaje de Lighthouse). Ahora la página aparece al instante y el libro sólo
  ocupa el lugar de lo que falta cargar.
- **No hay que encenderlo ni apagarlo**: cuando `talleres.js` o `noticias.js`
  ocultan su bloque de carga, el libro se va con él.
- **Sin JavaScript no aparece**: el CSS sólo lo muestra bajo `html.js`, una
  clase que pone `theme.js` en el `<head>`.
- Con "reducir movimiento" activado en el sistema, el libro queda quieto
  (`public/js/loader-libro.js`).

Para sumar un loader a otra sección que cargue datos: poner `{{LOADER_LIBRO}}`
dentro de su contenedor de carga y darle `relative` a ese contenedor.

---

## 6.1 Contenido "Próximamente"

Todo lo que todavía no está listo para publicarse se muestra con el mismo
estilo: la etiqueta `.badge-proximamente` y el recuadro `.card-proximamente`
(en `src/input.css`). Hoy lo tienen:

| Dónde | Cómo se publica |
|---|---|
| Inicio → Novedades literarias | Reemplazar el recuadro por la lista con tapas reales (hay un ejemplo comentado en `src/paginas/index.html`). |
| Catálogo → Algunos títulos | Poner `CATALOGO_DESTACADO_PUBLICADO = true` en `src/datos/catalogo.js` cuando la biblioteca confirme la selección. |
| Extensión Cultural → Publicaciones | Va a ser un blog desde una hoja de Google Sheets, con una columna de tipo ("Extensión Cultural" o "Memoria") y un filtro por tipo. |
| Biblio-Interactiva (recorrido virtual y Flotilla Literaria), Rincón Pampeano | Ver §4 y §7.2. Las lecturas en línea ya están activas (§7.1). |
| Talleres | Desde la planilla: `activo = PROXIMAMENTE` (ver §3.1). |

---

## 6.2 Imágenes

Las fotos se sirven en **WebP** con dos tamaños (`srcset`): el celular baja la
chica y la computadora la grande. El fondo del inicio pasó de 1,8 MB (PNG) a
37 KB / 86 KB, y lleva `fetchpriority="high"` porque es lo primero que mide
Lighthouse (LCP).

Para sumar una foto nueva, convertirla a WebP (por ejemplo en
<https://squoosh.app>, calidad 70-75) en dos anchos y usar el mismo patrón que
`hero-bg-800.webp` / `hero-bg-1600.webp` en `src/paginas/index.html`.

Los PNG originales (`hero-bg.png`, `fachada.png`, `fachada-2.png`) y
`logo-biblioteca.png` (4,8 MB) ya no se usan y fueron eliminados del repositorio.

---

## 6.3 Efectos visuales

El JavaScript está en `public/js/efectos.js` y los estilos al final de
`src/input.css`. No usan librerías: se apoyan en la View Transitions API del
navegador.

| Efecto | Dónde se ve |
|---|---|
| **Crossfade** | Al pasar de una página a otra (el encabezado queda quieto), al cambiar entre modo claro y oscuro, y cuando la tapa real de un libro reemplaza a la de diseño |
| **Shared element** | La tapa o foto de la tarjeta se transforma en la de la ficha y vuelve al cerrar: libros, talleres, noticias y lecturas. También la foto de la fachada, del Inicio a Quiénes Somos |
| **Magnification** | Las tarjetas de libros crecen cerca del cursor, y hay una lupa sobre la foto en las fichas de talleres y de noticias (sólo con mouse) |
| **Blur** | Los títulos y las tarjetas entran enfocándose, igual que las fichas, y el encabezado deja ver la página desenfocada por detrás |

- **Con "reducir movimiento" activado** en el sistema, o en un navegador que no
  tenga esa API, todo funciona igual pero sin animación.
- **Para sumar la magnificación a otra grilla**: agregarle `data-magnifica`.
- **Para ajustar la intensidad**: `AUMENTO` en `efectos.js` (0.05 = 5 %) y las
  duraciones en ms en `input.css`.
- **Para sacar el fundido entre páginas**: borrar el bloque `@view-transition`
  de `input.css`.

En Noticias, tocar una foto ahora la abre entera (`#ficha-noticia`): la tarjeta
la recorta en cuadrado y los afiches verticales no se llegaban a leer.

---

## 7. Biblio-Interactiva

### 7.1 Lecturas en línea (cuentos y clásicos en PDF)

La sección `#leer-en-linea` muestra una tarjeta por obra, agrupadas por
categoría. Al tocar una tarjeta se abre un
`<dialog>` (`#visor-lectura`) con el visor de Google Drive adentro: se lee el
PDF sin salir del sitio, sin descargarlo y sin cuenta de Google. En celular
hay además un botón "Abrir en pantalla completa" que abre el mismo PDF en Drive.

La planilla es **"Biblio-Interactiva en Pagina web"**, pestaña **Lecturas**
(en Drive → Recursos Web Biblioteca):
<https://docs.google.com/spreadsheets/d/1DJUEU-I3z-xnkakzjZMbzvjKI9MmekZKLmVbHa2CRuo/edit>
Tiene una columna `notas` que el sitio ignora: ahí queda anotado por qué cada
obra está en `SI` o en `NO`.

Funciona igual que los talleres (§3): el navegador lee **en vivo** el CSV
publicado de una planilla, así que para sumar una obra alcanza con agregar una
fila y recargar la página.

```
navegador ──fetch──▶ CSV publicado ──▶ csv.js ──▶ lecturas.js arma las tarjetas
tocar una tarjeta ──▶ <dialog> con <iframe src="drive.google.com/file/d/ID/preview">
```

**Columnas** (fila 1; igual que en talleres, no importan mayúsculas, tildes ni
guiones bajos):

| Columna | Para qué sirve |
|---|---|
| `id` | Identificador propio. No se muestra. |
| `activo` | `SI` para mostrarla. `NO` (o vacío) la oculta sin borrar la fila. |
| `titulo` | **Imprescindible.** |
| `autor` | Debajo del título y en el visor. |
| `categoria` | La sección donde aparece: "Cuentos", "Novelas", "Poemas"… (ver más abajo). Vacía = "Otras lecturas". |
| `descripcion` | Texto breve de la tarjeta (se corta a tres renglones). |
| `portada_url` | Opcional. Enlace de Drive a una imagen (como en §3.3). **Vacía = la primera página del PDF hace de tapa.** Si tampoco carga, queda la tapa de diseño. |
| `pdf_url` | **Imprescindible.** El enlace de "Compartir" del PDF en Drive, tal cual (`https://drive.google.com/file/d/…/view?usp=sharing`). También sirve el ID solo. |

Una fila sin título o sin un enlace de Drive reconocible no se publica.

**Categorías.** Cada valor distinto de `categoria` es una sección con su
título y la cantidad de obras. Arriba hay una barra con un acceso a cada una,
que queda fija debajo del encabezado mientras se baja y marca la categoría que
se está viendo. Cada sección muestra 4 obras y un botón "Ver más (quedan N)" que
suma 8 por vez; con todas a la vista, el botón pasa a "Ver menos". Las dos
cantidades son `INICIALES` y `TANDA`, al principio de `public/js/lecturas.js`. **El orden de las secciones es el de la hoja**: la primera
fila de cada categoría define su lugar, así que para reordenarlas alcanza con
mover filas. Hoy las categorías son las subcarpetas de Drive → Recursos Web
Biblioteca → Libros Digitales.

**Portadas.** En orden:

1. `portada_url`, si tiene algo (una imagen de Drive, como en §3.3).
2. Si no, **la primera página del PDF**, que Drive entrega como imagen en
   `drive.google.com/thumbnail?id=…`. Muchos PDFs de la carpeta son ediciones
   de educ.ar, que ya traen una tapa diseñada en la primera página, y con eso
   alcanza. Otros sólo tienen una portadilla de texto (por ejemplo, *Amistad
   funesta*): para esos conviene subir una imagen a la carpeta "Imagenes Web
   Biblioteca" y pegar su enlace en `portada_url`.
3. Si nada de eso carga (PDF sin compartir, Google no responde), queda la tapa
   de diseño con el título y el autor, la misma de las fichas del catálogo.

La miniatura de Drive sólo funciona con el PDF compartido como "Cualquier
persona con el enlace". Las imágenes se piden recién al acercarse a la
pantalla (`loading="lazy"`), y las obras ocultas detrás de "Ver más" no se
piden hasta que aparecen.

**Cada PDF tiene que estar compartido como "Cualquier persona con el enlace:
Lector".** Si es privado, el visor muestra "Necesitás permiso" y la tapa
automática no carga. Lo más cómodo es compartir así la carpeta entera de
lecturas: todo lo que se suba ahí queda listo.

**Publicar la hoja (una sola vez):** Archivo → Compartir → Publicar en la web →
pestaña de lecturas → Valores separados por comas (.csv). Pegar la URL en
`HOJA_LECTURAS_CSV` (`src/datos/sitio.js`), `npm run build`, commit y push.
Mientras esté vacía, o si Google no responde, el sitio muestra
`LECTURAS_RESPALDO` (también en `sitio.js`): una muestra de una o dos obras
por categoría.

**Ya está publicada** (desde el 2026-12-02) y la URL está cargada en `sitio.js`.

**Derechos de autor.** Igual que en el Rincón Pampeano (§4, `lectura.js`), sólo
se publican obras de dominio público (en Argentina, autor fallecido hace más de
70 años) o con permiso del autor o la editorial. La columna `notas` de la hoja marca
las obras que pueden estar protegidas, para revisarlas.

**Detalles técnicos:**

- De `pdf_url` sólo se usa el ID del archivo (letras, números, `-` y `_`), con
  `idDeDrive()` de `fuente-datos.js`: el iframe no puede apuntar a otro lado.
- La CSP de `vercel.json` permite `https://drive.google.com` en `frame-src`.
- El PDF se carga recién al abrir el visor y se descarga al cerrarlo
  (`about:blank`): un PDF pesado no sigue gastando memoria ni datos móviles.
- Escape, el foco atrapado y el fondo inerte los da el `<dialog>` nativo; al
  abrir, el foco va al título; al cerrar, vuelve a la tarjeta.

### 7.2 Recorrido virtual (H5P)

La sección `#recorrido-virtual` tiene el contenedor `#visor-recorrido` con un
cartel de "Próximamente". Para activarlo:

1. Armar el recorrido en Lumi ("Virtual Tour (360)") y exportarlo como HTML en
   `public/recorrido-h5p/index.html`.
2. En `src/paginas/biblio-interactiva.html`, agregar al `<div id="visor-recorrido">`
   el atributo `data-h5p="recorrido-h5p/index.html"`.
3. `npm run build`, commit y push.

`vercel.json` le da a esa carpeta permisos propios (scripts en línea, que H5P
necesita, y poder mostrarse en un `<iframe>` del mismo sitio). El resto del
sitio mantiene la política estricta. `public/vendor/pannellum-2.5.7/` quedó sin uso.

### 7.3 Secciones plegables y Flotilla Literaria

Biblio-Interactiva tiene tres `<details>`: Lectura online, Recorrido virtual y
Flotilla Literaria. Hay una sola abierta a la vez: al abrir una, se cierran
las demás. `public/js/secciones.js` pide el contenido recién al abrir
cada una, y un enlace como `biblio-interactiva.html#recorrido-virtual` la abre
sola. `flotilla-literaria.html` redirige a su sección (`vercel.json`).

---

## 8. Mapa

El mapa de Google **no se carga solo**: se ve un panel con la dirección y un
botón "Ver el mapa". El iframe aparece recién al tocarlo. Así la página no le
pide nada a Google en una visita normal, carga más rápido y no expone a quien
visita al rastreo de Google sin que lo elija.

La dirección y las coordenadas (`-36.6277361, -64.3046025`) están en
`src/datos/sitio.js`, verificadas contra OpenStreetMap.

---

## 9. Colores y accesibilidad

La paleta oficial se mantiene, con dos variantes agregadas porque los colores
originales no alcanzaban el contraste mínimo en algunos usos.

| Token | Color | Uso |
|---|---|---|
| `biblio-paper` | `#f5f3e6` | Fondo en modo claro |
| `biblio-pistachio` | `#c8d0b7` | Bordes, fondos suaves; texto en modo oscuro |
| `biblio-sage` | `#6f7f64` | **Solo íconos y bordes** |
| `biblio-moss` | `#3d4b3e` | Color de marca, botones, títulos en claro |
| `biblio-charcoal` | `#1e2320` | Texto en claro, fondo en oscuro |
| `biblio-card-dark` | `#242b27` | Tarjetas en modo oscuro |
| `biblio-moss-claro` | `#90978a` | Verde de marca legible en oscuro (5,30:1) |
| `biblio-sage-oscuro` | `#5f6d56` | Sage legible como texto en claro (4,95:1) |

### Dos reglas que conviene no romper

1. **`sage` no sirve como color de texto.** Sobre `paper` da 3,85:1 y sobre
   `charcoal` 3,72:1; el mínimo para texto es 4,5:1. Sirve para íconos y bordes,
   donde alcanza con 3:1.
2. **`moss` no se puede usar en modo oscuro.** Sobre `charcoal` da 1,73:1. En
   oscuro, el color de marca es `pistachio` o `moss-claro`.

### Qué se verificó

Se midió el contraste real de cada texto contra su fondo, en las nueve páginas y
en los dos modos: **sin ningún incumplimiento** sobre unos 600 elementos.

También: navegación completa con teclado, `Escape` que cierra el submenú y luego
el menú devolviendo el foco, botones de 44×44 px mínimo, y sin desbordes
horizontales en 375 px.

---

## 10. Seguridad

- La CSP no permite scripts en línea. Por eso el tema se aplica desde
  `public/js/theme.js` y no con un `<script>` dentro del HTML.
- Todo lo que llega de la planilla o de Instagram se inserta con `textContent`,
  nunca con `innerHTML`: si alguien escribiera HTML en una celda, se vería como texto.
- Las fotos de la planilla exigen `https://`, así un `javascript:` en una celda
  no puede ejecutarse. Las de noticias sólo pueden ser archivos de `/noticias/`,
  y sus enlaces sólo pueden ir a `https://www.instagram.com/`.
- `connect-src` permite, además del propio sitio, sólo a Google (para leer la
  planilla). `frame-src` suma `drive.google.com` sólo para el visor de
  lecturas, y el iframe se arma con el ID del archivo, nunca con una URL
  copiada de la hoja. `script-src` sigue siendo sólo `'self'`: por eso Pannellum está
  copiado en `public/vendor/` y no enlazado a un CDN.
- No hay ninguna clave ni token en el código del navegador ni en el
  repositorio. El token de Instagram lo guarda Behold; acá sólo está la URL
  del feed, como secret de GitHub (`BEHOLD_URL`), y el script no la imprime.

---

## 11. Pendientes y cosas para confirmar

### Datos a confirmar con la biblioteca

| Dato | En el sitio | En otras fuentes |
|---|---|---|
| Año de fundación | 24 de agosto de **2002** | CONABIP y el diario La Arena apuntan a **2003** (festejó 20 años el 1/12/2023) |
| Teléfono | 2954-610340 | CONABIP lista 2954-412627 |
| Facebook | sin enlace | existe `facebook.com/bibliotecapopularedgarmorisoli`, falta confirmar que sea el oficial |
| WhatsApp | 5492954610340 | sin verificar |

Ninguno se cambió: hace falta que la biblioteca confirme cuál es el correcto.

### Faltan fotos

El sitio tiene recuadros punteados que indican qué foto va en cada lugar y con
qué proporción. Hoy la única imagen real es el logo. Hacen falta:

- una foto para el fondo del inicio (`public/assets/img/hero-estanterias.jpg`),
- fachada o salón de lectura,
- fotos de talleres y actividades,
- el isologo de CONABIP.

### Secciones en preparación

`Flotilla Literaria` (sección de Biblio-Interactiva) y `Extensión Cultural`
(blog de publicaciones) siguen "en preparación". `sala-pensamiento.html` y
`flotilla-literaria.html` ya no existen y redirigen (`vercel.json`). En
`Biblio-Interactiva` falta el recorrido H5P (§7.2)
y en Catálogo, los textos del Rincón Pampeano (§4).

### Ideas para más adelante

- Alojar las tipografías en el propio sitio, para no depender de Google Fonts.
- Datos estructurados (schema.org `Library`) para que Google muestre horarios y
  dirección en los resultados de búsqueda.
