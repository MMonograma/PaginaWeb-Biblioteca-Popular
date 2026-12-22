// ---------------------------------------------------------------------------
// LECTURAS EN LÍNEA (Biblio-Interactiva) — leídas en vivo desde Google Sheets.
//
// Cada fila de la planilla es una obra con su PDF en Google Drive. Las obras
// se agrupan por la columna "categoria", en el orden en que aparecen en la
// hoja, con una barra de accesos arriba. Al tocar una tarjeta, el PDF se abre
// en un <dialog> con el visor de Drive adentro. Para sumar una obra alcanza con agregar la fila y
// recargar: no hay que volver a publicar el sitio.
//
// Columnas de la hoja (fila 1):
//   id | activo | titulo | autor | categoria | descripcion | portada_url | pdf_url
//
// Igual que en talleres.js: lo que llega de la hoja se inserta con
// textContent, y de pdf_url sólo se usa el ID del archivo (letras, números,
// - y _), así que el iframe nunca puede apuntar a otro lado que no sea Drive.
// ---------------------------------------------------------------------------

import { HOJA_LECTURAS_CSV, LECTURAS_RESPALDO } from "./datos.js";
import { filasAObjetos, normalizarFila } from "./csv.js";
import { idDeDrive, urlDeImagen, urlVisorDrive, urlArchivoDrive, urlMiniaturaDrive } from "./fuente-datos.js";
import { transicion, imagenVisible, cierreConTransicion } from "./efectos.js";

const ESPERA_MAXIMA_MS = 8000;
// Cada categoría arranca con INICIALES obras visibles; cada "Ver más" suma
// una TANDA (dos filas en escritorio) hasta mostrarlas todas.
const INICIALES = 4;
const TANDA = 8;
const SIN_CATEGORIA = "Otras lecturas";
const AFIRMATIVOS = new Set(["si", "sí", "s", "x", "yes", "true", "1"]);

const mostrar = (id, visible) => document.getElementById(id)?.classList.toggle("hidden", !visible);

// --- De la fila de la hoja a una obra ---------------------------------------

// Sin columna "activo" se muestra todo; con ella, sólo lo marcado como SI.
// NO (o vacío) oculta la obra sin borrar la fila: útil para las que todavía
// esperan permiso de publicación.
const estaActiva = (fila) => !("activo" in fila) || AFIRMATIVOS.has(fila.activo.toLowerCase());

// Las claves ya vienen normalizadas: "pdf_url" → "pdfurl".
function aObra(fila) {
  const pdf = idDeDrive(fila.pdfurl || fila.pdf || fila.enlace || fila.drive);
  return {
    // El ID del PDF identifica la obra: es único y no depende de la columna id.
    id: pdf,
    pdf,
    titulo: fila.titulo || "",
    autor: fila.autor || "",
    categoria: fila.categoria || "",
    descripcion: fila.descripcion || "",
    // Sin portada propia, la primera página del PDF hace de tapa.
    portada: urlDeImagen(fila.portadaurl || fila.portada || fila.imagen) || (pdf ? urlMiniaturaDrive(pdf) : ""),
  };
}

// Una fila sin título o sin un enlace de Drive reconocible no se publica:
// mejor una tarjeta menos que un botón "Leer" que no abre nada.
const prepararObras = (filas) =>
  filas
    .filter(estaActiva)
    .map(aObra)
    .filter((o) => o.titulo && o.pdf);

const obrasDeRespaldo = () => prepararObras(LECTURAS_RESPALDO.map(normalizarFila));

// --- Lectura de la planilla -------------------------------------------------

async function traerObras() {
  if (!HOJA_LECTURAS_CSV) {
    console.info("HOJA_LECTURAS_CSV está vacía en src/datos/sitio.js: se muestran las lecturas de respaldo.");
    return obrasDeRespaldo();
  }

  const respuesta = await fetch(HOJA_LECTURAS_CSV, {
    cache: "no-cache",
    signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
  });
  if (!respuesta.ok) throw new Error(`Google respondió ${respuesta.status}`);

  const texto = await respuesta.text();
  // Si la hoja se despublica, Google devuelve una página HTML en vez del CSV.
  if (/^\s*</.test(texto)) throw new Error("La hoja no devolvió un CSV (¿se dejó de publicar?)");

  return prepararObras(filasAObjetos(texto));
}

// --- Tarjetas ---------------------------------------------------------------

// Pone el texto si hay dato; si no, saca el elemento para no dejar huecos.
function texto(nodo, selector, valor) {
  const el = nodo.querySelector(selector);
  if (!el) return;
  const limpio = String(valor ?? "").trim();
  if (limpio) el.textContent = limpio;
  else el.remove();
}

function tarjetaObra(obra, plantilla) {
  const nodo = plantilla.content.cloneNode(true);

  texto(nodo, "[data-titulo]", obra.titulo);
  texto(nodo, "[data-autor]", obra.autor);
  texto(nodo, "[data-descripcion]", obra.descripcion);
  // La tapa de diseño (la que se ve si no hay imagen) lleva los mismos datos.
  for (const el of nodo.querySelectorAll("[data-tapa-titulo]")) el.textContent = obra.titulo;
  for (const el of nodo.querySelectorAll("[data-tapa-autor]")) el.textContent = obra.autor;

  const boton = nodo.querySelector("[data-leer]");
  if (boton) boton.dataset.leer = obra.id;

  // La imagen empieza invisible y se muestra sólo si carga: si el PDF es
  // privado o el enlace falla, queda la tapa de diseño de abajo.
  const img = nodo.querySelector("[data-portada]");
  if (img && obra.portada) {
    img.addEventListener("load", () => img.naturalWidth > 10 && img.classList.remove("invisible"), { once: true });
    img.addEventListener("error", () => img.remove(), { once: true });
    img.src = obra.portada;
  } else {
    img?.remove();
  }

  return nodo;
}

// --- Categorías ---------------------------------------------------------------

// "Obras de teatro" → "obras-de-teatro", para el id de cada sección.
const slug = (texto) =>
  String(texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Agrupa respetando el orden de la hoja: la primera vez que aparece una
// categoría define su lugar. Para cambiar el orden de las secciones alcanza
// con reordenar las filas de la planilla.
function agrupar(obras) {
  const grupos = new Map();
  for (const obra of obras) {
    const nombre = obra.categoria || SIN_CATEGORIA;
    if (!grupos.has(nombre)) grupos.set(nombre, []);
    grupos.get(nombre).push(obra);
  }
  return [...grupos].map(([nombre, lista]) => ({ nombre, id: `leer-${slug(nombre)}`, obras: lista }));
}

const cantidad = (n) => `${n} ${n === 1 ? "obra" : "obras"}`;

function seccionCategoria(grupo, plantillas) {
  const nodo = plantillas.categoria.content.cloneNode(true);
  const seccion = nodo.querySelector("[data-categoria-seccion]");
  seccion.id = grupo.id;
  seccion.setAttribute("aria-labelledby", `${grupo.id}-titulo`);

  const titulo = nodo.querySelector("[data-categoria-titulo]");
  titulo.id = `${grupo.id}-titulo`;
  titulo.textContent = grupo.nombre;
  nodo.querySelector("[data-categoria-cantidad]").textContent = cantidad(grupo.obras.length);

  const grilla = nodo.querySelector("[data-categoria-grilla]");
  grilla.id = `${grupo.id}-lista`;
  grilla.replaceChildren(...grupo.obras.map((o) => tarjetaObra(o, plantillas.obra)));

  const mas = nodo.querySelector("[data-categoria-mas]");
  const items = [...grilla.children];
  if (items.length <= INICIALES) {
    mas.remove();
    return nodo;
  }

  // Las que todavía no se muestran quedan ocultas: hidden también las saca
  // del lector de pantalla y del orden de tabulación, y sus tapas no se
  // descargan hasta que aparecen (loading="lazy" no baja lo que no se ve).
  const boton = mas.querySelector("button");
  boton.setAttribute("aria-controls", grilla.id);
  let visibles = INICIALES;

  const aplicar = () => {
    items.forEach((li, i) => li.classList.toggle("hidden", i >= visibles));
    const quedan = items.length - visibles;
    boton.textContent = quedan > 0 ? `Ver más (${quedan === 1 ? "queda 1" : `quedan ${quedan}`})` : "Ver menos";
    boton.setAttribute("aria-expanded", String(quedan <= 0));
  };
  aplicar();

  boton.addEventListener("click", () => {
    if (visibles >= items.length) {
      visibles = INICIALES;
      aplicar();
      seccion.scrollIntoView({ block: "start" });
      return;
    }
    const primeraNueva = visibles;
    visibles = Math.min(visibles + TANDA, items.length);
    aplicar();
    // El foco pasa a la primera obra nueva, para seguir leyendo desde ahí.
    items[primeraNueva].querySelector("[data-leer]")?.focus({ preventScroll: true });
  });
  return nodo;
}

const CLASES_CHIP =
  "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition";
const CHIP_INACTIVO =
  "border-biblio-pistachio text-biblio-moss hover:border-biblio-sage hover:bg-biblio-pistachio/40 dark:border-biblio-moss dark:text-biblio-pistachio dark:hover:bg-biblio-moss";
const CHIP_ACTIVO = "border-biblio-moss bg-biblio-moss text-biblio-paper dark:border-biblio-pistachio dark:bg-biblio-pistachio dark:text-biblio-charcoal";

function pintarCategorias(grupos) {
  const nav = document.getElementById("lecturas-categorias");
  const lista = nav?.querySelector("[data-categorias-lista]");
  if (!nav || !lista) return;

  // Con una sola categoría la barra no aporta nada.
  nav.classList.toggle("hidden", grupos.length < 2);
  if (grupos.length < 2) return;

  const chips = new Map();
  lista.replaceChildren(
    ...grupos.map((g) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = `#${g.id}`;
      a.className = `${CLASES_CHIP} ${CHIP_INACTIVO}`;
      const nombre = document.createElement("span");
      nombre.textContent = g.nombre;
      const numero = document.createElement("span");
      numero.className = "text-xs font-medium opacity-70";
      numero.textContent = String(g.obras.length);
      numero.setAttribute("aria-label", cantidad(g.obras.length));
      a.append(nombre, numero);
      li.append(a);
      chips.set(g.id, a);
      return li;
    })
  );

  // Marca la categoría que se está mirando. aria-current además del color,
  // para que el lector de pantalla también lo anuncie.
  if (!("IntersectionObserver" in window)) return;
  const marcar = (id) => {
    for (const [clave, chip] of chips) {
      const activo = clave === id;
      chip.className = `${CLASES_CHIP} ${activo ? CHIP_ACTIVO : CHIP_INACTIVO}`;
      if (activo) {
        chip.setAttribute("aria-current", "true");
        // En celular la barra se desplaza sola para mostrar el chip activo.
        // Se mueve sólo la barra: scrollIntoView cortaría el desplazamiento
        // suave de la página a mitad de camino al tocar un chip.
        const izquierda = chip.offsetLeft - lista.offsetLeft;
        if (izquierda < lista.scrollLeft || izquierda + chip.offsetWidth > lista.scrollLeft + lista.clientWidth) {
          lista.scrollTo({ left: Math.max(0, izquierda - 16), behavior: "smooth" });
        }
      } else {
        chip.removeAttribute("aria-current");
      }
    }
  };
  // El observador avisa sólo de las secciones que cambiaron: se lleva la
  // cuenta de todas las que están en la franja y se marca la primera.
  const enFranja = new Set();
  const observador = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) enFranja[e.isIntersecting ? "add" : "delete"](e.target.id);
      const primera = grupos.find((g) => enFranja.has(g.id));
      if (primera) marcar(primera.id);
    },
    // Cuenta como "la que se está viendo" la sección que cruza la franja de
    // arriba de la pantalla, justo debajo del encabezado y la barra.
    { rootMargin: "-150px 0px -60% 0px" }
  );
  for (const g of grupos) {
    const seccion = document.getElementById(g.id);
    if (seccion) observador.observe(seccion);
  }
}

// --- Visor (modal) ----------------------------------------------------------
// <dialog> nativo, como la ficha del libro: Escape, foco atrapado y fondo
// inerte vienen del navegador. Acá se carga el PDF al abrir y se descarga al
// cerrar, para que un PDF pesado no siga ocupando memoria ni datos móviles.

function iniciarVisor(obras) {
  const dialogo = document.getElementById("visor-lectura");
  if (!dialogo || typeof dialogo.showModal !== "function") return;

  const $ = (sel) => dialogo.querySelector(sel);
  const iframe = $("[data-visor-iframe]");
  const titulo = $("#visor-titulo");
  const miniatura = $("[data-visor-tapa]");
  const marcoTarjeta = () => disparador?.closest("article")?.querySelector("[data-marco-tapa]");
  let disparador = null;

  // El load del iframe llega también cuando Drive responde con un error
  // (archivo privado, enlace roto): en ese caso el propio Drive muestra el
  // aviso dentro del visor, y el enlace "Abrir en Drive" sigue a mano.
  iframe.addEventListener("load", () => {
    if (!dialogo.open || iframe.src === "about:blank") return;
    iframe.classList.remove("invisible");
    mostrar("visor-cargando", false);
  });

  function abrir(obra, origen) {
    disparador = origen ?? null;

    titulo.textContent = obra.titulo;
    const autor = $("[data-visor-autor]");
    autor.textContent = obra.autor;
    autor.classList.toggle("hidden", !obra.autor);
    iframe.title = `Lectura de «${obra.titulo}»${obra.autor ? `, de ${obra.autor}` : ""}`;
    for (const enlace of dialogo.querySelectorAll("[data-visor-drive]")) enlace.href = urlArchivoDrive(obra.pdf);

    iframe.classList.add("invisible");
    mostrar("visor-cargando", true);
    iframe.src = urlVisorDrive(obra.pdf);

    // La tapa de la tarjeta viaja hasta la miniatura del encabezado del visor.
    const tapa = imagenVisible(marcoTarjeta()?.querySelector("img"));
    if (tapa) miniatura.src = tapa;
    else miniatura.removeAttribute("src");
    miniatura.classList.toggle("hidden", !tapa);
    $("[data-visor-icono]").classList.toggle("sm:block", !tapa);

    transicion(
      () => {
        if (!dialogo.open) dialogo.showModal();
        // El foco va al título y no al botón de cerrar, para que el lector de
        // pantalla anuncie qué obra se abrió.
        titulo.focus();
      },
      tapa ? { desde: marcoTarjeta(), hacia: miniatura } : {}
    );
  }

  document.addEventListener("click", (evento) => {
    const boton = evento.target.closest("[data-leer]");
    if (!boton) return;
    const obra = obras.get(boton.dataset.leer);
    if (obra) abrir(obra, boton);
  });

  // Botón, Escape o clic en el fondo oscuro.
  cierreConTransicion(dialogo, $("[data-cerrar-visor]"), () =>
    miniatura.hasAttribute("src") ? { desde: miniatura, hacia: marcoTarjeta() } : {}
  );

  dialogo.addEventListener("close", () => {
    iframe.src = "about:blank";
    disparador?.focus();
    disparador = null;
  });
}

// --- Punto de entrada -------------------------------------------------------

export function cargarLecturas() {
  const contenedor = document.getElementById("lecturas-grid");
  const plantillas = {
    obra: document.getElementById("tpl-lectura"),
    categoria: document.getElementById("tpl-categoria"),
  };
  if (!contenedor || !plantillas.obra || !plantillas.categoria) return null;

  const obras = new Map();
  const pintar = (lista) => {
    obras.clear();
    for (const obra of lista) obras.set(obra.id, obra);
    const grupos = agrupar(lista);
    contenedor.replaceChildren(...grupos.map((g) => seccionCategoria(g, plantillas)));
    pintarCategorias(grupos);
    // Hoja sin filas activas: se avisa en vez de dejar la sección vacía.
    mostrar("lecturas-vacio", !lista.length);
  };

  iniciarVisor(obras);

  return (async () => {
    try {
      pintar(await traerObras());
    } catch (error) {
      console.warn("No se pudieron cargar las lecturas:", error.message);
      pintar(obrasDeRespaldo());
      mostrar("lecturas-aviso", true);
    } finally {
      mostrar("lecturas-skeleton", false);
    }
  })();
}
