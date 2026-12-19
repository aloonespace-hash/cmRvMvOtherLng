import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Compass,
  FileCode2,
  FolderKanban,
  Layers,
  Link2,
  PanelRightOpen,
  Plus,
  Sparkles,
  Workflow,
  X,
} from 'lucide-react';
import {
  HIGHLIGHT_COLORS,
  type ArchitectureMapping,
  type FileTreeNode,
  type GitRepoSummary,
  type ProjectWorkspaceData,
  type Side,
} from '@cross-lang-review/shared';
import { FileTreePanel } from './FileTreePanel.js';

interface ArchitectureOverviewProps {
  workspace: ProjectWorkspaceData;
  treeA: FileTreeNode[];
  treeB: FileTreeNode[];
  gitA: GitRepoSummary | null;
  gitB: GitRepoSummary | null;
  selectedPathA: string | null;
  selectedPathB: string | null;
  activeMapping: ArchitectureMapping | null;
  linkedPathsA: Set<string>;
  linkedPathsB: Set<string>;
  pulseKey: number;
  switchingBranchSide: Side | null;
  comparisonDescription: string;
  runningAgent: boolean;
  onComparisonDescriptionChange: (value: string) => void;
  onSelectNode: (side: Side, node: FileTreeNode) => void;
  onSwitchBranch: (side: Side, branch: string) => void;
  onSelectMappingCard: (mapping: ArchitectureMapping) => void;
  onOpenMappingFiles: (mapping: ArchitectureMapping) => void;
  onSendMappingToAgent: (mapping: ArchitectureMapping) => void;
  onRunComparisonWithDescription: () => void;
  onOpenCreateMapping: () => void;
  onOpenFlowView: () => void;
}

function countStats(nodes: FileTreeNode[]): { folders: number; files: number } {
  let folders = 0;
  let files = 0;
  const walk = (list: FileTreeNode[]) => {
    for (const n of list) {
      if (n.kind === 'folder') {
        folders += 1;
        if (n.children) walk(n.children);
      } else {
        files += 1;
      }
    }
  };
  walk(nodes);
  return { folders, files };
}

export function ArchitectureOverview({
  workspace,
  treeA,
  treeB,
  gitA,
  gitB,
  selectedPathA,
  selectedPathB,
  activeMapping,
  linkedPathsA,
  linkedPathsB,
  pulseKey,
  switchingBranchSide,
  comparisonDescription,
  runningAgent,
  onComparisonDescriptionChange,
  onSelectNode,
  onSwitchBranch,
  onSelectMappingCard,
  onOpenMappingFiles,
  onSendMappingToAgent,
  onRunComparisonWithDescription,
  onOpenCreateMapping,
  onOpenFlowView,
}: ArchitectureOverviewProps) {
  const statsA = useMemo(() => countStats(treeA), [treeA]);
  const statsB = useMemo(() => countStats(treeB), [treeB]);
  const [showMappingsPanel, setShowMappingsPanel] = useState(true);

  return (
    <div className="surface-app animate-view-enter flex h-full min-h-0 flex-col">
      {/* Compact Monochrome Architecture Top Bar */}
      <div className="surface-panel flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="surface-elevated flex h-7 w-7 items-center justify-center rounded-md border border-hairline text-secondary">
            <FolderKanban className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-xs font-semibold tracking-tight text-primary">
              Folder Architecture A ↔ B
            </h1>
            <p className="text-xs text-secondary">
              Select folders & branches to inspect architectural mapping · Click any{' '}
              <span className="font-medium text-primary">file</span> to open side-by-side code comparison.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!showMappingsPanel && (
            <button
              type="button"
              onClick={() => setShowMappingsPanel(true)}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium"
            >
              <PanelRightOpen className="h-3.5 w-3.5" />
              Architecture Mappings
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCreateMapping}
            className="btn-secondary group inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5 transition-transform duration-150 group-hover:rotate-90" />
            Link & Send to Agent
          </button>
          <button
            type="button"
            onClick={onOpenFlowView}
            className="btn-primary group inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium"
          >
            <Workflow className="h-3.5 w-3.5" />
            Flow Diagram
            <ArrowRight className="h-3 w-3 transition-transform duration-150 group-hover:translate-x-0.5" />
          </button>
        </div>
      </div>

      {/* Main Layout: Tree A (Left) | Tree B (Center) | Optional Architecture Mappings (Right) */}
      <div
        className={`grid min-h-0 flex-1 grid-cols-1 divide-y divide-[var(--border-hairline)] lg:divide-x lg:divide-y-0 ${
          showMappingsPanel ? 'lg:grid-cols-[1fr_1fr_368px]' : 'lg:grid-cols-2'
        }`}
      >
        {/* Column 1: Architecture A Tree */}
        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="surface-elevated flex items-center justify-between gap-2 border-b border-hairline px-3.5 py-1.5 text-[11px] text-muted">
            <span className="truncate font-mono" title={workspace.project.sideAPath}>
              {workspace.project.sideAPath}
            </span>
            <span className="shrink-0 font-mono tabular-nums">
              {statsA.folders} folders · {statsA.files} files
            </span>
          </div>
          <div className="min-h-0 flex-1">
            <FileTreePanel
              side="A"
              label={workspace.project.sideALabel}
              language={workspace.project.sideALanguage}
              tree={treeA}
              selectedPath={selectedPathA}
              activeMapping={activeMapping}
              linkedPaths={linkedPathsA}
              mappings={workspace.mappings}
              comments={workspace.comments}
              gitModified={gitA?.modifiedFiles ?? []}
              gitBranch={gitA?.currentBranch}
              gitBranches={gitA?.branches}
              switchingBranch={switchingBranchSide === 'A'}
              pulseKey={pulseKey}
              onSelectNode={onSelectNode}
              onSwitchBranch={onSwitchBranch}
            />
          </div>
        </div>

        {/* Column 2: Architecture B Tree */}
        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="surface-elevated flex items-center justify-between gap-2 border-b border-hairline px-3.5 py-1.5 text-[11px] text-muted">
            <span className="truncate font-mono" title={workspace.project.sideBPath}>
              {workspace.project.sideBPath}
            </span>
            <span className="shrink-0 font-mono tabular-nums">
              {statsB.folders} folders · {statsB.files} files
            </span>
          </div>
          <div className="min-h-0 flex-1">
            <FileTreePanel
              side="B"
              label={workspace.project.sideBLabel}
              language={workspace.project.sideBLanguage}
              tree={treeB}
              selectedPath={selectedPathB}
              activeMapping={activeMapping}
              linkedPaths={linkedPathsB}
              mappings={workspace.mappings}
              comments={workspace.comments}
              gitModified={gitB?.modifiedFiles ?? []}
              gitBranch={gitB?.currentBranch}
              gitBranches={gitB?.branches}
              switchingBranch={switchingBranchSide === 'B'}
              pulseKey={pulseKey}
              onSelectNode={onSelectNode}
              onSwitchBranch={onSwitchBranch}
            />
          </div>
        </div>

        {/* Column 3 (Right): Calm Monochrome Dense-Row Architecture Mappings */}
        {showMappingsPanel && (
          <aside className="surface-editor flex min-h-0 min-w-0 flex-col">
            <div className="surface-panel flex items-center justify-between border-b border-hairline px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                <Layers className="h-3.5 w-3.5 text-secondary" />
                Architecture Mappings
                <span className="surface-subtle rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-secondary">
                  {workspace.mappings.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowMappingsPanel(false)}
                aria-label="Close Architecture Mappings panel"
                title="Close Architecture Mappings panel"
                className="btn-ghost rounded p-1"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Custom Comparison Description Box */}
            <div className="surface-panel relative overflow-hidden border-b border-hairline p-3 text-xs">
              {runningAgent && (
                <div className="shimmer-bar pointer-events-none absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-[var(--border-strong)]" />
              )}
              <label
                htmlFor="overview-compare-desc"
                className="mb-1.5 flex items-center gap-1.5 font-medium text-primary"
              >
                <Compass className="h-3.5 w-3.5 text-secondary" />
                <span>Comparison Criteria</span>
              </label>
              <textarea
                id="overview-compare-desc"
                rows={2}
                value={comparisonDescription}
                onChange={(e) => onComparisonDescriptionChange(e.target.value)}
                placeholder="e.g. Verify FLASH50 discount rule, 10% VAT formula, and HTTP status codes match between A and B..."
                className="field-input w-full resize-none p-2 text-xs leading-relaxed"
              />
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-[11px] text-muted">
                  Sent as evaluation criteria to AI Agent
                </span>
                <button
                  type="button"
                  disabled={runningAgent || !activeMapping}
                  onClick={onRunComparisonWithDescription}
                  className="btn-primary inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium"
                >
                  <Bot className="h-3.5 w-3.5" />
                  {runningAgent ? 'Evaluating...' : 'Compare Content'}
                </button>
              </div>
            </div>

            {/* Active Link Summary Strip */}
            {activeMapping && (
              <div className="surface-elevated border-b border-hairline px-3.5 py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                    <Link2 className="h-3.5 w-3.5 text-secondary" />
                    Selected Link
                  </span>
                  <span className="surface-subtle rounded px-1.5 py-0.5 font-mono text-[10px] uppercase text-secondary">
                    {activeMapping.level}
                  </span>
                </div>
                <p className="mt-1 leading-relaxed text-secondary">
                  {activeMapping.notificationMessage}
                </p>
              </div>
            )}

            {/* Dense-Row List of Architecture Mappings */}
            <div className="custom-scroll flex-1 divide-y divide-[var(--border-hairline)] overflow-y-auto">
              {workspace.mappings.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted">
                  No mappings yet. Click{' '}
                  <strong className="text-primary">Link & Send to Agent</strong> to create one.
                </div>
              ) : (
                workspace.mappings.map((m, idx) => {
                  const color = HIGHLIGHT_COLORS[m.color];
                  const isActive = activeMapping?.id === m.id;
                  const hasWarning =
                    m.status === 'partial' || m.status === 'review_needed';
                  const hasFiles =
                    m.sourcesA.some((s) => s.kind === 'file') ||
                    m.targetsB.some((t) => t.kind === 'file');

                  return (
                    <div
                      key={m.id}
                      onClick={() => onSelectMappingCard(m)}
                      style={{
                        animationDelay: `${Math.min(idx * 35, 220)}ms`,
                        borderLeft: isActive
                          ? `2px solid ${color.hex}`
                          : '2px solid transparent',
                        backgroundColor: isActive ? 'var(--bg-subtle)' : undefined,
                      }}
                      className="row-interactive animate-row-in group cursor-pointer px-3.5 py-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase text-muted">
                          <span
                            className="swatch-preserve h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: color.hex }}
                          />
                          {m.level}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-secondary">
                          {hasWarning ? (
                            <>
                              <AlertCircle className="h-3 w-3" style={{ color: 'var(--side-a)' }} />
                              Needs Review
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3 w-3" style={{ color: 'var(--side-b)' }} />
                              Mapped
                            </>
                          )}
                        </span>
                      </div>

                      <div className="mt-1 font-medium text-primary">{m.title}</div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-1 font-mono text-[11px] text-muted">
                        <span className="truncate max-w-[140px]">
                          {m.sourcesA[0]?.path}
                        </span>
                        <ArrowRight className="h-3 w-3 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
                        <span className="truncate text-secondary">
                          {m.targetsB.length > 1
                            ? `${m.targetsB[0]?.path} (+${m.targetsB.length - 1})`
                            : m.targetsB[0]?.path}
                        </span>
                      </div>

                      <div className="mt-2.5 flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={runningAgent}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSendMappingToAgent(m);
                          }}
                          className="btn-ghost inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium"
                          title="Send this mapping to AI Agent for review"
                        >
                          <Sparkles className="h-3 w-3" />
                          Send to Agent
                        </button>
                        {hasFiles && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenMappingFiles(m);
                            }}
                            className="btn-secondary inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium"
                          >
                            <FileCode2 className="h-3 w-3" />
                            Open Code
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
