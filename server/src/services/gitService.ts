import fs from 'node:fs';
import path from 'node:path';
import { simpleGit } from 'simple-git';
import type { GitCommitInfo, GitRepoSummary } from '@cross-lang-review/shared';
import { resolveSafePath } from './fsService.js';

export async function getGitSummary(repoPath: string): Promise<GitRepoSummary> {
  const absPath = path.resolve(repoPath);
  if (!fs.existsSync(absPath)) {
    return {
      isGitRepo: false,
      currentBranch: '',
      branches: [],
      ahead: 0,
      behind: 0,
      modifiedFiles: [],
      recentCommits: [],
      error: `Directory does not exist: ${absPath}`,
    };
  }

  try {
    const git = simpleGit({ baseDir: absPath });
    const isRepo = await git.checkIsRepo();
    if (!isRepo) {
      return {
        isGitRepo: false,
        currentBranch: '',
        branches: [],
        ahead: 0,
        behind: 0,
        modifiedFiles: [],
        recentCommits: [],
        error: 'Directory is not a Git repository',
      };
    }

    const [status, branchSummary, logResult] = await Promise.all([
      git.status(),
      git.branchLocal(),
      git.log({ maxCount: 25 }).catch(() => ({ all: [] })),
    ]);

    const recentCommits: GitCommitInfo[] = logResult.all.map((c) => ({
      hash: c.hash,
      shortHash: c.hash.slice(0, 7),
      date: c.date,
      message: c.message,
      authorName: c.author_name,
      authorEmail: c.author_email,
    }));

    return {
      isGitRepo: true,
      currentBranch: status.current ?? branchSummary.current ?? 'HEAD',
      branches: branchSummary.all,
      ahead: status.ahead,
      behind: status.behind,
      modifiedFiles: status.files.map((f) => ({
        path: f.path.replace(/\\/g, '/'),
        index: f.index,
        workingDir: f.working_dir,
      })),
      recentCommits,
    };
  } catch (err) {
    return {
      isGitRepo: false,
      currentBranch: '',
      branches: [],
      ahead: 0,
      behind: 0,
      modifiedFiles: [],
      recentCommits: [],
      error: err instanceof Error ? err.message : 'Failed to inspect git repo',
    };
  }
}

export async function getGitDiff(
  repoPath: string,
  options: { filePath?: string; commitHash?: string }
): Promise<{ diff: string; title: string }> {
  const absPath = path.resolve(repoPath);
  const git = simpleGit({ baseDir: absPath });

  if (options.commitHash) {
    const safeHash = options.commitHash.replace(/[^a-fA-F0-9^~.-]/g, '');
    const args = ['show', '--stat', '--patch', safeHash];
    if (options.filePath) {
      resolveSafePath(absPath, options.filePath);
      args.push('--', options.filePath);
    }
    const diff = await git.raw(args);
    return {
      title: `Commit ${safeHash.slice(0, 7)}${options.filePath ? ` — ${options.filePath}` : ''}`,
      diff: diff || '(No diff output)',
    };
  }

  const args = ['diff', 'HEAD'];
  if (options.filePath) {
    resolveSafePath(absPath, options.filePath);
    args.push('--', options.filePath);
  }
  const diff = await git.raw(args);
  return {
    title: options.filePath
      ? `Working Tree Diff — ${options.filePath}`
      : 'Working Tree Diff (HEAD)',
    diff: diff || '(Working tree clean — no uncommitted changes)',
  };
}

export async function getGitFileLog(
  repoPath: string,
  filePath: string
): Promise<GitCommitInfo[]> {
  const absPath = path.resolve(repoPath);
  resolveSafePath(absPath, filePath);
  const git = simpleGit({ baseDir: absPath });
  const logResult = await git.log({ file: filePath, maxCount: 15 });
  return logResult.all.map((c) => ({
    hash: c.hash,
    shortHash: c.hash.slice(0, 7),
    date: c.date,
    message: c.message,
    authorName: c.author_name,
    authorEmail: c.author_email,
  }));
}

export async function checkoutGitBranch(
  repoPath: string,
  branch: string
): Promise<{ currentBranch: string }> {
  const absPath = path.resolve(repoPath);
  const git = simpleGit({ baseDir: absPath });
  const safeBranch = branch.trim();
  if (!safeBranch || safeBranch.startsWith('-')) {
    throw new Error('Invalid branch name');
  }
  await git.checkout(safeBranch);
  const status = await git.status();
  return { currentBranch: status.current ?? safeBranch };
}
