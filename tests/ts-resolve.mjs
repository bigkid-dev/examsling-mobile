/**
 * Lets `node --experimental-strip-types` load the app's TypeScript directly.
 *
 * Metro resolves extensionless relative imports ("./store") and the "@/" alias
 * from tsconfig paths; Node resolves neither. Rather than litter the app with
 * explicit ".ts" specifiers that only exist to satisfy the test runner, this
 * hook teaches Node the same two rules.
 */
import { register } from "node:module";
import { pathToFileURL } from "node:url";

register("./ts-resolve-hooks.mjs", pathToFileURL(import.meta.filename));
