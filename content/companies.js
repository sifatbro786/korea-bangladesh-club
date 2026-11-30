// Member companies — brands/companies attached to the club (Sifat, 2026-11-30: real list).
// Mirrors the future MongoDB `companies` collection (Phase 2.4: admin can add / reorder / upload logos).
//
// logo: media id (content/media.js) or null → the name is set as a typographic wordmark.
//       Never draw or guess a company's logo; only use files the company supplies.
// url:  official website or null (only add verified URLs).
// Names are brands: they stay in English on /ko too.

export const companies = [
    { key: "nexoit-solution", name: "nexoIT Solution", logo: null, url: null },
    { key: "azrun-trading", name: "Azrun Trading", logo: null, url: null },
    { key: "brand-cart", name: "Brand Cart Ltd", logo: null, url: null },
    { key: "str-solutions", name: "STR Solutions Ltd", logo: null, url: "https://strsltd.com" },
    { key: "korean-trade-services", name: "Korean Trade & Services Ltd", logo: null, url: null },
    { key: "shah-sports", name: "Shah Sports", logo: null, url: null },
    { key: "bnf-international", name: "BnF International Co. Ltd", logo: null, url: null },
    { key: "bf-company", name: "B&F Company Ltd", logo: null, url: null },
    { key: "parkscene-group", name: "Parkscene Group", logo: null, url: null },
    { key: "reliance-international", name: "Reliance International Inc", logo: null, url: null },
    { key: "earth-women-beauty-parlour", name: "The Earth Women Beauty Parlour", logo: null, url: null },
];
