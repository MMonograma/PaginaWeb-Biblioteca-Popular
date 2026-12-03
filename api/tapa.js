// ---------------------------------------------------------------------------
// GET /api/tapa?u=<url de una tapa de Google Books>
//
// Trae la imagen desde Google y la sirve desde nuestro dominio. Así el
// navegador del visitante nunca habla con books.google.com y no recibe sus
// cookies de terceros (Lighthouse las marca en "Best Practices").
//
// Solo acepta URLs de Google Books: sin esa lista, cualquiera podría usar
// esta función como proxy para pedir cualquier cosa.
// Vercel guarda la respuesta en su caché (s-maxage), así que la función casi
// no se ejecuta: cada tapa se baja de Google una vez cada tanto.
// ---------------------------------------------------------------------------

const PERMITIDOS = new Set(["books.google.com", "books.googleusercontent.com"]);
const MAX_BYTES = 2 * 1024 * 1024;

const permitido = (u) => {
  try {
    const x = new URL(u);
    return x.protocol === "https:" && PERMITIDOS.has(x.hostname);
  } catch {
    return false;
  }
};

export default async function handler(req, res) {
  const u = new URL(req.url, "http://localhost").searchParams.get("u") ?? "";

  if (!permitido(u)) {
    res.statusCode = 400;
    res.end();
    return;
  }

  try {
    const r = await fetch(u, { redirect: "follow" });
    const tipo = r.headers.get("content-type") ?? "";
    if (!r.ok || !tipo.startsWith("image/") || !permitido(r.url)) {
      res.statusCode = 404;
      res.setHeader("Cache-Control", "public, s-maxage=3600");
      res.end();
      return;
    }

    const imagen = Buffer.from(await r.arrayBuffer());
    if (imagen.length > MAX_BYTES) {
      res.statusCode = 413;
      res.end();
      return;
    }

    res.setHeader("Content-Type", tipo);
    res.setHeader("Cache-Control", "public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400");
    res.end(imagen);
  } catch {
    res.statusCode = 502;
    res.end();
  }
}
