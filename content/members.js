// Members page — mirrors the future MongoDB `members` collection + `pages` document (slug: "members").
// Image fields hold media ids; lib/content.js resolves them.
//
// SIMPLIFIED (Sifat, 2026-12-03): for now the page shows ONLY the President and the founding members.
// Officers, the executive committee and the life / corporate / general categories are commented out
// below (kept as dummy data — they are invented names + Unsplash stock portraits, NOT real people).
// To bring a section back: uncomment its data here, in content/ko/members.js, in lib/content-schemas/index.js
// (admin editor) and in app/[locale]/(site)/members/page.js (`ExecutiveCommittee`).
//
// REAL data: President Chongwan Park (Sifat, 2026-11-19) · founding members Mohd. Mahbubar Rahim (Brand Cart, CEO)
// and MD Shafiul Islam (STR Solutions Ltd, Managing Director) — name, company, portrait and, for Mahbubar,
// contact links supplied by Sifat (2026-12-03).
//
// country: "kr" | "bd" · rank orders office bearers (lower = more senior).
// Directory members: image, email, phone, facebook, linkedin are all OPTIONAL — not everyone has a LinkedIn
// (or any of them); an empty value is simply not shown.

export const members = {
    meta: {
        title: "Our members",
        description:
            "The President and founding members of the Korea Bangladesh Business & Cultural Club, Dhaka.",
    },
    hero: {
        label: "Our members",
        title: ["The people", "around the table."],
        intro: "Industrialists, investors, diplomats' families and senior professionals from both countries — the membership that gives the club its weight.",
        image: "dinner-longtable-01",
    },

    leadership: {
        label: "Office bearers",
        title: "Elected to keep the table set.",
        term: "Executive Committee · 2025–2027",
        // REAL (Sifat, 2026-11-19): name + portrait confirmed. Org, country and a message only when the club supplies them.
        president: {
            name: "Chongwan Park",
            role: "President",
            org: null,
            country: null,
            image: "leader-portrait-01",
            message: null,
        },
        // Office bearers beyond the President — commented out for now (dummy data).
        officers: [
            // { rank: 2, name: "Kim Jae-won", role: "Senior Vice President", org: "Managing Director, Korean Trade & Services Ltd", country: "kr", image: "member-portrait-03" },
            // { rank: 3, name: "Tahmina Haque", role: "Vice President", org: "Director, Brand Cart Ltd", country: "bd", image: "member-portrait-13" },
            // { rank: 4, name: "Md. Rafiqul Islam", role: "General Secretary", org: "CEO, nexoIT Solution", country: "bd", image: "member-portrait-06" },
            // { rank: 5, name: "Park Seo-yeon", role: "Joint Secretary", org: "Country Manager, BnF International Co. Ltd", country: "kr", image: "member-portrait-11" },
            // { rank: 6, name: "Imtiaz Hossain", role: "Treasurer", org: "Director, Shah Sports", country: "bd", image: "member-portrait-07" },
            // { rank: 7, name: "Choi Eun-ji", role: "Organising Secretary", org: "Director, BnF International Co. Ltd", country: "kr", image: "member-portrait-10" },
            // { rank: 8, name: "Farhana Rahman", role: "Cultural Affairs Secretary", org: "Proprietor, The Earth Women Beauty Parlour", country: "bd", image: "member-portrait-12" },
        ],
    },

    // Executive committee — commented out for now (dummy data; the page no longer renders it).
    // executive: {
    //     draft: true,
    //     label: "Executive committee",
    //     title: "Members of the executive committee.",
    //     intro: "Elected by the general membership, the committee sets the calendar, reviews applications and represents the club to both governments.",
    //     items: [
    //         { name: "Lee Dong-hyun", org: "Chairman, Parkscene Group", country: "kr", image: "member-portrait-02" },
    //         // REAL (Sifat, 2026-11-30): name, title, company and portrait supplied by Sifat.
    //         { name: "MD Shafiul Islam", org: "Managing Director, STR Solutions Ltd", country: "bd", image: "member-shafiul-islam" },
    //         { name: "Han Ji-soo", org: "Director, Reliance International Inc", country: "kr", image: "member-portrait-04" },
    //         { name: "Jung Hyun-woo", org: "Managing Director, Azrun Trading", country: "kr", image: "member-portrait-01" },
    //         { name: "Kang Mi-rae", org: "Trade Consultant", country: "kr", image: "member-portrait-05" },
    //     ],
    // },

    directory: {
        label: "Member directory",
        title: "The wider membership.",
        note: "Listed with each member's consent.",
        categories: [
            {
                key: "founding",
                label: "Founding members",
                items: [
                    {
                        name: "Mohd. Mahbubar Rahim",
                        org: "CEO, Brand Cart",
                        country: "bd",
                        since: null,
                        image: "member-mahbubar-rahim",
                        email: "mahbub.udoy@brandcartbd.com",
                        phone: "+8801971600051",
                        facebook: "https://www.facebook.com/mahbubrahimudoy",
                        linkedin: "https://www.linkedin.com/in/mahbubrahimudoy",
                    },
                    {
                        name: "MD Shafiul Islam",
                        org: "Managing Director, STR Solutions Ltd",
                        country: "bd",
                        since: null,
                        image: "member-shafiul-islam",
                        email: null,
                        phone: null,
                        facebook: null,
                        linkedin: null, // not everyone has a LinkedIn — empty = not shown
                    },
                    // Dummy founding members — commented out for now.
                    // { name: "Yoon Sang-chul", org: "Director, Korean Trade & Services Ltd", country: "kr", since: 2016 },
                    // { name: "Abdul Karim Bhuiyan", org: "Chairman, Azrun Trading", country: "bd", since: 2016 },
                    // { name: "Seo Young-mi", org: "Director, BnF International Co. Ltd", country: "kr", since: 2016 },
                    // { name: "Nazrul Islam Khan", org: "Chairman, Reliance International Inc", country: "bd", since: 2016 },
                ],
            },
            // Other categories — commented out for now (dummy data; the page + admin allow only one category).
            // {
            //     key: "life",
            //     label: "Life members",
            //     items: [
            //         { name: "Oh Jin-woo", org: "General Manager, BnF International Co. Ltd", country: "kr", since: 2018 },
            //         { name: "Sabrina Akter", org: "Advocate, Supreme Court of Bangladesh", country: "bd", since: 2018 },
            //         { name: "Shin Hye-rin", org: "Korean language teacher", country: "kr", since: 2019 },
            //         { name: "Tanvir Ahmed", org: "Managing Director, Shah Sports", country: "bd", since: 2019 },
            //         { name: "Moon Ki-tae", org: "Representative, Parkscene Group", country: "kr", since: 2021 },
            //     ],
            // },
            // {
            //     key: "corporate",
            //     label: "Corporate members",
            //     items: [
            //         // Real member companies (content/companies.js); representatives are DUMMY like the rest of this file.
            //         { name: "nexoIT Solution", org: "Represented by Md. Rafiqul Islam", country: null, since: null },
            //         { name: "Azrun Trading", org: "Represented by Jung Hyun-woo", country: null, since: null },
            //         { name: "Brand Cart Ltd", org: "Represented by Tahmina Haque", country: null, since: null },
            //         { name: "STR Solutions Ltd", org: "Represented by MD Shafiul Islam", country: null, since: null },
            //         { name: "Korean Trade & Services Ltd", org: "Represented by Kim Jae-won", country: null, since: null },
            //         { name: "Shah Sports", org: "Represented by Imtiaz Hossain", country: null, since: null },
            //         { name: "BnF International Co. Ltd", org: "Represented by Park Seo-yeon", country: null, since: null },
            //         { name: "Parkscene Group", org: "Represented by Lee Dong-hyun", country: null, since: null },
            //         { name: "Reliance International Inc", org: "Represented by Han Ji-soo", country: null, since: null },
            //         { name: "The Earth Women Beauty Parlour", org: "Represented by Farhana Rahman", country: null, since: null },
            //     ],
            // },
            // {
            //     key: "general",
            //     label: "General members",
            //     items: [
            //         { name: "Baek Min-jun", org: "Engineer, nexoIT Solution", country: "kr", since: 2023 },
            //         { name: "Ishrat Jahan Mou", org: "Merchandising Manager, Brand Cart Ltd", country: "bd", since: 2023 },
            //         { name: "Ryu Seung-ho", org: "Graduate researcher, BUET", country: "kr", since: 2024 },
            //         { name: "Fahim Shahriar", org: "Project Manager, STR Solutions Ltd", country: "bd", since: 2024 },
            //         { name: "Song Ha-eun", org: "Programme Officer, Korea–Bangladesh cultural exchange", country: "kr", since: 2025 },
            //         { name: "Mehedi Hasan", org: "Import Manager, Azrun Trading", country: "bd", since: 2025 },
            //     ],
            // },
        ],
    },

    cta: {
        title: "Take your seat at the table.",
        body: "Membership is open to business owners, senior professionals and families with genuine ties to Korea or Bangladesh.",
        link: { label: "Apply for membership", href: "/membership" },
        image: "membership-candle-glasses",
    },
};
