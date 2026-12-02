// ---------------------------------------------------------------------------
// FUENTE ÚNICA DE DATOS INSTITUCIONALES
//
// Todo lo de este archivo se usa en dos lugares a la vez:
//   1. El generador (build.js) lo escribe dentro del HTML: footer, acordeón de
//      horarios, sección Quiénes Somos.
//   2. Se copia a public/js/datos.js para que el navegador calcule el estado
//      "abierto / cerrado" de hoy.
//
// Si cambia un horario o un teléfono, se cambia ACÁ y en ningún otro lado.
// ---------------------------------------------------------------------------

export const BIBLIOTECA = {
  nombre: "Biblioteca Popular Edgar Morisoli",
  nombreCorto: "Edgar Morisoli",

  direccion: {
    calle: "Victor Lordi 73",
    ciudad: "Santa Rosa",
    provincia: "La Pampa",
    codigoPostal: "6300",
    pais: "Argentina",
    // Verificadas en OpenStreetMap el 2026-09-20 para "Víctor Lordi 73, Santa Rosa".
    lat: -36.6277361,
    lon: -64.3046025,
  },

  contacto: {
    telefono: "2954-610340",
    telefonoLink: "+542954610340",
    // Sin +, sin espacios ni guiones: formato que pide la API de wa.me.
    whatsapp: "5492954610340",
    email: "bibliotecapopularedgarmorisoli@gmail.com",
    instagram: "https://www.instagram.com/bibliotecaedgarmorisoli",
    instagramUsuario: "@bibliotecaedgarmorisoli",
    // Pendiente de confirmar con la biblioteca antes de publicarlo.
    facebook: "",
  },

  conabip: {
    registro: "4124",
    // Conectado al catálogo DigiBepé (Koha OPAC).
    // Conexión por HTTP directo para evitar el error de certificado de CONABIP.
    catalogoDisponible: true,
    catalogo: "http://4124.bepe.ar/cgi-bin/koha/opac-main.pl",
    catalogoBusqueda: "http://4124.bepe.ar/cgi-bin/koha/opac-search.pl",
    // Catálogo de respaldo: la hoja «Catálogo de respaldo» (Drive → Recursos
    // Web Biblioteca → Catalogo) publicada como CSV. El buscador la usa sola
    // cuando DigiBepé no responde. Vacío = sin respaldo (el buscador muestra
    // el aviso de siempre). Se obtiene en la hoja con:
    //   Archivo > Compartir > Publicar en la web > Catálogo > Valores separados por comas (.csv)
    catalogoRespaldo:
      "https://docs.google.com/spreadsheets/d/e/2PACX-1vRNj5WDrE0FBEQOxg3tHYzxk4RlZEhPeweyZkCHvcb9J6ZvPzXYCYJoK5jKYi5_Bumb_hm0rK3XfBKx/pub?output=csv",
  },

  // El sitio afirma 2002; CONABIP y la prensa local apuntan a 2003.
  // Se mantiene lo que ya estaba cargado hasta que la biblioteca lo confirme.
  fundacion: "24 de agosto de 2002",
  anioFundacion: 2002,
};

// Tramos de atención por día. Índice = día de la semana (0 = domingo).
// Cada tramo es [horaDesde, minutoDesde, horaHasta, minutoHasta].
export const HORARIOS = {
  0: [],
  1: [],
  2: [[9, 0, 12, 30], [16, 30, 20, 0]],
  3: [[9, 0, 12, 30], [16, 30, 20, 0]],
  4: [[9, 0, 12, 30], [16, 30, 20, 0]],
  5: [[9, 0, 12, 30], [16, 30, 20, 0]],
  6: [],
};

export const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

// Navegación principal. Un solo lugar para el orden y los nombres del menú.
// Biblio-Interactiva va suelta y no dentro de Proyectos: es la puerta de
// entrada para chicos y jóvenes, y un submenú la escondía un clic más abajo.
export const MENU = [
  { texto: "Inicio", url: "index.html" },
  { texto: "Quiénes Somos", url: "quienes-somos.html" },
  { texto: "Noticias", url: "noticias.html" },
  { texto: "Talleres", url: "talleres.html" },
  { texto: "Biblio-Interactiva", url: "biblio-interactiva.html" },
  {
    texto: "Proyectos",
    hijos: [
      { texto: "Extensión Cultural", url: "extension-cultural.html" },
      { texto: "Flotilla Literaria", url: "flotilla-literaria.html" },
      { texto: "Sala de Pensamiento", url: "sala-pensamiento.html" },
    ],
  },
];

// El catálogo sale del menú de texto y pasa a ser un botón al extremo derecho
// del encabezado. No se elimina: el botón del hero sólo está en Inicio, y desde
// cualquier otra página tiene que seguir habiendo un camino al catálogo.
export const ACCESO_CATALOGO = { texto: "Catálogo", url: "catalogo.html" };

// --- Hoja de talleres ------------------------------------------------------
// Planilla "Talleres en Pagina web" en Google Drive. El navegador la lee en
// vivo cada vez que alguien abre la página: no hace falta volver a publicar
// el sitio para que se vean los cambios.
//
// La URL es la que da Google en:
//   Archivo > Compartir > Publicar en la web > (pestaña de talleres) > CSV
// Tiene la forma https://docs.google.com/spreadsheets/d/e/2PACX-.../pub?gid=0&single=true&output=csv
// Mientras esté vacía, el sitio muestra TALLERES_RESPALDO.
export const HOJA_TALLERES_CSV =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vRnsDryGZkMAMjsEVyPkUZ5gMEm-39vi9gitxJE92Bz9Y9adGDFWaD9glKl91tN8LM9qO5HouyIlQPp/pub?gid=0&single=true&output=csv";

// --- Hoja de lecturas (Biblio-Interactiva) ----------------------------------
// Planilla "Biblio-Interactiva en Pagina web" en Google Drive (Recursos Web
// Biblioteca). Igual que la de talleres: el navegador la lee en vivo, así que
// para sumar un cuento alcanza con agregar una fila y recargar la página.
//
// Se obtiene en la planilla con:
//   Archivo > Compartir > Publicar en la web > (pestaña Lecturas) > CSV
// Mientras esté vacía, el sitio muestra LECTURAS_RESPALDO.
export const HOJA_LECTURAS_CSV =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQA8RGnvrRYNlPrH0minX8Gr5xuW_ZYe8_J_KSJFjoHHLQAYkrhHKta4ArObT7ko_DF-MX8Uedej788/pub?gid=0&single=true&output=csv";

// Una muestra de la hoja (una o dos obras por categoría) que se muestra si la
// hoja no está configurada o Google no responde. Sólo obras de dominio público
// (autor fallecido hace más de 70 años, ver src/datos/lectura.js). Los PDF tienen que estar compartidos como
// "Cualquier persona con el enlace: Lector" o el visor muestra
// "Necesitás permiso". Mismas columnas que la hoja (ver DOCUMENTACION.md §7.1).
export const LECTURAS_RESPALDO = [
  { titulo: "El gigante egoísta", autor: "Oscar Wilde", categoria: "Cuentos", pdf_url: "https://drive.google.com/file/d/1agoL4REz-7XSixTNtBxovWDnDDBov0xD/view" },
  { titulo: "El patito feo", autor: "Hans Christian Andersen", categoria: "Cuentos", pdf_url: "https://drive.google.com/file/d/1LcZchlozi3YHkobKokPFsakJNi4SEAkP/view" },
  { titulo: "Cuentos de amor, de locura y de muerte", autor: "Horacio Quiroga", categoria: "Cuentos", pdf_url: "https://drive.google.com/file/d/19WB-uv9IZJxu2S3f6CJrmwR50z-pixiq/view" },
  { titulo: "El libro de la selva", autor: "Rudyard Kipling", categoria: "Cuentos", pdf_url: "https://drive.google.com/file/d/1v8riFMFGFBkRVvUMkTHX394gvYhTC5j-/view" },
  { titulo: "Alicia en el país de las maravillas", autor: "Lewis Carroll", categoria: "Novelas", pdf_url: "https://drive.google.com/file/d/1PmbVUNhOjeXyOfGIb4YZDpYS0ZFHqOYF/view" },
  { titulo: "La isla del tesoro", autor: "Robert Louis Stevenson", categoria: "Novelas", pdf_url: "https://drive.google.com/file/d/1jzJgXwKLskZOGbv8ALDSPumPgh_3FLxh/view" },
  { titulo: "Lazarillo de Tormes", autor: "Anónimo", categoria: "Novelas", pdf_url: "https://drive.google.com/file/d/1uassEU6Ho9PT1eoqZTMocQFMud_C9jj7/view" },
  { titulo: "El gaucho Martín Fierro", autor: "José Hernández", categoria: "Poemas", pdf_url: "https://drive.google.com/file/d/1jUQdfl5s5EWr_8Z4YrR4VSBOPHYurPa2/view" },
  { titulo: "Romeo y Julieta", autor: "William Shakespeare", categoria: "Obras de teatro", pdf_url: "https://drive.google.com/file/d/1jcJRMlr0BNLydJqG_-6ODo73gmnVc1dr/view" },
  { titulo: "El banquete", autor: "Platón", categoria: "Ensayos", pdf_url: "https://drive.google.com/file/d/1kmcL3e-d0iQPKjrzqEPlmi4UTmB3YJZk/view" },
  { titulo: "Las fuerzas extrañas", autor: "Leopoldo Lugones", categoria: "Autores Argentinos", pdf_url: "https://drive.google.com/file/d/1E1fxu6JMNs41grX6ijtm4lUy5HDgD2-b/view" },
];

// Talleres que ya estaban cargados en el sitio. Se muestran mientras la hoja
// no esté configurada, o si falla la conexión con Google.
// Los campos son las mismas columnas de la hoja (ver DOCUMENTACION.md).
export const TALLERES_RESPALDO = [
  { titulo: "Arte y Literatura", categoria: "Infancias", dias_horarios: "Consultar días y horarios", descripcion: "Taller de arte y literatura para las infancias del barrio." },
  { titulo: "Club del Crochet", categoria: "Anual", dias_horarios: "Taller anual", descripcion: "Encuentros para aprender y compartir crochet." },
  { titulo: "Poesía, Memoria y Expresión", categoria: "Adultxs mayores", dias_horarios: "Consultar días y horarios", descripcion: "Un espacio de escritura y memoria para adultxs mayores." },
  { titulo: "La Juglaría", categoria: "Arte gráfico", dias_horarios: "Consultar días y horarios", descripcion: "Taller de arte gráfico." },
  { titulo: "Viñetas en la biblio", categoria: "Historietas", dias_horarios: "Consultar días y horarios", descripcion: "Taller de historietas." },
  { titulo: "Ciclo de cine", categoria: "Cine", dias_horarios: "Último viernes de cada mes", descripcion: "Proyección y charla abierta a la comunidad." },
  { titulo: "Música y Literatura", categoria: "Infancias", dias_horarios: "Consultar días y horarios", descripcion: "Taller de música y literatura para las infancias." },
  { titulo: "Yoga", categoria: "Cuerpo", dias_horarios: "Consultar días y horarios", descripcion: "Clases de yoga abiertas a la comunidad." },
];
