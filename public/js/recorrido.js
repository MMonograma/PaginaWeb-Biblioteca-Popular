// ---------------------------------------------------------------------------
// RECORRIDO VIRTUAL (H5P)
//
// El recorrido se arma en Lumi (https://app.lumi.education, gratuito) como
// "Virtual Tour (360)", se exporta como HTML y se muestra en un <iframe>.
//
// PARA ACTIVARLO:
//   1. Guardar la exportación en public/recorrido-h5p/index.html (si Lumi
//      genera archivos de medios aparte, van en la misma carpeta).
//   2. En src/paginas/biblio-interactiva.html, agregar al
//      <div id="visor-recorrido">: data-h5p="recorrido-h5p/index.html"
//   3. npm run build
//
// vercel.json ya tiene permisos propios para la carpeta recorrido-h5p/ (H5P
// usa scripts en línea): no cambiarle el nombre sin cambiarlo ahí también.
// Mientras no haya data-h5p, se ve el cartel de "Próximamente".
// ---------------------------------------------------------------------------

export function iniciarRecorrido() {
  const contenedor = document.getElementById("visor-recorrido");
  if (!contenedor?.dataset.h5p) return;

  const marco = document.createElement("iframe");
  marco.src = contenedor.dataset.h5p;
  marco.title = "Recorrido virtual de la biblioteca";
  marco.className = "h-full w-full border-0";
  marco.allowFullscreen = true;
  contenedor.replaceChildren(marco);
}
