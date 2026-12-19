import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  FolderTree,
  FolderPlus,
  GitBranch,
  History,
  MessageSquare,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Workflow,
  X,
} from 'lucide-react';
import {
  type ArchitectureMapping,
  type FileTreeNode,
  type GitRepoSummary,
  type ProjectConfig,
  type ProjectWorkspaceData,
  type ReviewComment,
  type Side,
  type TargetRef,
} from '@cross-lang-review/shared';
import { api, type AISettingsResponse } from './api.js';
import { FileTreePanel } from './components/FileTreePanel.js';
import { ArchitectureOverview } from './components/ArchitectureOverview.js';
import {
  CodeComparePane,
  type LineSelection,
  type LoadedFile,
} from './components/CodeComparePane.js';
import { MigrationFlowCanvas } from './components/MigrationFlowCanvas.js';
import { GitToolsPanel } from './components/GitToolsPanel.js';
import { TraceHistoryPanel } from './components/TraceHistoryPanel.js';
import { ReviewAgentPanel } from './components/ReviewAgentPanel.js';
import {
  AISettingsModal,
  CreateMappingModal,
  NewProjectModal,
  type CreateMappingAgentOptions,
} from './components/Modals.js';

type ActiveTab = 'compare' | 'flow' | 'trace' | 'git';

export function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [projects, setProjects] = useState<ProjectConfig[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [workspace, setWorkspace] = useState<ProjectWorkspaceData | null>(null);
  const [treeA, setTreeA] = useState<FileTreeNode[]>([]);
  const [treeB, setTreeB] = useState<FileTreeNode[]>([]);
  const [gitA, setGitA] = useState<GitRepoSummary | null>(null);
  const [gitB, setGitB] = useState<GitRepoSummary | null>(null);
  const [aiSettings, setAISettings] = useState<AISettingsResponse | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('compare');
  const [selectedPathA, setSelectedPathA] = useState<string | null>(null);
  const [selectedPathB, setSelectedPathB] = useState<string | null>(null);
  const [fileA, setFileA] = useState<LoadedFile | null>(null);
  const [fileB, setFileB] = useState<LoadedFile | null>(null);
  const [selectionA, setSelectionA] = useState<LineSelection | null>(null);
  const [selectionB, setSelectionB] = useState<LineSelection | null>(null);

  const [activeMapping, setActiveMapping] = useState<ArchitectureMapping | null>(null);
  const [activeTargetB, setActiveTargetB] = useState<TargetRef | null>(null);
  const [pulseKey, setPulseKey] = useState(0);

  const [showTreeA, setShowTreeA] = useState(true);
  const [showTreeB, setShowTreeB] = useState(true);
  const [showReviewDock, setShowReviewDock] = useState(false);
  const [defaultCommentSide, setDefaultCommentSide] = useState<Side>('B');
  const [runningAgent, setRunningAgent] = useState(false);
  const [agentTabSignal, setAgentTabSignal] = useState(0);
  const [switchingBranchSide, setSwitchingBranchSide] = useState<Side | null>(null);
  const [comparisonDescription, setComparisonDescription] = useState('');

  const [showCreateMapping, setShowCreateMapping] = useState(false);
  const [showNewProject, setShowNewProject] = useState(false);
  const [showAISettings, setShowAISettings] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const loadProjectList = useCallback(async () => {
    const list = await api.listProjects();
    setProjects(list);
    if (list.length > 0) {
      setSelectedProjectId((prev) => prev || list[0].id);
    }
  }, []);

  const loadGitSummaries = useCallback(async (projectId: string) => {
    const [gA, gB] = await Promise.all([
      api.getGitSummary(projectId, 'A'),
      api.getGitSummary(projectId, 'B'),
    ]);
    setGitA(gA);
    setGitB(gB);
  }, []);

  const openFile = useCallback(
    async (projectId: string, side: Side, relPath: string) => {
      try {
        const data = await api.getFile(projectId, side, relPath);
        if (side === 'A') {
          setSelectedPathA(relPath);
          setFileA(data);
        } else {
          setSelectedPathB(relPath);
          setFileB(data);
        }
      } catch (err) {
        setGlobalError(err instanceof Error ? err.message : 'Unable to read file');
      }
    },
    []
  );

  const loadProjectData = useCallback(
    async (projectId: string) => {
      setGlobalError(null);
      try {
        const [ws, tA, tB] = await Promise.all([
          api.getWorkspace(projectId),
          api.getTree(projectId, 'A'),
          api.getTree(projectId, 'B'),
        ]);
        setWorkspace(ws);
        setTreeA(tA.tree);
        setTreeB(tB.tree);
        void loadGitSummaries(projectId);

        // Default to Folder Architecture Overview (no code file comparison opened until user clicks a file)
        const firstFolderMap =
          ws.mappings.find((m) => m.level === 'folder') ?? ws.mappings[0] ?? null;
        setActiveMapping(firstFolderMap);
        setActiveTargetB(null);
        setFileA(null);
        setFileB(null);
        setSelectedPathA(null);
        setSelectedPathB(null);
      } catch (err) {
        setGlobalError(err instanceof Error ? err.message : 'Failed to load workspace');
      }
    },
    [loadGitSummaries, openFile]
  );

  useEffect(() => {
    void loadProjectList();
    void api.getAISettings().then(setAISettings).catch(() => {});
  }, [loadProjectList]);

  useEffect(() => {
    if (selectedProjectId) {
      void loadProjectData(selectedProjectId);
    }
  }, [selectedProjectId, loadProjectData]);

  const linkedPathsB = useMemo(() => {
    const set = new Set<string>();
    if (!activeMapping) return set;
    for (const t of activeMapping.targetsB) set.add(t.path);
    return set;
  }, [activeMapping]);

  const linkedPathsA = useMemo(() => {
    const set = new Set<string>();
    if (!activeMapping) return set;
    for (const s of activeMapping.sourcesA) set.add(s.path);
    return set;
  }, [activeMapping]);

  const isComparingFile = Boolean(fileA || fileB);

  const closeFileComparison = useCallback(() => {
    setFileA(null);
    setFileB(null);
    setActiveTargetB(null);
    setSelectionA(null);
    setSelectionB(null);
    setShowReviewDock(false);
  }, []);

  const activateMapping = useCallback(
    (
      mapping: ArchitectureMapping,
      triggeredFrom: Side,
      triggeredPath?: string,
      opts?: { openFiles?: boolean }
    ) => {
      if (!selectedProjectId) return;
      const shouldOpenFiles = opts?.openFiles ?? true;
      setActiveMapping(mapping);
      setPulseKey((k) => k + 1);

      if (!shouldOpenFiles) {
        if (mapping.targetsB[0]) {
          setSelectedPathB(mapping.targetsB[0].path);
        }
        return;
      }

      const chosenFileA =
        (triggeredFrom === 'A' && triggeredPath
          ? mapping.sourcesA.find((s) => s.kind === 'file' && s.path === triggeredPath)
          : undefined) ?? mapping.sourcesA.find((s) => s.kind === 'file');

      const chosenFileB =
        (triggeredFrom === 'B' && triggeredPath
          ? mapping.targetsB.find((t) => t.kind === 'file' && t.path === triggeredPath)
          : undefined) ?? mapping.targetsB.find((t) => t.kind === 'file');

      if (chosenFileA && (triggeredFrom === 'B' || fileA?.path !== chosenFileA.path)) {
        void openFile(selectedProjectId, 'A', chosenFileA.path);
      }
      if (chosenFileB) {
        setActiveTargetB(chosenFileB);
        void openFile(selectedProjectId, 'B', chosenFileB.path);
      } else if (mapping.targetsB[0]) {
        setSelectedPathB(mapping.targetsB[0].path);
      }
    },
    [selectedProjectId, fileA, openFile]
  );

  const handleSelectTreeNode = useCallback(
    (side: Side, node: FileTreeNode) => {
      if (!workspace || !selectedProjectId) return;

      if (side === 'A') {
        setSelectedPathA(node.path);

        if (node.kind === 'folder') {
          // Folder click: highlight related folder(s) in B without opening code comparison
          const folderMatch = workspace.mappings.find((m) =>
            m.sourcesA.some((s) => s.path === node.path)
          );
          if (folderMatch) {
            activateMapping(folderMatch, 'A', node.path, { openFiles: false });
          }
          return;
        }

        // File click: enter File Comparison Mode and link to related file(s) in B
        void openFile(selectedProjectId, 'A', node.path);

        const exactMatch = workspace.mappings.find((m) =>
          m.sourcesA.some((s) => s.path === node.path)
        );
        const parentMatch =
          exactMatch ??
          workspace.mappings.find((m) =>
            m.sourcesA.some(
              (s) => s.kind === 'folder' && node.path.startsWith(`${s.path}/`)
            )
          );
        if (parentMatch) {
          activateMapping(parentMatch, 'A', node.path, { openFiles: true });
        }
      } else {
        setSelectedPathB(node.path);

        if (node.kind === 'folder') {
          const folderMatchB = workspace.mappings.find((m) =>
            m.targetsB.some((t) => t.path === node.path)
          );
          if (folderMatchB) {
            setActiveMapping(folderMatchB);
            setPulseKey((k) => k + 1);
          }
          return;
        }

        // File click on Side B: open File Comparison Mode
        void openFile(selectedProjectId, 'B', node.path);
        const matchB = workspace.mappings.find((m) =>
          m.targetsB.some((t) => t.path === node.path)
        );
        if (matchB) {
          activateMapping(matchB, 'B', node.path, { openFiles: true });
        }
      }
    },
    [workspace, selectedProjectId, openFile, activateMapping]
  );

  const handleJumpToTargetB = (target: TargetRef) => {
    if (!selectedProjectId) return;
    setActiveTargetB(target);
    if (target.kind === 'file') {
      void openFile(selectedProjectId, 'B', target.path);
    } else {
      setSelectedPathB(target.path);
    }
  };

  const handleSwitchBranch = useCallback(
    async (side: Side, branch: string) => {
      if (!selectedProjectId) return;
      setSwitchingBranchSide(side);
      setGlobalError(null);
      try {
        await api.checkoutGitBranch(selectedProjectId, side, branch);
        const [treeRes, freshWs] = await Promise.all([
          api.getTree(selectedProjectId, side),
          api.getWorkspace(selectedProjectId),
          loadGitSummaries(selectedProjectId),
        ]);
        setWorkspace(freshWs);
        if (side === 'A') {
          setTreeA(treeRes.tree);
          if (fileA) void openFile(selectedProjectId, 'A', fileA.path);
        } else {
          setTreeB(treeRes.tree);
          if (fileB) void openFile(selectedProjectId, 'B', fileB.path);
        }
      } catch (err) {
        setGlobalError(
          err instanceof Error
            ? `Failed to switch branch on Side ${side}: ${err.message}`
            : `Failed to switch branch on Side ${side}`
        );
      } finally {
        setSwitchingBranchSide(null);
      }
    },
    [selectedProjectId, fileA, fileB, loadGitSummaries, openFile]
  );

  const handleRunAgent = async (opts: {
    focus: 'full' | 'logic' | 'security' | 'architecture';
    publishAsComments: boolean;
    overrideMappingId?: string;
    overrideFileA?: string;
    overrideFileB?: string;
    overrideDescription?: string;
  }) => {
    if (!selectedProjectId) return;
    setRunningAgent(true);
    setGlobalError(null);
    setAgentTabSignal((s) => s + 1);
    setShowReviewDock(true);
    try {
      await api.runAgentReview(selectedProjectId, {
        mappingId: opts.overrideMappingId ?? activeMapping?.id,
        fileA: opts.overrideFileA ?? fileA?.path,
        fileB: opts.overrideFileB ?? fileB?.path,
        comparisonDescription:
          (opts.overrideDescription ?? comparisonDescription).trim() || undefined,
        focus: opts.focus,
        publishAsComments: opts.publishAsComments,
      });
      const freshWs = await api.getWorkspace(selectedProjectId);
      setWorkspace(freshWs);
      setShowReviewDock(true);
      setAgentTabSignal((s) => s + 1);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Agent review failed');
    } finally {
      setRunningAgent(false);
    }
  };

  const aiProviderLabel = aiSettings
    ? aiSettings.provider === 'gemini'
      ? `Gemini · ${aiSettings.geminiModel}`
      : aiSettings.provider === 'openai'
        ? `OpenAI · ${aiSettings.openaiModel}`
        : 'Mock Agent'
    : 'Mock Agent';

  const openCommentsCount = useMemo(
    () => workspace?.comments.filter((c) => c.status === 'open').length ?? 0,
    [workspace]
  );

  const latestScore = workspace?.agentReviews[0]?.equivalenceScore;
  const gitModifiedTotal =
    (gitA?.modifiedFiles.length ?? 0) + (gitB?.modifiedFiles.length ?? 0);

  // Dynamic responsive grid template based on collapsible sidebars
  const gridColsClass =
    showTreeA && showTreeB
      ? 'lg:grid-cols-[252px_1fr_252px]'
      : showTreeA
        ? 'lg:grid-cols-[252px_1fr]'
        : showTreeB
          ? 'lg:grid-cols-[1fr_252px]'
          : 'lg:grid-cols-1';

  return (
    <div className="surface-app flex h-screen flex-col overflow-hidden text-primary">
      {/* Slim 48px Precision Monochrome Command Header */}
      <header className="surface-panel flex h-12 shrink-0 items-center justify-between gap-3 border-b border-hairline px-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex items-center gap-2">
            <div className="surface-elevated flex h-7 w-7 items-center justify-center rounded-md border border-hairline text-primary">
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </div>
            <span className="hidden text-sm font-semibold tracking-tight text-primary sm:inline">
              CrossLang
            </span>
          </div>

          <span className="h-4 w-px bg-[var(--border-hairline)]" />

          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            aria-label="Select comparison project"
            className="field-input max-w-[280px] truncate px-2.5 py-1 text-xs font-medium"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowNewProject(true)}
            className="btn-ghost group inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium"
            title="Open a new local folder pair (A & B)"
          >
            <FolderPlus className="h-3.5 w-3.5 transition-transform duration-150 group-hover:scale-110" />
            <span className="hidden md:inline">Open Folders</span>
          </button>
        </div>

        {/* Clean Segmented View Switcher */}
        <nav
          aria-label="View mode"
          className="surface-app flex items-center gap-0.5 rounded-lg border border-hairline p-0.5"
        >
          <button
            type="button"
            onClick={() => {
              setActiveTab('compare');
              if (activeTab === 'compare' && isComparingFile) {
                closeFileComparison();
              }
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-all duration-150 ${
              activeTab === 'compare'
                ? 'surface-subtle text-primary shadow-xs'
                : 'text-secondary hover:text-primary'
            }`}
          >
            <FolderTree className="h-3.5 w-3.5" />
            {isComparingFile ? 'Compare Files' : 'Architecture'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('flow')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-all duration-150 ${
              activeTab === 'flow'
                ? 'surface-subtle text-primary shadow-xs'
                : 'text-secondary hover:text-primary'
            }`}
          >
            <Workflow className="h-3.5 w-3.5" />
            Flow
            <span className="font-mono text-[10px] tabular-nums text-muted">
              {workspace?.mappings.length ?? 0}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('trace')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-all duration-150 ${
              activeTab === 'trace'
                ? 'surface-subtle text-primary shadow-xs'
                : 'text-secondary hover:text-primary'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Trace
            <span className="font-mono text-[10px] tabular-nums text-muted">
              {workspace?.traceHistory?.length ?? 0}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('git')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-all duration-150 ${
              activeTab === 'git'
                ? 'surface-subtle text-primary shadow-xs'
                : 'text-secondary hover:text-primary'
            }`}
          >
            <GitBranch className="h-3.5 w-3.5" />
            Git
            {gitModifiedTotal > 0 && (
              <span className="surface-elevated rounded px-1 font-mono text-[10px] font-semibold tabular-nums text-secondary">
                {gitModifiedTotal}
              </span>
            )}
          </button>
        </nav>

        {/* Right Compact Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowAISettings(true)}
            className="btn-secondary group inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium"
          >
            <Settings className="h-3.5 w-3.5 text-muted transition-transform duration-300 group-hover:rotate-45" />
            <span className="hidden sm:inline">{aiProviderLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            className="btn-ghost group rounded-md p-1.5"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 transition-transform duration-200 group-hover:rotate-45" />
            ) : (
              <Moon className="h-4 w-4 transition-transform duration-200 group-hover:-rotate-12" />
            )}
          </button>
        </div>
      </header>

      {globalError && (
        <div className="surface-elevated flex items-center justify-between border-b border-hairline px-4 py-1.5 text-xs text-rose-400">
          <span>{globalError}</span>
          <button
            type="button"
            onClick={() => setGlobalError(null)}
            className="btn-ghost rounded p-0.5"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Workspace Canvas */}
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {!workspace ? (
          <div className="flex h-full items-center justify-center text-xs text-muted">
            Loading workspace A ↔ B...
          </div>
        ) : activeTab === 'compare' ? (
          !isComparingFile ? (
            <ArchitectureOverview
              workspace={workspace}
              treeA={treeA}
              treeB={treeB}
              gitA={gitA}
              gitB={gitB}
              selectedPathA={selectedPathA}
              selectedPathB={selectedPathB}
              activeMapping={activeMapping}
              linkedPathsA={linkedPathsA}
              linkedPathsB={linkedPathsB}
              pulseKey={pulseKey}
              switchingBranchSide={switchingBranchSide}
              comparisonDescription={comparisonDescription}
              runningAgent={runningAgent}
              onComparisonDescriptionChange={setComparisonDescription}
              onSelectNode={handleSelectTreeNode}
              onSwitchBranch={handleSwitchBranch}
              onSelectMappingCard={(m) =>
                activateMapping(m, 'A', m.sourcesA[0]?.path, { openFiles: false })
              }
              onOpenMappingFiles={(m) =>
                activateMapping(m, 'A', m.sourcesA[0]?.path, { openFiles: true })
              }
              onSendMappingToAgent={(m) => {
                activateMapping(m, 'A', m.sourcesA[0]?.path, { openFiles: true });
                void handleRunAgent({
                  focus: 'full',
                  publishAsComments: true,
                  overrideMappingId: m.id,
                  overrideFileA: m.sourcesA.find((s) => s.kind === 'file')?.path,
                  overrideFileB: m.targetsB.find((t) => t.kind === 'file')?.path,
                  overrideDescription: comparisonDescription.trim() || m.summary,
                });
              }}
              onRunComparisonWithDescription={() => {
                const targetMapping =
                  activeMapping &&
                  (activeMapping.sourcesA.some((s) => s.kind === 'file') ||
                    activeMapping.targetsB.some((t) => t.kind === 'file'))
                    ? activeMapping
                    : workspace.mappings.find(
                        (m) =>
                          m.sourcesA.some((s) => s.kind === 'file') ||
                          m.targetsB.some((t) => t.kind === 'file')
                      ) ?? activeMapping;
                if (targetMapping) {
                  activateMapping(
                    targetMapping,
                    'A',
                    targetMapping.sourcesA[0]?.path,
                    { openFiles: true }
                  );
                }
                void handleRunAgent({
                  focus: 'full',
                  publishAsComments: false,
                  overrideMappingId: targetMapping?.id,
                });
              }}
              onOpenCreateMapping={() => setShowCreateMapping(true)}
              onOpenFlowView={() => setActiveTab('flow')}
            />
          ) : (
          <div className="animate-view-enter flex min-h-0 flex-1 flex-col">
            <div className={`grid min-h-0 min-w-0 flex-1 grid-cols-1 overflow-hidden ${gridColsClass}`}>
              {showTreeA && (
                <div className="min-h-0 min-w-0 overflow-hidden border-r border-hairline">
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
                    onSelectNode={handleSelectTreeNode}
                    onSwitchBranch={handleSwitchBranch}
                  />
                </div>
              )}

              <div className="min-h-0 min-w-0 overflow-hidden">
                <CodeComparePane
                  theme={theme}
                  fileA={fileA}
                  fileB={fileB}
                  mappings={workspace.mappings}
                  activeMapping={activeMapping}
                  activeTargetB={activeTargetB}
                  selectionA={selectionA}
                  selectionB={selectionB}
                  showTreeA={showTreeA}
                  showTreeB={showTreeB}
                  onToggleTreeA={() => setShowTreeA((v) => !v)}
                  onToggleTreeB={() => setShowTreeB((v) => !v)}
                  onCloseCompare={closeFileComparison}
                  onSelectionChange={(sel) => {
                    if (sel.side === 'A') setSelectionA(sel);
                    else setSelectionB(sel);
                  }}
                  onActivateMappingFromCode={(m, side) => activateMapping(m, side)}
                  onJumpToTargetB={handleJumpToTargetB}
                  onOpenCreateMapping={() => setShowCreateMapping(true)}
                  onOpenAddComment={(side) => {
                    setDefaultCommentSide(side);
                    setShowReviewDock(true);
                  }}
                  onTriggerAgentReview={() =>
                    void handleRunAgent({ focus: 'full', publishAsComments: false })
                  }
                />
              </div>

              {showTreeB && (
                <div className="min-h-0 min-w-0 overflow-hidden border-l border-hairline">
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
                    onSelectNode={handleSelectTreeNode}
                    onSwitchBranch={handleSwitchBranch}
                  />
                </div>
              )}
            </div>

            {/* Collapsible Review & AI Agent Drawer with smooth rise animation */}
            {showReviewDock && (
              <div className="animate-drawer-up h-72 shrink-0">
                <ReviewAgentPanel
                  comments={workspace.comments}
                  agentReviews={workspace.agentReviews}
                  activeMapping={activeMapping}
                  fileAPath={fileA?.path}
                  fileBPath={fileB?.path}
                  defaultCommentSide={defaultCommentSide}
                  defaultLineA={
                    selectionA
                      ? [selectionA.startLine, selectionA.endLine]
                      : undefined
                  }
                  defaultLineB={
                    selectionB
                      ? [selectionB.startLine, selectionB.endLine]
                      : undefined
                  }
                  comparisonDescription={comparisonDescription}
                  onComparisonDescriptionChange={setComparisonDescription}
                  aiProviderLabel={aiProviderLabel}
                  runningAgent={runningAgent}
                  focusAgentTabSignal={agentTabSignal}
                  onAddComment={async (payload) => {
                    await api.createComment(selectedProjectId, {
                      ...payload,
                      mappingId: activeMapping?.id,
                      targetKind: 'file',
                    });
                    setWorkspace(await api.getWorkspace(selectedProjectId));
                  }}
                  onToggleResolve={async (comment: ReviewComment) => {
                    await api.updateComment(selectedProjectId, comment.id, {
                      status: comment.status === 'resolved' ? 'open' : 'resolved',
                    });
                    setWorkspace(await api.getWorkspace(selectedProjectId));
                  }}
                  onReplyComment={async (commentId, body) => {
                    await api.replyComment(selectedProjectId, commentId, {
                      author: 'Reviewer',
                      body,
                    });
                    setWorkspace(await api.getWorkspace(selectedProjectId));
                  }}
                  onDeleteComment={async (commentId) => {
                    await api.deleteComment(selectedProjectId, commentId);
                    setWorkspace(await api.getWorkspace(selectedProjectId));
                  }}
                  onRunAgent={handleRunAgent}
                  onJumpToFile={(side, p) => void openFile(selectedProjectId, side, p)}
                />
              </div>
            )}

            {/* IDE-Grade Slim Bottom Status Bar */}
            <footer className="surface-panel flex h-8 shrink-0 items-center justify-between border-t border-hairline px-3 text-[11px] text-secondary">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowReviewDock((v) => !v)}
                  className="btn-ghost inline-flex items-center gap-1.5 rounded px-2 py-0.5 font-medium text-primary"
                >
                  {showReviewDock ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronUp className="h-3.5 w-3.5" />
                  )}
                  <MessageSquare className="h-3 w-3" />
                  Comments ({openCommentsCount} open)
                </button>
                {latestScore !== undefined && (
                  <button
                    type="button"
                    onClick={() => setShowReviewDock(true)}
                    className="btn-ghost inline-flex items-center gap-1.5 rounded px-2 py-0.5"
                  >
                    <Sparkles className="h-3 w-3 text-secondary" />
                    AI Score:{' '}
                    <span className="font-mono font-semibold tabular-nums text-primary">
                      {latestScore}/100
                    </span>
                  </button>
                )}
              </div>
              <div className="hidden items-center gap-2.5 font-mono text-[11px] text-muted sm:flex">
                <span>A: {workspace.project.sideALanguage}</span>
                <ArrowRight className="h-3 w-3" />
                <span>B: {workspace.project.sideBLanguage}</span>
              </div>
            </footer>
          </div>
          )
        ) : activeTab === 'flow' ? (
          <MigrationFlowCanvas
            theme={theme}
            mappings={workspace.mappings}
            activeMapping={activeMapping}
            sideALabel={workspace.project.sideALabel}
            sideBLabel={workspace.project.sideBLabel}
            onSelectMapping={(m) => setActiveMapping(m)}
            onInspectMappingInCode={(m) => {
              setActiveTab('compare');
              activateMapping(m, 'A');
            }}
          />
        ) : activeTab === 'trace' ? (
          <TraceHistoryPanel
            projectName={workspace.project.name}
            sideALabel={workspace.project.sideALabel}
            sideBLabel={workspace.project.sideBLabel}
            traces={workspace.traceHistory ?? []}
            mappings={workspace.mappings}
            gitB={gitB}
            onCreateTrace={async (payload) => {
              await api.createTrace(selectedProjectId, payload);
              setWorkspace(await api.getWorkspace(selectedProjectId));
            }}
            onDeleteTrace={async (traceId) => {
              await api.deleteTrace(selectedProjectId, traceId);
              setWorkspace(await api.getWorkspace(selectedProjectId));
            }}
            onOpenTraceTarget={({ mappingId, sourcePathA, targetPathB }) => {
              setActiveTab('compare');
              const m = mappingId
                ? workspace.mappings.find((x) => x.id === mappingId)
                : undefined;
              if (m) {
                activateMapping(m, 'A', sourcePathA, { openFiles: true });
                return;
              }
              if (sourcePathA) void openFile(selectedProjectId, 'A', sourcePathA);
              if (targetPathB) void openFile(selectedProjectId, 'B', targetPathB);
            }}
          />
        ) : (
          <GitToolsPanel
            projectId={selectedProjectId}
            sideALabel={workspace.project.sideALabel}
            sideBLabel={workspace.project.sideBLabel}
            gitA={gitA}
            gitB={gitB}
            mappings={workspace.mappings}
            onRefreshGit={() => void loadGitSummaries(selectedProjectId)}
          />
        )}
      </main>

      <CreateMappingModal
        open={showCreateMapping}
        onClose={() => setShowCreateMapping(false)}
        defaultPathA={fileA?.path ?? selectedPathA ?? undefined}
        defaultPathB={fileB?.path ?? selectedPathB ?? undefined}
        selectionA={selectionA}
        selectionB={selectionB}
        onSubmit={async (
          payload,
          agentOpts: CreateMappingAgentOptions
        ) => {
          const created = await api.createMapping(selectedProjectId, payload);
          const fresh = await api.getWorkspace(selectedProjectId);
          setWorkspace(fresh);
          activateMapping(created, 'A', created.sourcesA[0]?.path, {
            openFiles: true,
          });
          if (agentOpts.sendToAgent) {
            if (agentOpts.comparisonDescription) {
              setComparisonDescription(agentOpts.comparisonDescription);
            }
            await handleRunAgent({
              focus: agentOpts.focus,
              publishAsComments: agentOpts.publishAsComments,
              overrideMappingId: created.id,
              overrideFileA: created.sourcesA.find((s) => s.kind === 'file')?.path,
              overrideFileB: created.targetsB.find((t) => t.kind === 'file')?.path,
              overrideDescription: agentOpts.comparisonDescription,
            });
          }
        }}
      />

      <NewProjectModal
        open={showNewProject}
        onClose={() => setShowNewProject(false)}
        onSubmit={async (payload) => {
          const created = await api.createProject(payload);
          await loadProjectList();
          setSelectedProjectId(created.id);
        }}
      />

      <AISettingsModal
        open={showAISettings}
        onClose={() => setShowAISettings(false)}
        settings={aiSettings}
        onSave={async (payload) => {
          const updated = await api.updateAISettings(payload);
          setAISettings(updated);
        }}
      />
    </div>
  );
}
export default App;
