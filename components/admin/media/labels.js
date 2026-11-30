export const SOURCE_LABELS = { club: "Club photo", unsplash: "Unsplash", pexels: "Pexels", upload: "Upload" };

/** Mirrors the site's grade utilities (app/globals.css). */
export const GRADE_OPTIONS = [
    { value: "club", label: "Club grade", hint: "Warm-dark treatment for raw club photos with mixed lighting" },
    { value: "soft", label: "Soft grade", hint: "Light treatment for curated photography (default for uploads)" },
    { value: "none", label: "None", hint: "Untouched — logos, documents, cut-out portraits" },
];

export function formatBytes(bytes) {
    if (!bytes && bytes !== 0) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
}
