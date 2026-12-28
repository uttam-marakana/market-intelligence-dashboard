import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const FORBIDDEN_PATTERNS = [
  { label: 'UPSTOX_CLIENT_SECRET', regex: /UPSTOX_CLIENT_SECRET/ },
  { label: 'UPSTOX_TOKEN_ENCRYPTION_KEY', regex: /UPSTOX_TOKEN_ENCRYPTION_KEY/ },
  { label: 'SUPABASE_SERVICE_ROLE_KEY', regex: /SUPABASE_SERVICE_ROLE_KEY/ },
  { label: 'GEMINI_API_KEY', regex: /GEMINI_API_KEY/ },
  { label: 'OPENAI_API_KEY', regex: /OPENAI_API_KEY/ },
  { label: 'Google API key literal', regex: /AIzaSy[0-9A-Za-z_-]{20,}/ },
  { label: 'OpenAI key literal', regex: /sk-(?:proj-)?[0-9A-Za-z]{20,}/ },
];

function walk(dir) {
  const files = [];
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (/\.(js|jsx|ts|tsx|mjs|html)$/.test(entry.name)) files.push(full);
  }
  return files;
}

const findings = [];
for (const targetDir of ['src', 'dist']) {
  for (const file of walk(path.join(ROOT, targetDir))) {
    const content = fs.readFileSync(file, 'utf8');
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.regex.test(content)) {
        findings.push(`${path.relative(ROOT, file)}: matched ${rule.label}`);
      }
    }
  }
}

for (const envFile of ['.env.example', '.env.production.example']) {
  const full = path.join(ROOT, envFile);
  if (fs.existsSync(full)) {
    const content = fs.readFileSync(full, 'utf8');
    if (/VITE_ENABLE_LIVE_EXECUTION\s*=\s*true/i.test(content)) {
      findings.push(`${envFile}: VITE_ENABLE_LIVE_EXECUTION must not default to true`);
    }
  }
}

if (findings.length) {
  console.error('Security audit failed:\n' + findings.map((f) => ` - ${f}`).join('\n'));
  process.exit(1);
}

console.log('Security audit passed: no server secrets in client/dist and live execution remains disabled.');
