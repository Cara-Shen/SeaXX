import { createHash } from 'node:crypto';
import { lstat, readdir, readFile, writeFile, mkdtemp, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const output = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(output, '../..');
const archive = path.join(output, 'project-records.tar.gz');
const manifestPath = path.join(output, 'file-manifest.json');
const receiptPath = path.join(output, 'receipt.json');
for (const target of [archive, manifestPath, receiptPath]) {
  let exists = false;
  try { await access(target); exists = true; } catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (exists) throw new Error(`Refusing to overwrite archive output: ${path.basename(target)}`);
}

const roots = [
  'AGENTS.md', 'README.md', 'docs',
  'mobile/AGENTS.md', 'mobile/README.md', 'mobile/LICENSE', 'mobile/.gitignore', 'mobile/.nvmrc',
  'mobile/package.json', 'mobile/package-lock.json', 'mobile/app.json',
  'mobile/tsconfig.json', 'mobile/eslint.config.js', 'mobile/ios/Podfile.lock',
  'mobile/src', 'mobile/assets', 'mobile/content', 'mobile/scripts', 'mobile/tests', 'mobile/supabase',
  'deliverables/mvp-v1-20261015/README.md', 'deliverables/mvp-v1-20261015/create-archive.mjs',
];
const files = [];
async function walk(relative) {
  if (relative.split('/').some(part => part === '.DS_Store' || part.startsWith('.env') || ['node_modules', 'build', 'Pods', '.expo', '.git'].includes(part))) return;
  const full = path.join(root, relative);
  const stat = await lstat(full);
  if (stat.isSymbolicLink()) throw new Error(`Symlink not allowed in snapshot: ${relative}`);
  if (stat.isDirectory()) {
    for (const name of (await readdir(full)).sort()) await walk(`${relative}/${name}`);
  } else if (stat.isFile()) files.push(relative);
  else throw new Error(`Unsupported archive entry: ${relative}`);
}
for (const entry of roots) await walk(entry);
files.sort();
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const entries = await Promise.all(files.map(async file => {
  const bytes = await readFile(path.join(root, file));
  return { path: file, bytes: bytes.length, sha256: digest(bytes) };
}));
function tar(args, input) {
  const result = spawnSync('/usr/bin/tar', args, { cwd: root, env: { ...process.env, COPYFILE_DISABLE: '1' }, input, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr || 'tar failed');
  return result.stdout;
}
tar(['-czf', archive, '--null', '-T', '-'], `${files.join('\0')}\0`);
const actual = tar(['-tzf', archive]).trimEnd().split('\n').sort();
if (JSON.stringify(actual) !== JSON.stringify(files)) throw new Error('Unexpected archive file list');
const extracted = await mkdtemp(path.join(tmpdir(), 'seaxx-mvp-v1-verify-'));
tar(['-xzf', archive, '-C', extracted]);
for (const entry of entries) {
  const bytes = await readFile(path.join(extracted, entry.path));
  if (bytes.length !== entry.bytes || digest(bytes) !== entry.sha256) throw new Error(`Archive hash mismatch: ${entry.path}`);
  if (digest(await readFile(path.join(root, entry.path))) !== entry.sha256) throw new Error(`Source changed during snapshot: ${entry.path}`);
}
const generatedAt = new Date().toISOString();
await writeFile(manifestPath, `${JSON.stringify({ baseline: 'MVP v1', baseline_date: '2026-10-15', timezone: 'America/Los_Angeles', generated_at: generatedAt, files: entries }, null, 2)}\n`, { flag: 'wx' });
const archiveBytes = await readFile(archive);
const receipt = {
  baseline: 'MVP v1', baseline_date: '2026-10-15', timezone: 'America/Los_Angeles', generated_at: generatedAt,
  archive: path.basename(archive), archive_bytes: archiveBytes.length, archive_sha256: digest(archiveBytes),
  manifest: path.basename(manifestPath), manifest_sha256: digest(await readFile(manifestPath)),
  file_count: files.length, verification: 'Archive entry list and all extracted file sizes/SHA-256 match unchanged source files',
  cloud_operations: false, database_or_storage_backup: false, installable_app: false, git_release: false,
};
await writeFile(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, { flag: 'wx' });
console.log(JSON.stringify({ ...receipt, verification_directory: extracted }, null, 2));
