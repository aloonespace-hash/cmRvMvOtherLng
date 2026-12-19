import { useEffect, useState } from 'react';
import {
  ArrowUp,
  Bot,
  Check,
  Folder,
  FolderOpen,
  GitBranch,
  HardDrive,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  HIGHLIGHT_COLORS,
  type ArchitectureMapping,
  type DirectoryBrowseResult,
  type FlowStep,
  type HighlightColorId,
  type MappingLevel,
  type MappingStatus,
  type ProjectConfig,
  type Side,
} from '@cross-lang-review/shared';
import { api, type AISettingsResponse } from '../api.js';
import type { LineSelection } from './CodeComparePane.js';
import { ModalDialog } from './ModalDialog.js';

export interface CreateMappingAgentOptions {
  sendToAgent: boolean;
  focus: 'full' | 'logic' | 'security' | 'architecture';
  publishAsComments: boolean;
  comparisonDescription: string;
}

interface CreateMappingModalProps {
  open: boolean;
  onClose: () => void;
  defaultPathA?: string;
  defaultPathB?: string;
  selectionA: LineSelection | null;
  selectionB: LineSelection | null;
  onSubmit: (
    payload: Partial<ArchitectureMapping>,
    agentOpts: CreateMappingAgentOptions
  ) => Promise<void>;
}

export function CreateMappingModal({
  open,
  onClose,
  defaultPathA,
  defaultPathB,
  selectionA,
  selectionB,
  onSubmit,
}: CreateMappingModalProps) {
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [level, setLevel] = useState<MappingLevel>('code');
  const [status, setStatus] = useState<MappingStatus>('mapped');
  const [color, setColor] = useState<HighlightColorId>('cyan');
  const [notificationMessage, setNotificationMessage] = useState('');
  const [pathA, setPathA] = useState('');
  const [startA, setStartA] = useState('');
  const [endA, setEndA] = useState('');
  const [pathB, setPathB] = useState('');
  const [startB, setStartB] = useState('');
  const [endB, setEndB] = useState('');
  const [steps, setSteps] = useState<Omit<FlowStep, 'id' | 'order'>[]>([
    {
      title: 'Transform Execution Flow',
      description: 'Describe how legacy logic from A is restructured into Architecture B.',
      transformationType: 'rewrite',
      fromLabel: '',
      toLabel: '',
    },
  ]);
  const [sendToAgent, setSendToAgent] = useState(true);
  const [agentFocus, setAgentFocus] = useState<
    'full' | 'logic' | 'security' | 'architecture'
  >('full');
  const [publishAsComments, setPublishAsComments] = useState(true);
  const [agentDescription, setAgentDescription] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPathA(defaultPathA ?? '');
    setPathB(defaultPathB ?? '');
    setStartA(selectionA?.startLine ? String(selectionA.startLine) : '');
    setEndA(selectionA?.endLine ? String(selectionA.endLine) : '');
    setStartB(selectionB?.startLine ? String(selectionB.startLine) : '');
    setEndB(selectionB?.endLine ? String(selectionB.endLine) : '');
  }, [open, defaultPathA, defaultPathB, selectionA, selectionB]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !pathA.trim() || !pathB.trim()) return;
    setSaving(true);
    try {
      const kind = level === 'folder' ? 'folder' : 'file';
      await onSubmit(
        {
          title: title.trim(),
          summary: summary.trim(),
          level,
          status,
          color,
          notificationMessage:
            notificationMessage.trim() ||
            `${pathA} in A maps to ${pathB} in B.`,
          sourcesA: [
            {
              path: pathA.trim(),
              kind,
              startLine: startA ? Number(startA) : undefined,
              endLine: endA ? Number(endA) : undefined,
            },
          ],
          targetsB: pathB
            .split(',')
            .map((p) => p.trim())
            .filter(Boolean)
            .map((p, idx) => ({
              path: p,
              kind,
              startLine: idx === 0 && startB ? Number(startB) : undefined,
              endLine: idx === 0 && endB ? Number(endB) : undefined,
            })),
          flowSteps: steps.map((s, idx) => ({
            id: `new-${idx}`,
            order: idx + 1,
            ...s,
            fromLabel: s.fromLabel || pathA.trim(),
            toLabel: s.toLabel || pathB.trim(),
          })),
        },
        {
          sendToAgent,
          focus: agentFocus,
          publishAsComments,
          comparisonDescription: agentDescription.trim() || summary.trim(),
        }
      );
      setTitle('');
      setSummary('');
      setNotificationMessage('');
      setAgentDescription('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Create Architecture Mapping A → B"
      subtitle="Link folders, files, or code ranges across A and B, define flow proof steps, and send directly to the AI Agent."
    >
      <form onSubmit={handleSave} className="space-y-3.5 text-xs">
        <div>
          <label className="mb-1 block font-medium text-secondary">
            Mapping Title *
          </label>
          <input
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Cancel Order Flow (OrderController::cancelOrder → OrderService.CancelOrder)"
            className="field-input w-full px-3 py-2"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block font-medium text-secondary">
              Highlight Level
            </label>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as MappingLevel)}
              className="field-input w-full px-2.5 py-2"
            >
              <option value="code">Code Block (Line range)</option>
              <option value="file">File Level</option>
              <option value="folder">Folder Level</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium text-secondary">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as MappingStatus)}
              className="field-input w-full px-2.5 py-2"
            >
              <option value="mapped">Mapped</option>
              <option value="partial">Partial</option>
              <option value="review_needed">Needs Review</option>
              <option value="deprecated">Deprecated</option>
              <option value="new">New</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium text-secondary">
              Highlight Color
            </label>
            <div className="flex flex-wrap gap-1.5 pt-1.5">
              {(Object.keys(HIGHLIGHT_COLORS) as HighlightColorId[]).map((cid) => (
                <button
                  key={cid}
                  type="button"
                  onClick={() => setColor(cid)}
                  title={HIGHLIGHT_COLORS[cid].label}
                  style={{ backgroundColor: HIGHLIGHT_COLORS[cid].hex }}
                  className={`swatch-preserve h-5 w-5 rounded-full transition ${
                    color === cid
                      ? 'ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-panel)]'
                      : 'opacity-65 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="surface-elevated space-y-2 rounded-lg border border-hairline p-3">
            <div className="font-semibold" style={{ color: 'var(--side-a)' }}>
              Source in A (Legacy) *
            </div>
            <input
              required
              value={pathA}
              onChange={(e) => setPathA(e.target.value)}
              placeholder="controllers/OrderController.php"
              className="field-input w-full px-2.5 py-1.5 font-mono"
            />
            {level !== 'folder' && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1}
                  value={startA}
                  onChange={(e) => setStartA(e.target.value)}
                  placeholder="Start line"
                  className="field-input px-2 py-1"
                />
                <input
                  type="number"
                  min={1}
                  value={endA}
                  onChange={(e) => setEndA(e.target.value)}
                  placeholder="End line"
                  className="field-input px-2 py-1"
                />
              </div>
            )}
          </div>

          <div className="surface-elevated space-y-2 rounded-lg border border-hairline p-3">
            <div className="font-semibold" style={{ color: 'var(--side-b)' }}>
              Target(s) in B (New) *{' '}
              <span className="font-normal text-muted">(comma-separated for 1→N)</span>
            </div>
            <input
              required
              value={pathB}
              onChange={(e) => setPathB(e.target.value)}
              placeholder="internal/handler/order_handler.go, internal/service/order_service.go"
              className="field-input w-full px-2.5 py-1.5 font-mono"
            />
            {level !== 'folder' && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1}
                  value={startB}
                  onChange={(e) => setStartB(e.target.value)}
                  placeholder="Start line (first file)"
                  className="field-input px-2 py-1"
                />
                <input
                  type="number"
                  min={1}
                  value={endB}
                  onChange={(e) => setEndB(e.target.value)}
                  placeholder="End line"
                  className="field-input px-2 py-1"
                />
              </div>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1 block font-medium text-secondary">
            Link Notification Note (A → B)
          </label>
          <input
            value={notificationMessage}
            onChange={(e) => setNotificationMessage(e.target.value)}
            placeholder="e.g. Extracted into Go HTTP Handler + Domain Service..."
            className="field-input w-full px-3 py-2"
          />
        </div>

        <div>
          <label className="mb-1 block font-medium text-secondary">
            Architectural Summary
          </label>
          <textarea
            rows={2}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="field-input w-full px-3 py-2"
          />
        </div>

        <div className="surface-elevated space-y-2 rounded-lg border border-hairline p-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-primary">
              Migration Flow Proof Steps (A → B)
            </span>
            <button
              type="button"
              onClick={() =>
                setSteps((prev) => [
                  ...prev,
                  {
                    title: '',
                    description: '',
                    transformationType: 'split',
                    fromLabel: '',
                    toLabel: '',
                  },
                ])
              }
              className="btn-secondary inline-flex items-center gap-1 rounded px-2 py-1 text-[11px]"
            >
              <Plus className="h-3 w-3" /> Add Step
            </button>
          </div>
          {steps.map((st, idx) => (
            <div
              key={idx}
              className="surface-panel grid grid-cols-1 gap-2 rounded-md border border-hairline p-2.5 sm:grid-cols-2"
            >
              <input
                value={st.title}
                onChange={(e) =>
                  setSteps((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, title: e.target.value } : item
                    )
                  )
                }
                placeholder={`Step ${idx + 1}: Transformation title`}
                className="field-input px-2 py-1"
              />
              <div className="flex gap-1.5">
                <select
                  value={st.transformationType}
                  onChange={(e) =>
                    setSteps((prev) =>
                      prev.map((item, i) =>
                        i === idx
                          ? {
                              ...item,
                              transformationType: e.target
                                .value as FlowStep['transformationType'],
                            }
                          : item
                      )
                    )
                  }
                  className="field-input flex-1 px-2 py-1"
                >
                  <option value="split">Split (1 → N)</option>
                  <option value="extract_layer">Extract Layer</option>
                  <option value="pattern_shift">Pattern Shift</option>
                  <option value="rewrite">Language Rewrite</option>
                  <option value="merge">Merge (N → 1)</option>
                  <option value="deprecate">Deprecate</option>
                </select>
                {steps.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSteps((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="btn-ghost rounded p-1 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <input
                value={st.description}
                onChange={(e) =>
                  setSteps((prev) =>
                    prev.map((item, i) =>
                      i === idx ? { ...item, description: e.target.value } : item
                    )
                  )
                }
                placeholder="Explain how logic transforms from A to B..."
                className="field-input sm:col-span-2 px-2 py-1"
              />
            </div>
          ))}
        </div>

        {/* Send to AI Agent Evaluation Box */}
        <div className="surface-elevated space-y-2.5 rounded-lg border border-hairline p-3">
          <label className="flex cursor-pointer items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
              <Bot className="h-3.5 w-3.5 text-secondary" />
              Send this Mapping to AI Agent for immediate evaluation
            </span>
            <input
              type="checkbox"
              checked={sendToAgent}
              onChange={(e) => setSendToAgent(e.target.checked)}
            />
          </label>

          {sendToAgent && (
            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-secondary">
                    Review Focus
                  </label>
                  <select
                    value={agentFocus}
                    onChange={(e) =>
                      setAgentFocus(
                        e.target.value as
                          | 'full'
                          | 'logic'
                          | 'security'
                          | 'architecture'
                      )
                    }
                    className="field-input w-full px-2 py-1.5 text-xs"
                  >
                    <option value="full">Full Audit (Logic + Security + Architecture)</option>
                    <option value="logic">Logic Parity & Edge Cases</option>
                    <option value="security">Security & Error Handling</option>
                    <option value="architecture">Architecture & Clean Code</option>
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-secondary">
                    <input
                      type="checkbox"
                      checked={publishAsComments}
                      onChange={(e) => setPublishAsComments(e.target.checked)}
                    />
                    Auto-attach findings as comments on A & B
                  </label>
                </div>
              </div>
              <input
                value={agentDescription}
                onChange={(e) => setAgentDescription(e.target.value)}
                placeholder="Specific question or criteria for the AI Agent (e.g. Check discount formula and HTTP status parity)..."
                className="field-input w-full px-2.5 py-1.5 text-xs"
              />
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary rounded-md px-3 py-1.5 font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 font-medium"
          >
            {sendToAgent && <Sparkles className="h-3.5 w-3.5" />}
            {saving
              ? sendToAgent
                ? 'Saving & running AI Agent...'
                : 'Saving...'
              : sendToAgent
                ? 'Save & Send to Agent'
                : 'Save Mapping'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: Partial<ProjectConfig>) => Promise<void>;
}

export function NewProjectModal({
  open,
  onClose,
  onSubmit,
}: NewProjectModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sideALabel, setSideALabel] = useState('A — Legacy Architecture');
  const [sideALanguage, setSideALanguage] = useState('Java');
  const [sideAPath, setSideAPath] = useState('');
  const [sideBLabel, setSideBLabel] = useState('B — Modern Architecture');
  const [sideBLanguage, setSideBLanguage] = useState('Go');
  const [sideBPath, setSideBPath] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [browsingFor, setBrowsingFor] = useState<Side | null>(null);
  const [browseData, setBrowseData] = useState<DirectoryBrowseResult | null>(null);
  const [loadingBrowse, setLoadingBrowse] = useState(false);
  const [pickingOsFor, setPickingOsFor] = useState<Side | null>(null);

  const loadDirectory = async (dirPath?: string) => {
    setLoadingBrowse(true);
    try {
      const res = await api.browseDirectories(dirPath);
      setBrowseData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read directory');
    } finally {
      setLoadingBrowse(false);
    }
  };

  const openInlineBrowser = (side: Side) => {
    setBrowsingFor(side);
    const startPath = side === 'A' ? sideAPath : sideBPath;
    void loadDirectory(startPath || undefined);
  };

  const handleNativeOsPick = async (side: Side) => {
    setError(null);
    setPickingOsFor(side);
    try {
      const res = await api.pickNativeFolder(
        side === 'A'
          ? 'Select Architecture A (Legacy) Directory'
          : 'Select Architecture B (Modern) Directory'
      );
      if (res.path) {
        if (side === 'A') setSideAPath(res.path);
        else setSideBPath(res.path);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not open native OS picker; use Browse instead.'
      );
    } finally {
      setPickingOsFor(null);
    }
  };

  const confirmInlineDirectory = (chosenPath: string) => {
    if (browsingFor === 'A') setSideAPath(chosenPath);
    if (browsingFor === 'B') setSideBPath(chosenPath);
    setBrowsingFor(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        name,
        description,
        sideALabel,
        sideALanguage,
        sideAPath,
        sideBLabel,
        sideBLanguage,
        sideBPath,
      });
      setBrowsingFor(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create workspace');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={() => {
        setBrowsingFor(null);
        onClose();
      }}
      title="Open Local Folder Pair (A ↔ B)"
      subtitle="Select two local directories on your machine. Git tools and branch switching activate automatically when .git is present."
    >
      <form onSubmit={handleSubmit} className="space-y-3 text-xs">
        {error && (
          <div className="rounded-md border border-rose-500/40 bg-rose-500/10 p-2.5 text-rose-400">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block font-medium text-secondary">
              Project Name *
            </label>
            <input
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Core Billing Java → Go Migration"
              className="field-input w-full px-3 py-1.5"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-secondary">
              Description
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Migration scope..."
              className="field-input w-full px-3 py-1.5"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="surface-elevated space-y-2 rounded-lg border border-hairline p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold" style={{ color: 'var(--side-a)' }}>
                Architecture A (Legacy)
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => openInlineBrowser('A')}
                  className="btn-secondary inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px]"
                >
                  <FolderOpen className="h-3 w-3" />
                  Browse
                </button>
                <button
                  type="button"
                  disabled={pickingOsFor !== null}
                  onClick={() => void handleNativeOsPick('A')}
                  title="Open native OS folder picker"
                  className="btn-ghost rounded px-1.5 py-0.5 text-[10px]"
                >
                  {pickingOsFor === 'A' ? '...' : 'OS'}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={sideALabel}
                onChange={(e) => setSideALabel(e.target.value)}
                placeholder="Label A"
                className="field-input w-full px-2 py-1.5"
              />
              <input
                value={sideALanguage}
                onChange={(e) => setSideALanguage(e.target.value)}
                placeholder="Language (PHP, Java...)"
                className="field-input w-full px-2 py-1.5"
              />
            </div>
            <input
              required
              value={sideAPath}
              onChange={(e) => setSideAPath(e.target.value)}
              placeholder="Absolute path to Directory A"
              className="field-input w-full px-2.5 py-1.5 font-mono text-[11px]"
            />
          </div>

          <div className="surface-elevated space-y-2 rounded-lg border border-hairline p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold" style={{ color: 'var(--side-b)' }}>
                Architecture B (Modern)
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => openInlineBrowser('B')}
                  className="btn-secondary inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px]"
                >
                  <FolderOpen className="h-3 w-3" />
                  Browse
                </button>
                <button
                  type="button"
                  disabled={pickingOsFor !== null}
                  onClick={() => void handleNativeOsPick('B')}
                  title="Open native OS folder picker"
                  className="btn-ghost rounded px-1.5 py-0.5 text-[10px]"
                >
                  {pickingOsFor === 'B' ? '...' : 'OS'}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={sideBLabel}
                onChange={(e) => setSideBLabel(e.target.value)}
                placeholder="Label B"
                className="field-input w-full px-2 py-1.5"
              />
              <input
                value={sideBLanguage}
                onChange={(e) => setSideBLanguage(e.target.value)}
                placeholder="Language (Go, TS...)"
                className="field-input w-full px-2 py-1.5"
              />
            </div>
            <input
              required
              value={sideBPath}
              onChange={(e) => setSideBPath(e.target.value)}
              placeholder="Absolute path to Directory B"
              className="field-input w-full px-2.5 py-1.5 font-mono text-[11px]"
            />
          </div>
        </div>

        {/* Inline Local Directory Browser */}
        {browsingFor && (
          <div className="surface-editor rounded-lg border border-[var(--border-strong)] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HardDrive className="h-3.5 w-3.5 text-secondary" />
                <span className="font-semibold text-primary">
                  Select Location for Side {browsingFor}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {browseData && (
                  <button
                    type="button"
                    onClick={() => confirmInlineDirectory(browseData.currentPath)}
                    className="btn-primary inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium"
                  >
                    <Check className="h-3 w-3" />
                    Select this folder
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setBrowsingFor(null)}
                  className="btn-ghost rounded px-2 py-1 text-[11px]"
                >
                  Close
                </button>
              </div>
            </div>

            {browseData && (
              <>
                <div className="flex flex-wrap items-center gap-1">
                  {browseData.quickPaths.map((q) => (
                    <button
                      key={q.path}
                      type="button"
                      onClick={() => void loadDirectory(q.path)}
                      className="btn-secondary rounded px-2 py-0.5 text-[10px]"
                    >
                      {q.label}
                    </button>
                  ))}
                </div>

                <div className="surface-panel flex items-center gap-2 rounded border border-hairline px-2 py-1">
                  <button
                    type="button"
                    disabled={!browseData.parentPath || loadingBrowse}
                    onClick={() =>
                      browseData.parentPath && void loadDirectory(browseData.parentPath)
                    }
                    className="btn-ghost inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] disabled:opacity-40"
                    title="Go up to parent directory"
                  >
                    <ArrowUp className="h-3 w-3" />
                    Up
                  </button>
                  <span className="truncate font-mono text-[11px] text-primary">
                    {browseData.currentPath}
                  </span>
                </div>

                <div className="custom-scroll max-h-44 space-y-1 overflow-y-auto pr-1">
                  {loadingBrowse ? (
                    <div className="py-4 text-center text-[11px] text-muted">
                      Loading directories...
                    </div>
                  ) : browseData.entries.length === 0 ? (
                    <div className="py-4 text-center text-[11px] text-muted">
                      No subdirectories. Click &ldquo;Select this folder&rdquo; above to use this location.
                    </div>
                  ) : (
                    browseData.entries.map((entry) => (
                      <div
                        key={entry.path}
                        className="surface-panel flex items-center justify-between gap-2 rounded border border-hairline px-2.5 py-1.5 hover:border-[var(--border-strong)]"
                      >
                        <button
                          type="button"
                          onClick={() => void loadDirectory(entry.path)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs text-primary"
                        >
                          <Folder className="h-3.5 w-3.5 shrink-0 text-secondary" />
                          <span className="truncate">{entry.name}</span>
                          {entry.hasGit && (
                            <span
                              className="inline-flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[10px]"
                              style={{
                                backgroundColor: 'var(--side-b-soft)',
                                color: 'var(--side-b)',
                              }}
                            >
                              <GitBranch className="h-2.5 w-2.5" />
                              git
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => confirmInlineDirectory(entry.path)}
                          className="btn-secondary shrink-0 rounded px-2 py-0.5 text-[10px] font-medium"
                        >
                          Select
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              setBrowsingFor(null);
              onClose();
            }}
            className="btn-secondary rounded-md px-3 py-1.5 font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary rounded-md px-4 py-1.5 font-medium"
          >
            {saving ? 'Connecting...' : 'Create Workspace'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

interface AISettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AISettingsResponse | null;
  onSave: (payload: {
    provider: 'mock' | 'gemini' | 'openai';
    geminiApiKey?: string;
    geminiModel: string;
    openaiApiKey?: string;
    openaiModel: string;
  }) => Promise<void>;
}

export function AISettingsModal({
  open,
  onClose,
  settings,
  onSave,
}: AISettingsModalProps) {
  const [provider, setProvider] = useState<'mock' | 'gemini' | 'openai'>('mock');
  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [geminiModel, setGeminiModel] = useState('gemini-2.5-flash');
  const [openaiApiKey, setOpenaiApiKey] = useState('');
  const [openaiModel, setOpenaiModel] = useState('gpt-4o-mini');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !settings) return;
    setProvider(settings.provider);
    setGeminiModel(settings.geminiModel);
    setOpenaiModel(settings.openaiModel);
    setGeminiApiKey('');
    setOpenaiApiKey('');
  }, [open, settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        provider,
        geminiModel,
        openaiModel,
        ...(geminiApiKey ? { geminiApiKey } : {}),
        ...(openaiApiKey ? { openaiApiKey } : {}),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="AI Review Agent Settings"
      subtitle="Run offline with the built-in Smart Mock Agent or connect Google Gemini / OpenAI via API Key."
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div>
          <label className="mb-1.5 block font-medium text-secondary">
            AI Agent Provider
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'mock', label: 'Mock Offline', desc: 'Instant heuristic' },
                { id: 'gemini', label: 'Google Gemini', desc: 'Gemini API Key' },
                { id: 'openai', label: 'OpenAI', desc: 'OpenAI API Key' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setProvider(opt.id)}
                className={`rounded-lg border p-2.5 text-left transition ${
                  provider === opt.id
                    ? 'surface-subtle border-[var(--text-primary)] text-primary'
                    : 'surface-elevated border-hairline text-secondary hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="font-semibold">{opt.label}</div>
                <div className="mt-0.5 text-[10px] text-muted">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {provider === 'gemini' && (
          <div className="surface-elevated space-y-2 rounded-lg border border-hairline p-3">
            <label className="block font-medium text-secondary">
              Gemini API Key{' '}
              {settings?.hasGeminiKey && (
                <span className="text-emerald-400">
                  (Saved — leave blank to keep existing)
                </span>
              )}
            </label>
            <input
              type="password"
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              placeholder="AIza..."
              className="field-input w-full px-3 py-1.5 font-mono"
            />
            <label className="block font-medium text-secondary">Model</label>
            <input
              value={geminiModel}
              onChange={(e) => setGeminiModel(e.target.value)}
              className="field-input w-full px-3 py-1.5 font-mono"
            />
          </div>
        )}

        {provider === 'openai' && (
          <div className="surface-elevated space-y-2 rounded-lg border border-hairline p-3">
            <label className="block font-medium text-secondary">
              OpenAI API Key{' '}
              {settings?.hasOpenaiKey && (
                <span className="text-emerald-400">
                  (Saved — leave blank to keep existing)
                </span>
              )}
            </label>
            <input
              type="password"
              value={openaiApiKey}
              onChange={(e) => setOpenaiApiKey(e.target.value)}
              placeholder="sk-..."
              className="field-input w-full px-3 py-1.5 font-mono"
            />
            <label className="block font-medium text-secondary">Model</label>
            <input
              value={openaiModel}
              onChange={(e) => setOpenaiModel(e.target.value)}
              className="field-input w-full px-3 py-1.5 font-mono"
            />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary rounded-md px-3 py-1.5 font-medium"
          >
            Close
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary rounded-md px-4 py-1.5 font-medium"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
