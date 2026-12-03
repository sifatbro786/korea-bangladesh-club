// Korean overrides for content/members.js. Arrays merge by index. Simplified 2026-12-03: President + founding members only (the rest is commented out).
// Korean members' names are written in Hangul here; Bangladeshi names stay in Latin script.

export const membersKo = {
    meta: {
        title: "회원",
        description: "한국-방글라데시 비즈니스 문화 클럽의 회장과 창립 회원.",
    },
    hero: {
        label: "회원",
        title: ["테이블에 함께하는", "사람들."],
        intro: "두 나라의 기업인, 투자자, 외교관 가족, 전문가 — 클럽의 무게를 만드는 회원들입니다.",
    },

    leadership: {
        label: "임원진",
        title: "테이블을 준비하도록 선출된 사람들.",
        term: "운영위원회 · 2025–2027",
        // Name stays in Latin script until the President's Hangul spelling is confirmed.
        president: { role: "회장" },
        // Office bearers beyond the President — commented out for now (same order as the English file).
        // officers: [
        //     { name: "김재원", role: "수석 부회장", org: "Korean Trade & Services Ltd 대표이사" },
        //     { role: "부회장", org: "Brand Cart Ltd 이사" },
        //     { role: "사무총장", org: "nexoIT Solution CEO" },
        //     { name: "박서연", role: "공동 사무총장", org: "BnF International Co. Ltd 지사장" },
        //     { role: "재무", org: "Shah Sports 이사" },
        //     { name: "최은지", role: "조직 담당 이사", org: "BnF International Co. Ltd 이사" },
        //     { role: "문화 담당 이사", org: "The Earth Women Beauty Parlour 대표" },
        // ],
    },

    // Executive committee — commented out for now.
    // executive: {
    //     label: "운영위원회",
    //     title: "운영위원회 위원.",
    //     intro: "정회원 총회에서 선출된 운영위원회는 행사 일정을 정하고, 가입 신청을 검토하며, 두 나라 정부에 클럽을 대표합니다.",
    //     items: [
    //         { name: "이동현", org: "Parkscene Group 회장" },
    //         { org: "STR Solutions Ltd 대표이사" },
    //         { name: "한지수", org: "Reliance International Inc 이사" },
    //         { name: "정현우", org: "Azrun Trading 대표이사" },
    //         { name: "강미래", org: "무역 컨설턴트" },
    //     ],
    // },

    directory: {
        label: "회원 명단",
        title: "클럽의 회원들.",
        note: "회원 본인의 동의를 받아 게시합니다.",
        categories: [
            {
                label: "창립 회원",
                // Names stay in Latin script (Bangladeshi members); only the company + title line is translated.
                items: [
                    { org: "Brand Cart CEO" },
                    { org: "STR Solutions Ltd 대표이사" },
                    // Dummy founding members — commented out for now.
                    // { name: "윤상철", org: "Korean Trade & Services Ltd 이사" },
                    // { org: "Azrun Trading 회장" },
                    // { name: "서영미", org: "BnF International Co. Ltd 이사" },
                    // { org: "Reliance International Inc 회장" },
                ],
            },
            // Other categories (life / corporate / general) — commented out for now.
            // {
            //     label: "평생 회원",
            //     items: [
            //         { name: "오진우", org: "BnF International Co. Ltd 총괄 매니저" },
            //         { org: "방글라데시 대법원 변호사" },
            //         { name: "신혜린", org: "한국어 교사" },
            //         { org: "Shah Sports 대표이사" },
            //         { name: "문기태", org: "Parkscene Group 주재원" },
            //     ],
            // },
            // {
            //     label: "기업 회원",
            //     items: [
            //         // Company names stay English (brands); Korean representatives in Hangul. Same order as English.
            //         { org: "대표: Md. Rafiqul Islam" },
            //         { org: "대표: 정현우" },
            //         { org: "대표: Tahmina Haque" },
            //         { org: "대표: MD Shafiul Islam" },
            //         { org: "대표: 김재원" },
            //         { org: "대표: Imtiaz Hossain" },
            //         { org: "대표: 박서연" },
            //         { org: "대표: 이동현" },
            //         { org: "대표: 한지수" },
            //         { org: "대표: Farhana Rahman" },
            //     ],
            // },
            // {
            //     label: "일반 회원",
            //     items: [
            //         { name: "백민준", org: "nexoIT Solution 엔지니어" },
            //         { org: "Brand Cart Ltd 머천다이징 매니저" },
            //         { name: "류승호", org: "방글라데시 공과대학교(BUET) 대학원 연구원" },
            //         { org: "STR Solutions Ltd 프로젝트 매니저" },
            //         { name: "송하은", org: "한국–방글라데시 문화교류 프로그램 담당관" },
            //         { org: "Azrun Trading 수입 매니저" },
            //     ],
            // },
        ],
    },

    cta: {
        title: "테이블에 함께하세요.",
        body: "멤버십은 한국 또는 방글라데시와 실질적인 인연이 있는 기업인, 전문가, 가족에게 열려 있습니다.",
        link: { label: "회원 가입 신청" },
    },
};
