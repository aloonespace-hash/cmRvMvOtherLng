import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookmarkCheck,
  Bot,
  CheckCircle2,
  Download,
  Flag,
  GitBranch,
  GitCommit,
  History,
  Layers,
  MessageSquare,
  Plus,
  Search,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import {
  HIGHLIGHT_COLORS,
  type ArchitectureMapping,
  type ArchitectureTraceEvent,
  type GitRepoSummary,
  type HighlightColorId,
  type Side,
  type TraceEventType,
} from '@cross-lang-review/shared';

interface TraceHistoryPanelProps {
  projectName: string;
  sideALabel: string;
  sideBLabel: string;
  traces: ArchitectureTraceEvent[];
  mappings: ArchitectureMapping[];
  gitB: GitRepoSummary | null;
  onCreateTrace: (payload: Partial<ArchitectureTraceEvent>) => Promise<void>;
  onDeleteTrace: (traceId: string) => Promise<void>;
  onOpenTraceTarget: (opts: {
    mappingId?: string;
    sourcePathA?: string;
    targetPathB?: string;
  }) => void;
}

type FilterGroup = 'all' | 'decisions' | 'mappings' | 'agent' | 'git' | 'comments';

const TYPE_META: Record<
  TraceEventType,
  { label: string; group: FilterGroup }
> = {
  milestone: { label: 'Dấu mốc kiến trúc', group: 'decisions' },
  decision: { label: 'Quyết định ADR', group: 'decisions' },
  mapping_created: { label: 'Tạo ánh xạ A→B', group: 'mappings' },
  mapping_updated: { label: 'Cập nhật ánh xạ', group: 'mappings' },
  mapping_deleted: { label: 'Gỡ ánh xạ', group: 'mappings' },
  agent_reviewed: { label: 'AI Agent Đánh giá', group: 'agent' },
  branch_switched: { label: 'Chuyển Git Branch', group: 'git' },
  comment_added: { label: 'Ghi chú Review', group: 'comments' },
  comment_resolved: { label: 'Đã xử lý Review', group: 'comments' },
};

function renderTypeIcon(type: TraceEventType) {
  switch (type) {
    case 'milestone':
      return <Flag className="h-3.5 w-3.5" />;
    case 'decision':
      return <BookmarkCheck className="h-3.5 w-3.5" />;
    case 'mapping_created':
    case 'mapping_updated':
    case 'mapping_deleted':
      return <Layers className="h-3.5 w-3.5" />;
    case 'agent_reviewed':
      return <Sparkles className="h-3.5 w-3.5" />;
    case 'branch_switched':
      return <GitBranch className="h-3.5 w-3.5" />;
    case 'comment_resolved':
      return <CheckCircle2 className="h-3.5 w-3.5" />;
    default:
      return <MessageSquare className="h-3.5 w-3.5" />;
  }
}

export function TraceHistoryPanel({
  projectName,
  sideALabel,
  sideBLabel,
  traces,
  mappings,
  gitB,
  onCreateTrace,
  onDeleteTrace,
  onOpenTraceTarget,
}: TraceHistoryPanelProps) {
  const [filter, setFilter] = useState<FilterGroup>('all');
  const [query, setQuery] = useState('');

  // Composer state for manual trace milestone / ADR
  const [type, setType] = useState<'decision' | 'milestone'>('decision');
  const [side, setSide] = useState<Side | 'BOTH'>('B');
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [author, setAuthor] = useState('Architect');
  const [sourcePathA, setSourcePathA] = useState('');
  const [targetPathB, setTargetPathB] = useState('');
  const [mappingId, setMappingId] = useState('');
  const [color, setColor] = useState<HighlightColorId>('emerald');
  const [saving, setSaving] = useState(false);

  const filteredTraces = useMemo(() => {
    const q = query.trim().toLowerCase();
    return traces.filter((t) => {
      if (filter !== 'all' && TYPE_META[t.type]?.group !== filter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.detail.toLowerCase().includes(q) ||
        (t.targetPathB ?? '').toLowerCase().includes(q) ||
        (t.sourcePathA ?? '').toLowerCase().includes(q) ||
        (t.gitBranchB ?? '').toLowerCase().includes(q) ||
        t.author.toLowerCase().includes(q)
      );
    });
  }, [traces, filter, query]);

  const counts = useMemo(() => {
    const c = { total: traces.length, decisions: 0, mappings: 0, agent: 0 };
    for (const t of traces) {
      const g = TYPE_META[t.type]?.group;
      if (g === 'decisions') c.decisions += 1;
      else if (g === 'mappings') c.mappings += 1;
      else if (g === 'agent') c.agent += 1;
    }
    return c;
  }, [traces]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !detail.trim()) return;
    setSaving(true);
    try {
      await onCreateTrace({
        type,
        side,
        title: title.trim(),
        detail: detail.trim(),
        author: author.trim() || 'Architect',
        actorRole: 'human',
        color,
        sourcePathA: sourcePathA.trim() || undefined,
        targetPathB: targetPathB.trim() || undefined,
        mappingId: mappingId || undefined,
      });
      setTitle('');
      setDetail('');
      setSourcePathA('');
      setTargetPathB('');
      setMappingId('');
    } finally {
      setSaving(false);
    }
  };

  const handleExportMarkdown = () => {
    const lines = [
      `# Lịch sử Ghi dấu Truy vết Kiến trúc Mới — ${projectName}`,
      '',
      `- **Kiến trúc cũ (A):** ${sideALabel}`,
      `- **Kiến trúc mới (B):** ${sideBLabel}`,
      `- **Nhánh B hiện tại:** ${gitB?.currentBranch || 'N/A'} ${gitB?.recentCommits[0] ? `(${gitB.recentCommits[0].shortHash})` : ''}`,
      `- **Xuất lúc:** ${new Date().toLocaleString('vi-VN')}`,
      '',
      '---',
      '',
      ...traces.map((t, idx) => {
        const meta = TYPE_META[t.type]?.label ?? t.type;
        const pathLine =
          t.sourcePathA || t.targetPathB
            ? `- **Phạm vi:** \`${t.sourcePathA ?? '—'}\` → \`${t.targetPathB ?? '—'}\`\n`
            : '';
        const gitLine =
          t.gitBranchB || t.gitCommitB
            ? `- **Git B:** \`${t.gitBranchB ?? ''}\` ${t.gitCommitB ? `(\`${t.gitCommitB}\`)` : ''}\n`
            : '';
        return `### ${idx + 1}. [${meta}] ${t.title}\n- **Thời gian:** ${new Date(t.createdAt).toLocaleString('vi-VN')} · **Người thực hiện:** ${t.author}\n${pathLine}${gitLine}\n${t.detail}\n`;
      }),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `architecture-trace-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="surface-app animate-view-enter flex h-full min-h-0 flex-col">
      {/* Top Header & Stats */}
      <div className="surface-panel flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <History className="h-4 w-4 text-secondary" />
          <div>
            <h1 className="text-xs font-semibold tracking-tight text-primary">
              Lịch sử Ghi dấu Truy vết Kiến trúc Mới ({sideBLabel})
            </h1>
            <p className="text-[11px] text-secondary">
              Tự động lưu nhật ký quyết định ADR, ánh xạ A → B, chuyển nhánh Git, đánh giá AI Agent và mốc phát hành.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="surface-elevated hidden items-center gap-3 rounded-md border border-hairline px-3 py-1 text-[11px] sm:flex">
            <span className="text-secondary">
              Tổng: <strong className="font-mono text-primary">{counts.total}</strong>
            </span>
            <span className="text-secondary">
              ADR/Mốc: <strong className="font-mono text-primary">{counts.decisions}</strong>
            </span>
            <span className="text-secondary">
              Ánh xạ: <strong className="font-mono text-primary">{counts.mappings}</strong>
            </span>
            <span className="text-secondary">
              AI: <strong className="font-mono text-primary">{counts.agent}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium"
          >
            <Download className="h-3.5 w-3.5" />
            Xuất Markdown
          </button>
        </div>
      </div>

      {/* Main 2-Column Workspace: Timeline (Left) | Record New Trace Checkpoint (Right) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-[var(--border-hairline)] lg:grid-cols-[1fr_360px] lg:divide-x lg:divide-y-0">
        {/* Left: Filter + Chronological Timeline */}
        <section className="flex min-h-0 flex-col">
          <div className="surface-elevated flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-2">
            <div className="flex flex-wrap items-center gap-1 text-[11px]">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'decisions', label: 'Dấu mốc & ADR' },
                  { id: 'mappings', label: 'Ánh xạ A→B' },
                  { id: 'agent', label: 'AI Agent' },
                  { id: 'git', label: 'Git Branch' },
                  { id: 'comments', label: 'Review' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`rounded-md px-2.5 py-1 font-medium transition ${
                    filter === item.id
                      ? 'surface-subtle text-primary'
                      : 'text-secondary hover:text-primary'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="relative min-w-[200px]">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm file, commit, nội dung..."
                className="field-input w-full py-1 pl-8 pr-2.5 text-xs"
              />
            </div>
          </div>

          <div className="custom-scroll flex-1 overflow-y-auto p-4">
            {filteredTraces.length === 0 ? (
              <div className="surface-panel rounded-lg border border-hairline p-8 text-center text-xs text-muted">
                Không có dấu vết truy vết nào khớp với bộ lọc hiện tại.
              </div>
            ) : (
              <div className="relative ml-3 space-y-2.5 border-l border-hairline pl-5">
                {filteredTraces.map((tr, idx) => {
                  const accentHex = tr.color
                    ? HIGHLIGHT_COLORS[tr.color].hex
                    : '#a1a1aa';
                  const meta = TYPE_META[tr.type] ?? {
                    label: tr.type,
                    group: 'decisions',
                  };

                  return (
                    <article
                      key={tr.id}
                      style={{ animationDelay: `${Math.min(idx * 35, 240)}ms` }}
                      className="surface-panel animate-row-in relative rounded-lg border border-hairline p-3.5 text-xs transition hover:border-[var(--border-strong)]"
                    >
                      {/* Timeline Node Dot */}
                      <span
                        className="swatch-preserve absolute -left-[25px] top-4 h-2.5 w-2.5 rounded-full ring-4 ring-[var(--bg-app)]"
                        style={{ backgroundColor: accentHex }}
                      />

                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="surface-subtle inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-primary">
                            {renderTypeIcon(tr.type)}
                            {meta.label}
                          </span>
                          <span className="surface-subtle rounded px-1.5 py-0.5 font-mono text-[10px] text-secondary">
                            {tr.side === 'BOTH' ? 'A → B' : `Bên ${tr.side}`}
                          </span>
                          {tr.score !== undefined && (
                            <span className="surface-elevated rounded border border-hairline px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-primary">
                              {tr.score}/100
                            </span>
                          )}
                          {tr.gitBranchB && (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-muted">
                              <GitBranch className="h-3 w-3" />
                              {tr.gitBranchB}
                              {tr.gitCommitB && (
                                <span className="inline-flex items-center gap-0.5 text-secondary">
                                  <GitCommit className="h-3 w-3" />
                                  {tr.gitCommitB}
                                </span>
                              )}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-[11px] text-muted">
                          <span className="tabular-nums">
                            {new Date(tr.createdAt).toLocaleString('vi-VN')}
                          </span>
                          <button
                            type="button"
                            onClick={() => void onDeleteTrace(tr.id)}
                            aria-label="Xóa dấu vết"
                            className="btn-ghost rounded p-1 hover:text-rose-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <h2 className="mt-2 text-xs font-semibold text-primary">
                        {tr.title}
                      </h2>
                      <p className="mt-1 leading-relaxed text-secondary">
                        {tr.detail}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {(tr.sourcePathA || tr.targetPathB) && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenTraceTarget({
                                  mappingId: tr.mappingId,
                                  sourcePathA: tr.sourcePathA,
                                  targetPathB: tr.targetPathB,
                                })
                              }
                              className="btn-secondary inline-flex items-center gap-1.5 rounded px-2 py-0.5 font-mono text-[10px]"
                              title="Mở đối chiếu vị trí này"
                            >
                              {tr.sourcePathA && (
                                <span className="text-secondary">{tr.sourcePathA}</span>
                              )}
                              {tr.sourcePathA && tr.targetPathB && (
                                <ArrowRight className="h-2.5 w-2.5" style={{ color: accentHex }} />
                              )}
                              {tr.targetPathB && (
                                <span className="text-primary">{tr.targetPathB}</span>
                              )}
                            </button>
                          )}
                        </div>

                        <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                          {tr.actorRole === 'agent' ? (
                            <Bot className="h-3 w-3" />
                          ) : (
                            <User className="h-3 w-3" />
                          )}
                          {tr.author}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Right: Record Manual Architecture Trace Checkpoint */}
        <aside className="surface-panel custom-scroll flex flex-col overflow-y-auto p-4 text-xs">
          <div className="flex items-center gap-2">
            <BookmarkCheck className="h-4 w-4 text-secondary" />
            <h2 className="text-xs font-semibold text-primary">
              Ghi dấu Truy vết Kiến trúc Mới
            </h2>
          </div>
          <p className="mt-1 text-[11px] text-secondary">
            Lưu lại quyết định thiết kế (ADR), xác nhận hoàn tất migrate hoặc mốc kiểm định mới cho Kiến trúc B.
          </p>

          {gitB?.isGitRepo && (
            <div className="surface-elevated mt-3 flex items-center justify-between rounded-md border border-hairline px-2.5 py-1.5 font-mono text-[10px] text-secondary">
              <span className="inline-flex items-center gap-1">
                <GitBranch className="h-3 w-3 text-emerald-400" />
                Snapshot B: <strong className="text-primary">{gitB.currentBranch}</strong>
              </span>
              {gitB.recentCommits[0] && (
                <span className="text-muted">{gitB.recentCommits[0].shortHash}</span>
              )}
            </div>
          )}

          <form onSubmit={handleCreate} className="mt-3 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-medium text-secondary">
                  Loại dấu vết
                </label>
                <select
                  value={type}
                  onChange={(e) =>
                    setType(e.target.value as 'decision' | 'milestone')
                  }
                  className="field-input w-full px-2 py-1.5 text-xs"
                >
                  <option value="decision">Quyết định ADR</option>
                  <option value="milestone">Dấu mốc kiến trúc</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-medium text-secondary">
                  Phạm vi
                </label>
                <select
                  value={side}
                  onChange={(e) => setSide(e.target.value as Side | 'BOTH')}
                  className="field-input w-full px-2 py-1.5 text-xs"
                >
                  <option value="B">Kiến trúc B (Mới)</option>
                  <option value="BOTH">Đối chiếu A → B</option>
                  <option value="A">Kiến trúc A (Cũ)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block font-medium text-secondary">
                Tiêu đề dấu vết *
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: ADR-03: Chốt chuẩn hóa int64 cents cho toàn bộ module Money"
                className="field-input w-full px-2.5 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block font-medium text-secondary">
                Chi tiết & Lý do kiến trúc *
              </label>
              <textarea
                required
                rows={4}
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                placeholder="Ghi rõ thay đổi cấu trúc, lý do chọn giải pháp mới bên B, các lưu ý tương thích ngược với A..."
                className="field-input w-full resize-none p-2.5 text-xs leading-relaxed"
              />
            </div>

            <div>
              <label className="mb-1 block font-medium text-secondary">
                Liên kết Mapping sẵn có (tùy chọn)
              </label>
              <select
                value={mappingId}
                onChange={(e) => {
                  const id = e.target.value;
                  setMappingId(id);
                  const m = mappings.find((x) => x.id === id);
                  if (m) {
                    setSourcePathA(m.sourcesA[0]?.path ?? '');
                    setTargetPathB(m.targetsB[0]?.path ?? '');
                    setColor(m.color);
                  }
                }}
                className="field-input w-full px-2 py-1.5 text-xs"
              >
                <option value="">-- Không chọn --</option>
                {mappings.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-medium text-secondary">
                  Đích Bên B (Mới)
                </label>
                <input
                  value={targetPathB}
                  onChange={(e) => setTargetPathB(e.target.value)}
                  placeholder="pkg/money/calculator.go"
                  className="field-input w-full px-2 py-1.5 font-mono text-[11px]"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-secondary">
                  Nguồn Bên A (Cũ)
                </label>
                <input
                  value={sourcePathA}
                  onChange={(e) => setSourcePathA(e.target.value)}
                  placeholder="utils/PriceHelper.php"
                  className="field-input w-full px-2 py-1.5 font-mono text-[11px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-medium text-secondary">
                  Người ghi dấu
                </label>
                <input
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="field-input w-full px-2 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium text-secondary">
                  Màu đánh dấu
                </label>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(Object.keys(HIGHLIGHT_COLORS) as HighlightColorId[]).map(
                    (cid) => (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => setColor(cid)}
                        title={HIGHLIGHT_COLORS[cid].label}
                        style={{ backgroundColor: HIGHLIGHT_COLORS[cid].hex }}
                        className={`swatch-preserve h-4 w-4 rounded-full transition ${
                          color === cid
                            ? 'ring-2 ring-[var(--text-primary)] ring-offset-2 ring-offset-[var(--bg-panel)]'
                            : 'opacity-65 hover:opacity-100'
                        }`}
                      />
                    )
                  )}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              {saving ? 'Đang lưu dấu vết...' : 'Ghi dấu vào Lịch sử Truy vết'}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
