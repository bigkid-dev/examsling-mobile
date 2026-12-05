import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src");

/** "./store" -> "./store.ts" / "./store/index.ts", and "@/x" -> src/x. */
function resolveLocal(specifier, parentURL) {
  let base;
  if (specifier.startsWith("@/")) {
    base = path.join(SRC, specifier.slice(2));
  } else if (specifier.startsWith(".") && parentURL) {
    base = path.resolve(path.dirname(fileURLToPath(parentURL)), specifier);
  } else {
    return null;
  }
  if (path.extname(base) && existsSync(base)) return pathToFileURL(base).href;
  for (const candidate of [
    `${base}.ts`,
    `${base}.tsx`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ]) {
    if (existsSync(candidate)) return pathToFileURL(candidate).href;
  }
  return null;
}

export async function resolve(specifier, context, next) {
  const hit = resolveLocal(specifier, context.parentURL);
  // Deliberately no `format`: letting Node infer it from the .ts/.tsx
  // extension is what routes the file through type-stripping. Forcing
  // "module" skips that and the first `export type` is a syntax error.
  if (hit) return { url: hit, shortCircuit: true };
  return next(specifier, context);
}
