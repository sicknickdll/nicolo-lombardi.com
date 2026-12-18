// ─────────────────────────────────────────────────────────────────────────────
// ARCHIVE CONTENT: the collections listed on /archive/, each with its own page.
//
// Each collection:  id (address: /archive/<id>/), title, blurb, subtext (shown on its loading
//                   screen), icon (image, or null for a
//                   placeholder tile), items.
// Each item:        id, name, type, country, location (use "Unknown" if you do not know),
//                   front / back: transparent scans in assets/archive/<collection>/,
//                   ratio: front width ÷ height (sets the card's shape in 3D),
//                   bulge: how plump it is (sachets 0.04, napkins 0.01).
// Add a scan: put <id>-front.webp, <id>-back.webp and <id>-thumb.webp in the folder (see
// README), add an item here, run `node tools/build.mjs`.
// ─────────────────────────────────────────────────────────────────────────────
const scan = (dir, id) => ({
  front: `/assets/archive/${dir}/${id}-front.webp`,
  back: `/assets/archive/${dir}/${id}-back.webp`,
  thumb: `/assets/archive/${dir}/${id}-thumb.webp`,
});

// Interactive pieces in the Archive, each with its own page at /archive/<id>/ (not a collection
// of scans). icon: the images that float out of its folder on the desktop.
export const experiences = [
  {
    id: "tarot",
    title: "THE TAROT READER",
    label: "tarot",
    blurb:
      "An interactive tarot reading by candlelight: a fortune teller in the dark, twenty-one Major Arcana illustrated for this archive, a guiding card and a cross of five.",
    icon: ["death", "star", "moon", "magician", "sun"].map((id) => `/assets/archive/tarot/${id}-thumb.webp`),
  },
  {
    id: "aquarium",
    title: "ASCII AQUARIUM",
    label: "aquarium",
    blurb: "Draw a fish, drop it in, feed it. An ASCII tank where drawn fish swim, eat, grow, quarrel, fall in love and lay eggs.",
    icon: [],
    hidden: true, // off the Archive desktop and the sitemap; the page still works at its address
  },
  {
    id: "point-art",
    title: "POINT-ART",
    label: "point-art",
    blurb:
      "Click anywhere and a finger from the history of painting points right at it. Michelangelo, Leonardo, Caravaggio and more, the most famous paintings first, each with its title, painter and collection.",
    icon: [],
  },
];

// Projects named on the Archive landing that have no page yet: their links lead to the 404 page.
export const upcoming = [
  { title: "KONBINI WARS", href: "/archive/konbini-wars/" },
  { title: "35 MM", href: "/archive/35-mm/" },
];

export const collections = [
  {
    id: "la-barra",
    title: "LA BARRA",
    blurb: "An archive of paper napkins and sugar sachets found in bars around the world.",
    subtext: "A graphic archive of items found in bars and restaurants all over the world, to preserve graphic identity over the years.",
    icon: null, // placeholder tile for now: set to an image path when there is one
    items: [
      {
        id: "bar-luce",
        name: "Bar Luce",
        type: "Napkin",
        country: "Italy",
        location: "Milan",
        ratio: 1.0332,
        bulge: 0.012,
        ...scan("la-barra", "bar-luce"),
      },
      {
        id: "museo-del-jamon",
        name: "Museo del Jamón",
        type: "Napkin",
        country: "Spain",
        location: "Madrid",
        ratio: 0.699,
        bulge: 0.012,
        ...scan("la-barra", "museo-del-jamon"),
      },
      {
        id: "gracias-por-su-visita-01",
        name: "Gracias por su visita (I)",
        type: "Napkin",
        country: "Spain",
        location: "Madrid",
        ratio: 0.7169,
        bulge: 0.012,
        ...scan("la-barra", "gracias-por-su-visita-01"),
      },
      {
        id: "gracias-por-su-visita-02",
        name: "Gracias por su visita (II)",
        type: "Napkin",
        country: "Spain",
        location: "Madrid",
        ratio: 0.7445,
        bulge: 0.012,
        ...scan("la-barra", "gracias-por-su-visita-02"),
      },
      {
        id: "good-news-kraft",
        name: "Good News",
        type: "Sugar Sachet",
        country: "Spain",
        location: "Madrid",
        ratio: 1.5046,
        bulge: 0.045,
        ...scan("la-barra", "good-news-kraft"),
      },
      {
        id: "good-news-white",
        name: "Good News",
        type: "Sugar Sachet",
        country: "Spain",
        location: "Madrid",
        ratio: 1.2221,
        bulge: 0.045,
        ...scan("la-barra", "good-news-white"),
      },
      {
        id: "el-internacional",
        name: "El Internacional",
        type: "Coaster",
        country: "Spain",
        location: "Madrid",
        ratio: 0.9927,
        bulge: 0.008,
        ...scan("la-barra", "el-internacional"),
      },
      {
        id: "harveys",
        name: "Harvey's",
        type: "Coaster",
        country: "Spain",
        location: "Madrid",
        ratio: 0.9797,
        bulge: 0.008,
        ...scan("la-barra", "harveys"),
      },
      {
        id: "san-miguel",
        name: "San Miguel",
        type: "Coaster",
        country: "Spain",
        location: "Madrid",
        ratio: 0.9707,
        bulge: 0.008,
        ...scan("la-barra", "san-miguel"),
      },
      {
        id: "las-farolas",
        name: "Las Farolas",
        type: "Napkin",
        country: "Spain",
        location: "Madrid",
        ratio: 0.7386,
        bulge: 0.012,
        ...scan("la-barra", "las-farolas"),
      },
      {
        id: "cafe-saula",
        name: "Café Saula",
        type: "Sugar Sachet",
        country: "Spain",
        location: "Madrid",
        ratio: 2.3891,
        bulge: 0.045,
        ...scan("la-barra", "cafe-saula"),
      },
      {
        id: "viena-capellanes",
        name: "Viena Capellanes",
        type: "Napkin",
        country: "Spain",
        location: "Madrid",
        ratio: 0.7186,
        bulge: 0.012,
        ...scan("la-barra", "viena-capellanes"),
      },
      {
        id: "krispy-kreme",
        name: "Krispy Kreme",
        type: "Napkin",
        country: "Spain",
        location: "Madrid",
        ratio: 1.5625,
        bulge: 0.012,
        ...scan("la-barra", "krispy-kreme"),
      },
      // Italy, Florence.
      // The two napkins are one-sided photos: their back reuses the front until the reverse is scanned.
      {
        id: "essse-caffe",
        name: "Essse Caffè",
        type: "Sugar Sachet",
        country: "Italy",
        location: "Florence",
        ratio: 0.8025,
        bulge: 0.045,
        ...scan("la-barra", "essse-caffe"),
      },
      {
        id: "illy-white",
        name: "illy",
        type: "Sugar Sachet",
        country: "Italy",
        location: "Florence",
        ratio: 0.8952,
        bulge: 0.045,
        ...scan("la-barra", "illy-white"),
      },
      {
        id: "illy-kraft",
        name: "illy",
        type: "Sugar Sachet",
        country: "Italy",
        location: "Florence",
        ratio: 0.8744,
        bulge: 0.045,
        ...scan("la-barra", "illy-kraft"),
      },
      {
        id: "illy-napkin",
        name: "illy",
        type: "Napkin",
        country: "Italy",
        location: "Florence",
        ratio: 0.7123,
        bulge: 0.012,
        ...scan("la-barra", "illy-napkin"),
      },
      {
        id: "dini-caffe",
        name: "Dini Caffè",
        type: "Napkin",
        country: "Italy",
        location: "Florence",
        ratio: 0.7523,
        bulge: 0.012,
        ...scan("la-barra", "dini-caffe"),
      },
      {
        id: "fast-zuccheri",
        name: "Fast Zuccheri",
        type: "Sugar Sachet",
        country: "Italy",
        location: "Parma",
        ratio: 0.6391,
        bulge: 0.045,
        ...scan("la-barra", "fast-zuccheri"),
      },
      {
        id: "artcafe-kraft",
        name: "Artcafé",
        type: "Sugar Sachet",
        country: "Italy",
        location: "Parma",
        ratio: 1.6147,
        bulge: 0.045,
        ...scan("la-barra", "artcafe-kraft"),
      },
      {
        id: "artcafe-white",
        name: "Artcafé",
        type: "Sugar Sachet",
        country: "Italy",
        location: "Parma",
        ratio: 1.6416,
        bulge: 0.045,
        ...scan("la-barra", "artcafe-white"),
      },
      {
        id: "farnese-caffe",
        name: "Farnese Caffè",
        type: "Napkin",
        country: "Italy",
        location: "Parma",
        ratio: 0.7796,
        bulge: 0.012,
        ...scan("la-barra", "farnese-caffe"),
      },
    ],
  },
];
