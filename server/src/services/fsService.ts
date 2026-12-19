import { execFile } from 'node:child_process';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type {
  DirectoryBrowseResult,
  DirectoryEntryInfo,
  FileTreeNode,
} from '@cross-lang-review/shared';

const execFileAsync = promisify(execFile);

const IGNORED_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  '.next',
  'vendor',
  'target',
  '__pycache__',
  '.venv',
  '.idea',
  '.vscode',
]);

const EXT_TO_LANG: Record<string, string> = {
  '.ts': 'typescript',
  '.tsx': 'typescript',
  '.js': 'javascript',
  '.jsx': 'javascript',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
  '.php': 'php',
  '.go': 'go',
  '.py': 'python',
  '.java': 'java',
  '.kt': 'kotlin',
  '.rs': 'rust',
  '.cs': 'csharp',
  '.cpp': 'cpp',
  '.c': 'c',
  '.h': 'cpp',
  '.rb': 'ruby',
  '.swift': 'swift',
  '.sql': 'sql',
  '.json': 'json',
  '.yaml': 'yaml',
  '.yml': 'yaml',
  '.xml': 'xml',
  '.html': 'html',
  '.css': 'css',
  '.scss': 'scss',
  '.md': 'markdown',
  '.sh': 'shell',
  '.dockerfile': 'dockerfile',
};

export function detectLanguage(filePath: string): string {
  const base = path.basename(filePath).toLowerCase();
  if (base === 'dockerfile') return 'dockerfile';
  const ext = path.extname(base).toLowerCase();
  return EXT_TO_LANG[ext] ?? 'plaintext';
}

export function resolveSafePath(rootDir: string, relativePath: string): string {
  const normalizedRoot = path.resolve(rootDir);
  const cleaned = relativePath.replace(/^[/\\]+/, '');
  const resolved = path.resolve(normalizedRoot, cleaned);
  if (
    resolved !== normalizedRoot &&
    !resolved.startsWith(normalizedRoot + path.sep)
  ) {
    throw new Error('Access denied: path escapes project root');
  }
  return resolved;
}

export async function buildFileTree(
  rootDir: string,
  relDir = '',
  depth = 0
): Promise<FileTreeNode[]> {
  if (depth > 8) return [];
  const absDir = relDir ? resolveSafePath(rootDir, relDir) : path.resolve(rootDir);

  let entries;
  try {
    entries = await fs.readdir(absDir, { withFileTypes: true });
  } catch {
    return [];
  }

  const folders: FileTreeNode[] = [];
  const files: FileTreeNode[] = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      const relPath = relDir ? `${relDir}/${entry.name}` : entry.name;
      const children = await buildFileTree(rootDir, relPath, depth + 1);
      folders.push({
        name: entry.name,
        path: relPath,
        kind: 'folder',
        children,
      });
    } else if (entry.isFile()) {
      const relPath = relDir ? `${relDir}/${entry.name}` : entry.name;
      const ext = path.extname(entry.name).toLowerCase();
      files.push({
        name: entry.name,
        path: relPath,
        kind: 'file',
        extension: ext,
        language: detectLanguage(entry.name),
      });
    }
  }

  folders.sort((a, b) => a.name.localeCompare(b.name));
  files.sort((a, b) => a.name.localeCompare(b.name));
  return [...folders, ...files];
}

export async function readProjectFile(
  rootDir: string,
  relativePath: string
): Promise<{ path: string; content: string; language: string; lineCount: number }> {
  const absPath = resolveSafePath(rootDir, relativePath);
  const stat = await fs.stat(absPath);
  if (!stat.isFile()) {
    throw new Error('Requested path is not a file');
  }
  if (stat.size > 2 * 1024 * 1024) {
    throw new Error('File exceeds 2MB preview limit');
  }
  const content = await fs.readFile(absPath, 'utf8');
  return {
    path: relativePath.replace(/\\/g, '/'),
    content,
    language: detectLanguage(relativePath),
    lineCount: content.split(/\r?\n/).length,
  };
}

export async function browseLocalDirectories(
  targetPath?: string
): Promise<DirectoryBrowseResult> {
  const quickPaths: Array<{ label: string; path: string }> = [
    { label: 'Current Workspace', path: process.cwd() },
    { label: 'Home Directory', path: os.homedir() },
  ];

  // List available drives on Windows as quick shortcuts
  if (process.platform === 'win32') {
    for (const letter of ['C', 'D', 'E', 'F', 'G']) {
      const driveRoot = `${letter}:\\`;
      if (fsSync.existsSync(driveRoot)) {
        quickPaths.push({ label: `Drive ${letter}:`, path: driveRoot });
      }
    }
  } else {
    quickPaths.push({ label: 'Root /', path: '/' });
  }

  const resolvedCurrent = targetPath?.trim()
    ? path.resolve(targetPath.trim())
    : process.cwd();

  const parsed = path.parse(resolvedCurrent);
  const parentPath =
    resolvedCurrent === parsed.root ? null : path.dirname(resolvedCurrent);

  let entries: DirectoryEntryInfo[] = [];
  try {
    const dirents = await fs.readdir(resolvedCurrent, { withFileTypes: true });
    const dirs = dirents
      .filter((d) => d.isDirectory() && !d.name.startsWith('$'))
      .sort((a, b) => a.name.localeCompare(b.name));

    entries = dirs.slice(0, 200).map((d) => {
      const fullPath = path.join(resolvedCurrent, d.name);
      const hasGit = fsSync.existsSync(path.join(fullPath, '.git'));
      return { name: d.name, path: fullPath, hasGit };
    });
  } catch {
    entries = [];
  }

  return {
    currentPath: resolvedCurrent,
    parentPath,
    quickPaths,
    entries,
  };
}

export async function pickNativeFolderDialog(
  title = 'Select Source Directory'
): Promise<{ path: string | null; cancelled: boolean }> {
  if (process.platform !== 'win32') {
    return { path: null, cancelled: true };
  }

  const safeTitle = title.replace(/'/g, "''");
  const psScript = `
Add-Type -AssemblyName System.Windows.Forms
$dialog = New-Object System.Windows.Forms.FolderBrowserDialog
$dialog.Description = '${safeTitle}'
$dialog.ShowNewFolderButton = $false
$owner = New-Object System.Windows.Forms.Form
$owner.TopMost = $true
$result = $dialog.ShowDialog($owner)
$owner.Dispose()
if ($result -eq [System.Windows.Forms.DialogResult]::OK) {
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  Write-Output $dialog.SelectedPath
}
`;

  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-STA', '-Command', psScript],
    { timeout: 120000 }
  );
  const picked = stdout.trim();
  return picked
    ? { path: picked, cancelled: false }
    : { path: null, cancelled: true };
}
