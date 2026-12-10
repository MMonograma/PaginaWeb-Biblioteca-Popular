// ---------------------------------------------------------------------------
// SECCIONES PLEGABLES (Biblio-Interactiva)
//
// El contenido de cada sección se pide recién la primera vez que se abre:
// quien entra a la página no descarga la planilla, las tapas ni el recorrido
// hasta que los quiere ver. Un enlace con #ancla abre su sección solo.
// ---------------------------------------------------------------------------

const CARGADORES = {
  "leer-en-linea": () => import("./lecturas.js").then((m) => m.cargarLecturas()),
  "recorrido-virtual": () => import("./recorrido.js").then((m) => m.iniciarRecorrido()),
};

const cargadas = new Map();

function cargar(seccion) {
  if (!cargadas.has(seccion.id)) {
    const cargador = CARGADORES[seccion.id];
    cargadas.set(seccion.id, Promise.resolve(cargador?.()).catch((e) => console.warn(seccion.id, e.message)));
  }
  return cargadas.get(seccion.id);
}

// #leer-novelas, #leer-cuentos… son categorías que todavía no existen en la
// página (las arma lecturas.js), pero viven en la sección de lectura.
async function irAlAncla() {
  const id = decodeURIComponent(location.hash.slice(1));
  if (!id) return;
  const destino = document.getElementById(id);
  const seccion = destino?.closest("[data-seccion]") ?? (id.startsWith("leer-") && document.getElementById("leer-en-linea"));
  if (!seccion || (seccion.open && destino)) return;
  seccion.open = true;
  await cargar(seccion);
  document.getElementById(id)?.scrollIntoView({ block: "start" });
}

export function iniciarSecciones() {
  for (const seccion of document.querySelectorAll("[data-seccion]")) {
    seccion.addEventListener("toggle", () => seccion.open && cargar(seccion));
    // El navegador puede restaurar una sección abierta al volver atrás.
    if (seccion.open) cargar(seccion);
  }
  window.addEventListener("hashchange", irAlAncla);
  irAlAncla();
}
