import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { ensureStandaloneReady } from './prepare-standalone.mjs';

const rootDir = process.cwd();
const standaloneServerPath = path.join(rootDir, '.next', 'standalone', 'server.js');

process.env.NODE_ENV = 'production';
process.env.HOSTNAME = '0.0.0.0';
if (!process.env.PORT) {
  process.env.PORT = '3000';
}

if (fs.existsSync(standaloneServerPath)) {
  try {
    ensureStandaloneReady();
  } catch {
    // Ignore if running on a read-only filesystem where build-time prep already ran.
  }
  const require = createRequire(import.meta.url);
  require(standaloneServerPath);
} else {
  const nextBin = path.join(rootDir, 'node_modules', '.bin', 'next');
  const child = spawn(nextBin, ['start', '-H', '0.0.0.0', '-p', process.env.PORT], {
    stdio: 'inherit',
    env: process.env,
  });
  child.on('exit', (code) => {
    process.exit(code ?? 0);
  });
}
