import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const standaloneDir = path.join(rootDir, '.next', 'standalone');
const standaloneServerPath = path.join(standaloneDir, 'server.js');

export function ensureStandaloneReady() {
  if (!fs.existsSync(standaloneServerPath)) {
    return false;
  }

  // Cloud Run / Docker runtimes often inject HOSTNAME (e.g. container ID or localhost).
  // Next.js standalone server.js binds to process.env.HOSTNAME if present, which causes
  // ENOTFOUND crashes or loopback-only binding that fails Cloud Run TCP health checks on PORT.
  const serverSource = fs.readFileSync(standaloneServerPath, 'utf8');
  const patchedSource = serverSource.replace(
    /const hostname = process\.env\.HOSTNAME \|\| ['"]0\.0\.0\.0['"]/g,
    "const hostname = '0.0.0.0'"
  );
  if (patchedSource !== serverSource) {
    fs.writeFileSync(standaloneServerPath, patchedSource, 'utf8');
  }

  const publicSrc = path.join(rootDir, 'public');
  const publicDest = path.join(standaloneDir, 'public');
  if (fs.existsSync(publicSrc)) {
    fs.cpSync(publicSrc, publicDest, { recursive: true, force: true });
  }

  const staticSrc = path.join(rootDir, '.next', 'static');
  const staticDest = path.join(standaloneDir, '.next', 'static');
  if (fs.existsSync(staticSrc)) {
    fs.cpSync(staticSrc, staticDest, { recursive: true, force: true });
  }

  const standalonePkgPath = path.join(standaloneDir, 'package.json');
  if (fs.existsSync(standalonePkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(standalonePkgPath, 'utf8'));
      if (pkg.scripts && pkg.scripts.start !== 'node server.js') {
        pkg.scripts.start = 'node server.js';
        fs.writeFileSync(standalonePkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
      }
    } catch {
      // ignore if package.json is unreadable
    }
  }

  return true;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  ensureStandaloneReady();
}
