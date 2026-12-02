"""
Sincroniza las últimas publicaciones de Instagram de la biblioteca.

Lo corre la GitHub Action .github/workflows/instagram-sync.yml cada 3 horas,
de 9 a 21 hs. También se puede correr a mano:

    pip install -r scripts/requirements.txt
    BEHOLD_URL=https://feeds.behold.so/XXXX python scripts/sync-instagram.py

Qué hace:
  1. Pide el feed JSON de Behold (behold.so), un servicio que lee la cuenta de
     Instagram con la API oficial y publica las últimas publicaciones en una
     URL fija. Behold se encarga del token de Instagram y de renovarlo.
  2. Descarga la foto de cada publicación a public/noticias/{shortcode}.jpg.
     Se copian al sitio porque los enlaces del CDN de Instagram vencen a los
     pocos días: si usáramos el enlace original, la foto se rompería sola.
  3. Borra las fotos de publicaciones que ya no están en el feed.
  4. Escribe public/data/noticias.json, que es lo que lee la página Noticias
     (public/js/noticias.js).

Por qué Behold y no Playwright: Instagram bloquea a los servidores de GitHub
(IP de datacenter) cuando intentan abrir el perfil sin sesión.

Si el feed falla o no trae publicaciones, NO toca nada (el sitio sigue
mostrando lo último bueno) y termina con error, así la Action queda en rojo y
llega el aviso por mail.
"""

from __future__ import annotations

import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import NoReturn

import requests

PERFIL = "bibliotecaedgarmorisoli"
CANTIDAD = 12
LARGO_RESUMEN = 220
ARGENTINA = timezone(timedelta(hours=-3))  # sin horario de verano
ESPERA = 30  # segundos por petición
TAMANIO_MAXIMO = 15 * 1024 * 1024  # 15 MB por foto; más es un error seguro

RAIZ = Path(__file__).resolve().parent.parent
DIR_FOTOS = RAIZ / "public" / "noticias"
ARCHIVO_JSON = RAIZ / "public" / "data" / "noticias.json"

# Mismo patrón que acepta public/js/noticias.js (esFotoLocal). El shortcode
# termina siendo un nombre de archivo, así que tampoco puede traer "/" ni "..".
NOMBRE_VALIDO = re.compile(r"^[\w-]+$")

MESES = (
    "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
    "agosto", "septiembre", "octubre", "noviembre", "diciembre",
)


def avisar(mensaje: str) -> None:
    """Aviso amarillo en el resumen de GitHub Actions."""
    print(f"::warning::{mensaje}")


def fallar(mensaje: str) -> NoReturn:
    """Error rojo en el resumen de GitHub Actions, y la corrida termina."""
    print(f"::error::{mensaje}")
    sys.exit(1)


def resumir(texto: str | None) -> str:
    """Primer tramo del texto, cortado en una palabra entera."""
    limpio = " ".join((texto or "").split())
    if len(limpio) <= LARGO_RESUMEN:
        return limpio
    corte = limpio[:LARGO_RESUMEN].rsplit(" ", 1)[0].rstrip(".,;:-")
    return corte + "…"


def leer_fecha(timestamp: str) -> datetime | None:
    """Behold manda '2026-09-28T21:15:03+0000'. Python 3.11+ lo lee directo."""
    try:
        fecha = datetime.fromisoformat(timestamp)
    except (TypeError, ValueError):
        return None
    return fecha if fecha.tzinfo else fecha.replace(tzinfo=timezone.utc)


def shortcode_de(publicacion: dict) -> str | None:
    """El nombre de la foto y el `id` del JSON son el shortcode del enlace
    (instagram.com/p/{shortcode}/), igual que antes. Si el enlace viniera raro,
    se usa el ID numérico. Si ninguno sirve como nombre de archivo, None."""
    m = re.search(r"/(?:p|reel|reels|tv)/([\w-]+)", publicacion.get("permalink") or "")
    codigo = m.group(1) if m else str(publicacion.get("id") or "")
    return codigo if NOMBRE_VALIDO.match(codigo) else None


def urls_de_foto(publicacion: dict) -> list[str]:
    """Candidatas para la foto, en orden de preferencia. Video: su miniatura
    (mediaUrl es el video, o null si tiene música con licencia). Imagen o
    carrusel: mediaUrl; si falta, la del primer elemento del carrusel.
    Son las originales de Instagram (JPEG); las de `sizes` son WebP y no
    sirven porque la página sólo acepta .jpg."""
    candidatas = [publicacion.get("thumbnailUrl"), publicacion.get("mediaUrl")]
    for hijo in publicacion.get("children") or []:
        if isinstance(hijo, dict) and hijo.get("mediaType") != "VIDEO":
            candidatas.append(hijo.get("mediaUrl"))
            break
    vistas: list[str] = []
    for url in candidatas:
        if isinstance(url, str) and url.startswith("https://") and url not in vistas:
            vistas.append(url)
    return vistas


def texto_alternativo(publicacion: dict, fecha: datetime) -> str:
    """El texto alternativo de Instagram si lo hay (no existe para los reels);
    si no, uno simple con el tipo y la fecha."""
    propio = " ".join(str(publicacion.get("altText") or "").split())
    if propio:
        return propio
    dia = f"{fecha.day} de {MESES[fecha.month - 1]} de {fecha.year}"
    clase = "Video publicado" if publicacion.get("mediaType") == "VIDEO" else "Foto publicada"
    return f"{clase} por la Biblioteca Edgar Morisoli el {dia}."


def traer_publicaciones(sesion: requests.Session, url: str) -> list[dict]:
    """Publicaciones del feed de Behold. Ante cualquier problema, termina con
    error sin haber tocado nada."""
    try:
        r = sesion.get(url, timeout=ESPERA)
    except requests.RequestException as error:
        # El mensaje de requests incluye la URL del feed: no se imprime.
        fallar(f"No se pudo conectar con el feed de Behold ({type(error).__name__}). "
               "No se tocó noticias.json.")
    if r.status_code != 200:
        fallar(f"El feed de Behold respondió HTTP {r.status_code}: {r.text[:200]!r}. "
               "No se tocó noticias.json.")
    try:
        datos = r.json()
    except ValueError:
        fallar("El feed de Behold respondió algo que no es JSON. No se tocó noticias.json.")

    # Los feeds actuales mandan {"username": ..., "posts": [...]}; los viejos
    # (v1) mandaban la lista sola. Se aceptan los dos.
    posts = datos.get("posts") if isinstance(datos, dict) else datos
    if not isinstance(posts, list):
        fallar("El feed de Behold no trae una lista de publicaciones. No se tocó noticias.json.")
    return [p for p in posts if isinstance(p, dict)]


def es_jpeg(contenido: bytes) -> bool:
    return contenido[:3] == b"\xff\xd8\xff"


def descargar_foto(sesion: requests.Session, urls: list[str], destino: Path) -> bool:
    """Prueba las URLs en orden hasta que una devuelva un JPEG. Se escribe en
    un .tmp y se renombra al final, para no dejar nunca un .jpg a medio bajar."""
    motivos = []
    for url in urls:
        try:
            r = sesion.get(url, timeout=ESPERA)
        except requests.RequestException as error:
            motivos.append(type(error).__name__)
            continue
        if r.status_code != 200:
            motivos.append(f"HTTP {r.status_code}")
            continue
        if len(r.content) > TAMANIO_MAXIMO:
            motivos.append(f"demasiado grande ({len(r.content) // 1024} KB)")
            continue
        # Se mira el contenido y no el content-type: el sitio la sirve como
        # .jpg, así que tiene que ser JPEG de verdad (no WebP, no un video).
        if not es_jpeg(r.content):
            motivos.append(f"no es JPEG ({r.headers.get('content-type', '?')})")
            continue
        temporal = destino.with_suffix(".tmp")
        temporal.write_bytes(r.content)
        temporal.replace(destino)
        return True
    avisar(f"No se pudo bajar la foto de {destino.stem}: {', '.join(motivos) or 'sin URL'}")
    return False


def main() -> None:
    # En Windows la consola no siempre usa UTF-8 y las tildes salen rotas.
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    url_feed = (os.environ.get("BEHOLD_URL") or "").strip()
    if not url_feed:
        fallar("Falta la variable de entorno BEHOLD_URL. Cargala (como secret BEHOLD_NOTICIAS) en Settings > "
               "Secrets and variables > Actions del repositorio.")
    if not url_feed.startswith("https://"):
        fallar("BEHOLD_URL tiene que empezar con https://.")

    sesion = requests.Session()
    sesion.headers["User-Agent"] = "biblioteca-morisoli-sync/3.0"

    validas = []
    vistos = set()
    for pub in traer_publicaciones(sesion, url_feed):
        codigo = shortcode_de(pub)
        fecha = leer_fecha(pub.get("timestamp"))
        if not (codigo and fecha):
            avisar(f"Se salteó una publicación sin enlace o fecha válidos (id {pub.get('id')!r}).")
            continue
        # Dos entradas con el mismo shortcode pisarían la misma foto.
        if codigo in vistos:
            continue
        vistos.add(codigo)
        validas.append((fecha, codigo, pub))

    if not validas:
        fallar("El feed de Behold no trajo publicaciones. No se tocó noticias.json.")

    validas.sort(key=lambda v: v[0], reverse=True)
    validas = validas[:CANTIDAD]

    DIR_FOTOS.mkdir(parents=True, exist_ok=True)
    ARCHIVO_JSON.parent.mkdir(parents=True, exist_ok=True)

    noticias = []
    for fecha_utc, codigo, pub in validas:
        fecha = fecha_utc.astimezone(ARGENTINA)
        foto = DIR_FOTOS / f"{codigo}.jpg"
        # El shortcode no cambia: si la foto ya está, no se vuelve a bajar.
        # Así no hay commits nuevos cuando no hubo publicaciones nuevas.
        tiene_foto = foto.exists() or descargar_foto(sesion, urls_de_foto(pub), foto)

        enlace = pub.get("permalink") or ""
        if not enlace.startswith("https://www.instagram.com/"):
            enlace = f"https://www.instagram.com/p/{codigo}/"

        noticias.append({
            "id": codigo,
            "url": enlace,
            "imagen": f"/noticias/{codigo}.jpg" if tiene_foto else "",
            "alt": texto_alternativo(pub, fecha),
            "caption": resumir(pub.get("caption")),
            "fecha": fecha.date().isoformat(),
        })

    # Borra las fotos de publicaciones que ya no están en el feed, para que el
    # repositorio no crezca para siempre.
    vigentes = {f"{n['id']}.jpg" for n in noticias}
    for vieja in DIR_FOTOS.glob("*.jpg"):
        if vieja.name not in vigentes:
            vieja.unlink()
            print(f"Foto borrada: {vieja.name}")
    for resto in DIR_FOTOS.glob("*.tmp"):
        resto.unlink()

    # Sólo se reescribe el JSON si cambió el contenido. Si se escribiera
    # siempre (con una fecha de "actualizado" nueva), habría un commit y un
    # deploy en cada corrida aunque no hubiera nada nuevo.
    anterior = None
    if ARCHIVO_JSON.exists():
        try:
            anterior = json.loads(ARCHIVO_JSON.read_text(encoding="utf-8")).get("noticias")
        except (json.JSONDecodeError, AttributeError):
            anterior = None

    if anterior == noticias:
        print("Sin publicaciones nuevas.")
        return

    datos = {
        "actualizado": datetime.now(ARGENTINA).isoformat(timespec="minutes"),
        "perfil": f"https://www.instagram.com/{PERFIL}/",
        "noticias": noticias,
    }
    ARCHIVO_JSON.write_text(json.dumps(datos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"OK: {len(noticias)} publicaciones guardadas en {ARCHIVO_JSON.relative_to(RAIZ)}")


if __name__ == "__main__":
    main()
