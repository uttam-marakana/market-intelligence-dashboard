import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];

// 1. Verify all lazy routes in src/app/router.jsx resolve to existing files
const routerPath = path.join(ROOT, 'src/app/router.jsx');
const routerSource = fs.readFileSync(routerPath, 'utf8');
const lazyImports = [...routerSource.matchAll(/lazy\(\(\)\s*=>\s*import\(["']([^"']+)["']\)\)/g)].map((m) => m[1]);
if (lazyImports.length === 0) {
  errors.push('No lazy route imports found in src/app/router.jsx');
}
for (const rel of lazyImports) {
  const base = path.resolve(path.dirname(routerPath), rel);
  const exists = fs.existsSync(base) || fs.existsSync(`${base}.jsx`) || fs.existsSync(`${base}.js`);
  if (!exists) errors.push(`Missing lazy route module: ${rel}`);
}

// 2. Verify all Supabase Edge Functions have index.ts with Deno.serve + OPTIONS handling
const fnRoot = path.join(ROOT, 'supabase/functions');
for (const entry of fs.readdirSync(fnRoot, { withFileTypes: true })) {
  if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
  const indexFile = path.join(fnRoot, entry.name, 'index.ts');
  if (!fs.existsSync(indexFile)) {
    errors.push(`Edge Function ${entry.name} is missing index.ts`);
    continue;
  }
  const fnSource = fs.readFileSync(indexFile, 'utf8');
  if (!/Deno\.serve\s*\(/.test(fnSource)) {
    errors.push(`Edge Function ${entry.name} does not call Deno.serve(...)`);
  }
  if (!/OPTIONS/.test(fnSource)) {
    errors.push(`Edge Function ${entry.name} does not handle OPTIONS CORS preflight`);
  }
}

// 3. Verify dist/ build output and 500 kB JS chunk budget
const distIndex = path.join(ROOT, 'dist/index.html');
const assetsDir = path.join(ROOT, 'dist/assets');
if (!fs.existsSync(distIndex) || !fs.existsSync(assetsDir)) {
  errors.push('Missing dist/index.html or dist/assets (run npm run build first)');
} else {
  const jsFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
  if (!jsFiles.length) errors.push('No JS chunks found in dist/assets');
  for (const file of jsFiles) {
    const sizeKb = fs.statSync(path.join(assetsDir, file)).size / 1024;
    if (sizeKb > 500) {
      errors.push(`JS chunk ${file} exceeds 500 kB budget (${sizeKb.toFixed(1)} kB)`);
    }
  }
}

if (errors.length) {
  console.error('Smoke check failed:\n' + errors.map((e) => ` - ${e}`).join('\n'));
  process.exit(1);
}

console.log(`Smoke check passed: ${lazyImports.length} lazy routes, all Edge Functions, and all dist JS chunks <= 500 kB.`);
