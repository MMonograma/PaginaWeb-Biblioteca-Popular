// ---------------------------------------------------------------------------
// EFECTOS VISUALES
//
//   Crossfade       el cambio de tema y el paso de una página a otra se funden.
//   Shared element  la tapa o foto de la tarjeta "viaja" hasta la ficha.
//   Magnification   las tarjetas de libros crecen cerca del cursor, y una lupa
//                   permite leer los afiches en la ficha.
//   Blur            la ficha entra enfocándose (los estilos están en input.css).
//
// Todo es un agregado: usa la View Transitions API del navegador, sin
// librerías. Si el navegador no la tiene, o la persona pidió "reducir
// movimiento" en su sistema, los cambios se hacen igual, pero al instante.
// ---------------------------------------------------------------------------

const raiz = document.documentElement;
const reducirMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
const conMouse = window.matchMedia("(hover: hover) and (pointer: fine)");

export const hayTransiciones = () =>
  typeof document.startViewTransition === "function" && !reducirMovimiento.matches;

const enPantalla = (el) => {
  if (!el?.isConnected) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
};

// --- Crossfade y shared element ---------------------------------------------

let limpiarAnterior = null;

/**
 * Ejecuta cambiar() con una transición. Si se pasan desde y hacia, el primero
 * se transforma en el segundo; un elemento fuera de la pantalla se ignora,
 * para que nada llegue volando desde cualquier lado.
 */
export function transicion(cambiar, { desde, hacia } = {}) {
  if (!hayTransiciones()) {
    cambiar();
    return;
  }
  limpiarAnterior?.();

  const nombrados = new Set();
  const nombrar = (el) => {
    if (!enPantalla(el)) return;
    el.style.viewTransitionName = "compartido";
    nombrados.add(el);
  };
  const soltar = () => {
    for (const el of nombrados) el.style.viewTransitionName = "";
    nombrados.clear();
  };
  let vigente = true;
  const limpiar = () => {
    if (!vigente) return;
    vigente = false;
    soltar();
    raiz.classList.remove("vt-local");
    limpiarAnterior = null;
  };
  limpiarAnterior = limpiar;

  // vt-local: transición dentro de la misma página (ver input.css).
  raiz.classList.add("vt-local");
  nombrar(desde);
  const vt = document.startViewTransition(() => {
    soltar(); // El nombre no puede estar en dos elementos a la vez.
    cambiar();
    if (vigente) nombrar(hacia);
  });
  // Una transición salteada (doble clic, pestaña oculta) no es un error.
  vt.ready.catch(() => {});
  vt.finished.catch(() => {}).finally(limpiar);
}

/** Espera a que una imagen esté lista, pero nunca más de maximo ms. */
export function imagenLista(img, maximo = 150) {
  if (!img?.getAttribute("src")) return Promise.resolve();
  return Promise.race([img.decode().catch(() => {}), new Promise((listo) => setTimeout(listo, maximo))]);
}

/** La dirección de la imagen de una tarjeta, sólo si ya se está viendo. */
export const imagenVisible = (img) =>
  img && img.complete && img.naturalWidth > 10 && !img.classList.contains("invisible") ? img.currentSrc : "";

/**
 * Hace que las tres formas de cerrar un <dialog> (botón, Escape y clic en el
 * fondo) pasen por la misma transición. alCerrar() devuelve { desde, hacia }.
 */
export function cierreConTransicion(dialogo, boton, alCerrar = () => ({})) {
  const cerrar = () => dialogo.open && transicion(() => dialogo.close(), alCerrar());
  boton.addEventListener("click", cerrar);
  dialogo.addEventListener("click", (evento) => {
    if (evento.target === dialogo) cerrar();
  });
  dialogo.addEventListener("cancel", (evento) => {
    if (evento.target !== dialogo || !hayTransiciones()) return;
    evento.preventDefault();
    cerrar();
  });
}

// Entre páginas el fundido lo hace el CSS (@view-transition). Acá sólo se
// marca la foto de la fachada al ir del Inicio a Quiénes Somos, si se está
// viendo: es la misma en las dos páginas y pasa de una a la otra.
function iniciarFotoCompartida() {
  window.addEventListener("pageswap", (evento) => {
    const destino = evento.activation?.entry?.url;
    const foto = document.querySelector("[data-comparte-fachada]");
    if (!evento.viewTransition || !foto || !destino) return;
    if (!/\/quienes-somos(\.html)?$/.test(new URL(destino).pathname) || !enPantalla(foto)) return;
    foto.style.viewTransitionName = "fachada";
    evento.viewTransition.finished.catch(() => {}).finally(() => (foto.style.viewTransitionName = ""));
  });
}

// --- Magnification: tarjetas ---------------------------------------------------
// En las grillas con data-magnifica, cada tarjeta crece según lo cerca que
// tenga el cursor. Se escucha en el documento porque varias grillas se arman
// después de cargar la página (buscador, lecturas).

const AUMENTO = 0.05; // 5 % en el centro de la tarjeta

function iniciarMagnificacion() {
  let grilla = null;
  let pendiente = 0;
  let x = 0;
  let y = 0;

  const soltar = () => {
    if (!grilla) return;
    for (const item of grilla.children) item.style.scale = "";
    grilla = null;
  };

  const aplicar = () => {
    pendiente = 0;
    if (!grilla) return;
    // Primero se mide todo y después se escribe, para no recalcular el diseño
    // una vez por tarjeta. El centro no cambia aunque la tarjeta esté agrandada.
    const medidas = [...grilla.children].map((item) => [item, item.getBoundingClientRect()]);
    for (const [item, r] of medidas) {
      if (!r.width) continue;
      const dx = (x - (r.left + r.width / 2)) / (r.width * 1.5);
      const dy = (y - (r.top + r.height / 2)) / (r.height * 1.2);
      const cerca = Math.max(0, 1 - Math.hypot(dx, dy));
      const suave = cerca * cerca * (3 - 2 * cerca);
      item.style.scale = suave > 0.01 ? (1 + AUMENTO * suave).toFixed(4) : "";
    }
  };

  document.addEventListener(
    "pointermove",
    (evento) => {
      if (evento.pointerType !== "mouse" || !conMouse.matches || reducirMovimiento.matches) return;
      const actual = evento.target.closest?.("[data-magnifica]") ?? null;
      if (actual !== grilla) soltar();
      if (!actual) return;
      grilla = actual;
      x = evento.clientX;
      y = evento.clientY;
      pendiente ||= requestAnimationFrame(aplicar);
    },
    { passive: true }
  );
  raiz.addEventListener("pointerleave", soltar);
}

// --- Magnification: lupa ------------------------------------------------------
// Sólo con mouse: en el celular ya existe el zoom con dos dedos.

const LADO_LUPA = 208;

/** Agrega una lupa que sigue al cursor sobre img, dentro de marco. */
export function ponerLupa(img, marco) {
  const lupa = document.createElement("div");
  lupa.className = "lupa";
  lupa.setAttribute("aria-hidden", "true");
  marco.append(lupa);

  const ocultar = () => lupa.classList.remove("lupa-visible");

  img.addEventListener("pointermove", (evento) => {
    // Los dibujos por defecto (.svg) no tienen nada para ampliar.
    if (evento.pointerType !== "mouse" || !img.naturalWidth || /\.svg($|\?)/.test(img.currentSrc)) return ocultar();
    const foto = img.getBoundingClientRect();
    const caja = marco.getBoundingClientRect();
    // El aumento acompaña a la resolución de la foto: entre 1,8 y 3 veces.
    const zoom = Math.min(3, Math.max(1.8, (img.naturalWidth / foto.width) * 1.2));
    const px = evento.clientX - foto.left;
    const py = evento.clientY - foto.top;

    lupa.style.backgroundImage = `url(${JSON.stringify(img.currentSrc)})`;
    lupa.style.backgroundSize = `${foto.width * zoom}px ${foto.height * zoom}px`;
    lupa.style.backgroundPosition = `${LADO_LUPA / 2 - px * zoom}px ${LADO_LUPA / 2 - py * zoom}px`;
    lupa.style.translate = `${evento.clientX - caja.left - LADO_LUPA / 2}px ${evento.clientY - caja.top - LADO_LUPA / 2}px`;
    lupa.classList.add("lupa-visible");
  });
  img.addEventListener("pointerleave", ocultar);
  img.closest("dialog")?.addEventListener("close", ocultar);
}

// --- Arranque -------------------------------------------------------------------

export function iniciarEfectos() {
  iniciarFotoCompartida();
  iniciarMagnificacion();
}
