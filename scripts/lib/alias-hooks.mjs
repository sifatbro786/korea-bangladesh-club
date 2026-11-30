/**
 * Lets plain Node scripts import the app's /content files, which are written for the bundler:
 *   - "@/..." alias (jsconfig.json paths) → project root
 *   - extension-less relative imports ("./about") → "./about.js" / "./about/index.js"
 * Usage: node --import ./scripts/lib/alias-hooks.mjs scripts/<script>.mjs   (Node >= 22.15)
 */
import { existsSync, statSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = pathToFileURL(`${process.cwd()}/`).href;

function withExtension(url) {
    const file = fileURLToPath(url);
    if (existsSync(file) && statSync(file).isFile()) return url;
    for (const ext of [".js", ".mjs"]) if (existsSync(file + ext)) return url + ext;
    if (existsSync(`${file}/index.js`)) return `${url}/index.js`;
    return url;
}

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier.startsWith("@/")) return nextResolve(withExtension(new URL(specifier.slice(2), ROOT).href), context);
        // Only our own source files — never touch packages (their CJS requires resolve on their own).
        const ours = context.parentURL?.startsWith(ROOT) && !context.parentURL.includes("/node_modules/");
        if (ours && (specifier.startsWith("./") || specifier.startsWith("../"))) {
            return nextResolve(withExtension(new URL(specifier, context.parentURL).href), context);
        }
        return nextResolve(specifier, context);
    },
});
