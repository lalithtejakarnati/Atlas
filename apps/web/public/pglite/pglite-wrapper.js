// Load PGlite from local build (not CDN) to avoid network issues and ESM loading problems
// The local build includes all WASM files and chunks
console.log('[PGlite Wrapper] Loading PGlite from local build...');

// Import the local ESM build - PGlite is exported as R_
import * as pgliteModule from '/pglite/index.esm.js';
console.log('[PGlite Wrapper] Local module loaded, exports:', Object.keys(pgliteModule));

// The local build exports PGlite as R_
const PGliteImport = pgliteModule.PGlite;
console.log('[PGlite Wrapper] PGlite found:', !!PGliteImport);

// Set on window for the pglite.ts module to find
window.PGlite = PGliteImport;
console.log('[PGlite Wrapper] PGlite set on window:', !!window.PGlite);

export { PGliteImport as PGlite };
