// Member companies — brands/companies attached to the club (Sifat, 2026-11-30: real list).
// "B&F Company Ltd" and "BnF International Co. Ltd" are the same company (Sifat) → one entry.
// Mirrors the future MongoDB `companies` collection (Phase 2.4: admin can add / reorder / upload logos).
//
// logo: media id (content/media.js) or null → the name is set as a typographic wordmark.
//       Never draw or guess a company's logo; only use files the company supplies.
// url:  official website or null (only add verified URLs).
// Names are brands: they stay in English on /ko too.

export const companies = [
    { key: "nexoit-solution", name: "nexoIT Solution", logo: "company-logo-nexoit-solution", url: null },
    { key: "azrun-trading", name: "Azrun Trading", logo: "company-logo-azrun-trading", url: null },
    { key: "brand-cart", name: "Brand Cart Ltd", logo: "company-logo-brand-cart", url: null },
    { key: "str-solutions", name: "STR Solutions Ltd", logo: "company-logo-str-solutions", url: "https://strsltd.com" },
    { key: "korean-trade-services", name: "Korean Trade & Services Ltd", logo: "company-logo-korean-trade-services", url: null },
    { key: "shah-sports", name: "Shah Sports", logo: "company-logo-shah-sports", url: null },
    { key: "bnf-international", name: "BnF International Co. Ltd", logo: "company-logo-bnf-international", url: null },
    { key: "parkscene-group", name: "Parkscene Group", logo: "company-logo-parkscene-group", url: null },
    { key: "reliance-international", name: "Reliance International Inc", logo: "company-logo-reliance-international", url: null },
    { key: "earth-women-beauty-parlour", name: "The Earth Women Beauty Parlour", logo: "company-logo-earth-women-beauty-parlour", url: null },
];
