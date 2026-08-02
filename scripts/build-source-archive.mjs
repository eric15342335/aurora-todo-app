import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { zipSync } from 'fflate';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const archiveName = 'aurora-todo-source.zip';
const archivePath = path.join(projectRoot, 'public', archiveName);
const archiveRoot = 'aurora-todo';
const fixedTimestamp = new Date('2000-01-01T00:00:00.000Z');

const excludedDirectories = new Set([
  '.git',
  'coverage',
  'dist',
  'lighthouse-reports',
  'node_modules',
  'playwright-report',
  'test-results',
]);

function isExcludedFile(relativePath) {
  const normalized = relativePath.replaceAll(path.sep, '/');
  const basename = path.posix.basename(normalized);

  return (
    normalized === `public/${archiveName}` ||
    basename === '.DS_Store' ||
    basename.startsWith('.npmrc') ||
    basename.startsWith('.yarnrc') ||
    basename.endsWith('.local') ||
    basename.endsWith('.zip') ||
    basename === '.env' ||
    basename.startsWith('.env.') ||
    basename.endsWith('.pem') ||
    basename.endsWith('.key')
  );
}

async function collectSourceFiles(directory, relativeDirectory = '') {
  const files = [];
  const entries = await readdir(directory, { withFileTypes: true });

  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    const relativePath = path.join(relativeDirectory, entry.name);

    if (entry.isDirectory()) {
      if (!excludedDirectories.has(entry.name)) {
        files.push(...(await collectSourceFiles(path.join(directory, entry.name), relativePath)));
      }
      continue;
    }

    if (entry.isFile() && !isExcludedFile(relativePath)) {
      files.push(relativePath);
    }
  }

  return files;
}

const sourceFiles = await collectSourceFiles(projectRoot);
const archiveEntries = {};

for (const relativePath of sourceFiles) {
  const archiveEntry = `${archiveRoot}/${relativePath.replaceAll(path.sep, '/')}`;
  archiveEntries[archiveEntry] = [
    new Uint8Array(await readFile(path.join(projectRoot, relativePath))),
    { attrs: 0o100644 << 16, mtime: fixedTimestamp, os: 3 },
  ];
}

const archive = zipSync(archiveEntries, { level: 9, mtime: fixedTimestamp, os: 3 });
await mkdir(path.dirname(archivePath), { recursive: true });
await writeFile(archivePath, archive);

console.log(`Prepared ${archiveName} with ${sourceFiles.length} source files (${archive.byteLength} bytes).`);
