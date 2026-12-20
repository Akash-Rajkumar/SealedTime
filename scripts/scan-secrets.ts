import { execSync } from 'node:child_process';
import fs from 'node:fs';

const SECRET_PATTERNS: { name: string; regex: RegExp }[] = [
  { name: 'Private Key Header', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'Supabase JWT / Service Key', regex: /eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{20,}/ },
  { name: 'Telegram Bot Token', regex: /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/ },
];

function main() {
  const tracked = execSync('git ls-files', { encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean);

  let findings = 0;

  for (const file of tracked) {
    if (file === '.env' || (file.startsWith('.env.') && file !== '.env.example')) {
      console.error(`FAIL: Tracked env file: ${file}`);
      findings++;
      continue;
    }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) continue;
    const content = fs.readFileSync(file, 'utf8');
    for (const { name, regex } of SECRET_PATTERNS) {
      if (regex.test(content)) {
        console.error(`FAIL: Potential ${name} in ${file}`);
        findings++;
      }
    }
  }

  if (findings > 0) {
    process.exit(1);
  }
  console.log(`scan-secrets: OK (${tracked.length} tracked files scanned, 0 findings)`);
}

main();
