import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  FileDiff,
  GitBranch,
  GitCommit,
  RefreshCw,
} from 'lucide-react';
import type {
  ArchitectureMapping,
  GitRepoSummary,
  Side,
} from '@cross-lang-review/shared';
import { api } from '../api.js';

interface GitToolsPanelProps {
  projectId: string;
  sideALabel: string;
  sideBLabel: string;
  gitA: GitRepoSummary | null;
  gitB: GitRepoSummary | null;
  mappings: ArchitectureMapping[];
  onRefreshGit: () => void;
}

export function GitToolsPanel({
  projectId,
  sideALabel,
  sideBLabel,
  gitA,
  gitB,
  mappings,
  onRefreshGit,
}: GitToolsPanelProps) {
  const [selectedSide, setSelectedSide] = useState<Side>('B');
  const [diffTitle, setDiffTitle] = useState<string>(
    'Select a modified file or commit to inspect the patch diff'
  );
  const [diffText, setDiffText] = useState<string>('');
  const [loadingDiff, setLoadingDiff] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const loadDiff = async (
    side: Side,
    opts?: { path?: string; commit?: string }
  ) => {
    setSelectedSide(side);
    setLoadingDiff(true);
    try {
      const res = await api.getGitDiff(projectId, side, opts);
      setDiffTitle(`Repo ${side} · ${res.title}`);
      setDiffText(res.diff);
    } catch (err) {
      setDiffTitle(`Repo ${side} · Failed to load Git diff`);
      setDiffText(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoadingDiff(false);
    }
  };

  useEffect(() => {
    if (gitB?.isGitRepo && gitB.modifiedFiles.length > 0) {
      void loadDiff('B', { path: gitB.modifiedFiles[0].path });
    } else if (gitA?.isGitRepo && gitA.recentCommits.length > 0) {
      void loadDiff('A', { commit: gitA.recentCommits[0].hash });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const handleCheckout = async (side: Side, branch: string) => {
    setCheckoutError(null);
    try {
      await api.checkoutGitBranch(projectId, side, branch);
      onRefreshGit();
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Branch checkout failed');
    }
  };

  const isMappedFile = (side: Side, filePath: string) =>
    mappings.some((m) =>
      (side === 'A' ? m.sourcesA : m.targetsB).some((r) => r.path === filePath)
    );

  const renderRepoColumn = (
    side: Side,
    label: string,
    summary: GitRepoSummary | null
  ) => (
    <div className="surface-panel flex flex-col rounded-lg border border-hairline">
      <div className="flex items-center justify-between border-b border-hairline px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{
              backgroundColor: side === 'A' ? 'var(--side-a)' : 'var(--side-b)',
            }}
          />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Repo {side}
          </span>
          <span className="truncate text-xs font-medium text-primary">{label}</span>
        </div>

        {summary?.isGitRepo && (
          <div className="flex items-center gap-1.5">
            <GitBranch className="h-3.5 w-3.5 text-muted" />
            <select
              value={summary.currentBranch}
              onChange={(e) => void handleCheckout(side, e.target.value)}
              className="field-input px-2 py-0.5 font-mono text-xs"
              aria-label={`Select branch for Repo ${side}`}
            >
              {summary.branches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {!summary || !summary.isGitRepo ? (
        <div className="p-4 text-xs text-muted">
          {summary?.error ?? 'Directory is not a Git repository.'}
        </div>
      ) : (
        <div className="space-y-4 p-3.5 text-xs">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-medium text-secondary">
                Uncommitted Changes ({summary.modifiedFiles.length})
              </span>
              <button
                type="button"
                onClick={() => void loadDiff(side)}
                className="text-[11px] font-medium text-primary hover:underline"
              >
                View full diff
              </button>
            </div>
            {summary.modifiedFiles.length === 0 ? (
              <div className="surface-editor rounded-md border border-hairline px-3 py-2 text-[11px] text-muted">
                Working tree clean — no uncommitted edits.
              </div>
            ) : (
              <div className="space-y-1">
                {summary.modifiedFiles.map((f) => {
                  const mapped = isMappedFile(side, f.path);
                  return (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => void loadDiff(side, { path: f.path })}
                      className="surface-editor flex w-full items-center justify-between rounded-md border border-hairline px-2.5 py-1.5 text-left transition hover:border-[var(--border-strong)]"
                    >
                      <span className="flex items-center gap-2 truncate font-mono text-[11px] text-primary">
                        <span
                          className="rounded px-1 font-bold"
                          style={{
                            backgroundColor: 'var(--side-a-soft)',
                            color: 'var(--side-a)',
                          }}
                        >
                          {f.workingDir.trim() || f.index.trim() || 'M'}
                        </span>
                        <span className="truncate">{f.path}</span>
                      </span>
                      {mapped && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-medium text-rose-400">
                          <AlertTriangle className="h-3 w-3" />
                          Review Mapping
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <div className="mb-1.5 font-medium text-secondary">
              Commit History ({summary.recentCommits.length})
            </div>
            <div className="custom-scroll max-h-48 space-y-1 overflow-y-auto pr-1">
              {summary.recentCommits.map((c) => (
                <button
                  key={c.hash}
                  type="button"
                  onClick={() => void loadDiff(side, { commit: c.hash })}
                  className="surface-editor flex w-full items-start justify-between gap-2 rounded-md border border-hairline px-2.5 py-1.5 text-left transition hover:border-[var(--border-strong)]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <GitCommit className="h-3.5 w-3.5 shrink-0 text-muted" />
                      <span className="font-mono text-[11px] text-secondary">
                        {c.shortHash}
                      </span>
                      <span className="truncate font-medium text-primary">
                        {c.message}
                      </span>
                    </div>
                    <div className="mt-0.5 pl-5 text-[10px] text-muted">
                      {c.authorName} · {new Date(c.date).toLocaleString('en-US')}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="surface-app animate-view-enter flex h-full min-h-0 flex-col gap-4 overflow-hidden p-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-primary">
            Dual-Repo Git Workbench (A & B)
          </h2>
          <p className="text-xs text-secondary">
            Manage branches, commit logs, patch diffs, and stale-mapping alerts across both repositories.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefreshGit}
          className="btn-secondary inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {checkoutError && (
        <div className="rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
          {checkoutError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {renderRepoColumn('A', sideALabel, gitA)}
        {renderRepoColumn('B', sideBLabel, gitB)}
      </div>

      <div className="surface-panel flex min-h-0 flex-1 flex-col rounded-lg border border-hairline">
        <div className="flex items-center justify-between border-b border-hairline px-3.5 py-2">
          <div className="flex items-center gap-2 text-xs font-medium text-primary">
            <FileDiff className="h-4 w-4 text-muted" />
            <span>{diffTitle}</span>
            <span className="surface-subtle rounded px-1.5 py-0.5 font-mono text-[10px] text-secondary">
              Side {selectedSide}
            </span>
          </div>
          {loadingDiff && (
            <span className="text-[11px] text-muted">Loading diff...</span>
          )}
        </div>
        <pre className="surface-editor custom-scroll flex-1 overflow-auto p-3 font-mono text-xs leading-relaxed">
          {diffText
            ? diffText.split('\n').map((line, i) => {
                let cls = 'text-secondary';
                if (line.startsWith('+') && !line.startsWith('+++')) {
                  cls = 'bg-emerald-500/12 text-emerald-400';
                } else if (line.startsWith('-') && !line.startsWith('---')) {
                  cls = 'bg-rose-500/12 text-rose-400';
                } else if (line.startsWith('@@')) {
                  cls = 'bg-indigo-500/12 text-indigo-400';
                } else if (line.startsWith('diff --git')) {
                  cls = 'font-semibold text-primary';
                }
                return (
                  <div key={i} className={`px-2 ${cls}`}>
                    {line || ' '}
                  </div>
                );
              })
            : 'Select a commit or modified file above to view its patch diff.'}
        </pre>
      </div>
    </div>
  );
}
