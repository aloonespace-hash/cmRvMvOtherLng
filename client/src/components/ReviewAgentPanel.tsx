import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  MessageSquare,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import type {
  AgentReviewReport,
  ArchitectureMapping,
  ReviewComment,
  Side,
} from '@cross-lang-review/shared';

interface ReviewAgentPanelProps {
  comments: ReviewComment[];
  agentReviews: AgentReviewReport[];
  activeMapping: ArchitectureMapping | null;
  fileAPath?: string;
  fileBPath?: string;
  defaultCommentSide: Side;
  defaultLineA?: [number, number];
  defaultLineB?: [number, number];
  comparisonDescription: string;
  onComparisonDescriptionChange: (value: string) => void;
  aiProviderLabel: string;
  runningAgent: boolean;
  focusAgentTabSignal?: number;
  onAddComment: (payload: {
    side: Side;
    targetPath: string;
    startLine?: number;
    endLine?: number;
    severity: ReviewComment['severity'];
    author: string;
    body: string;
  }) => Promise<void>;
  onToggleResolve: (comment: ReviewComment) => Promise<void>;
  onReplyComment: (commentId: string, body: string) => Promise<void>;
  onDeleteComment: (commentId: string) => Promise<void>;
  onRunAgent: (opts: {
    focus: 'full' | 'logic' | 'security' | 'architecture';
    publishAsComments: boolean;
  }) => Promise<void>;
  onJumpToFile: (side: Side, path: string) => void;
}

const SEVERITY_BADGE: Record<ReviewComment['severity'], string> = {
  info: 'bg-sky-500/12 text-sky-400 border-sky-500/25',
  suggestion: 'bg-emerald-500/12 text-emerald-400 border-emerald-500/25',
  warning: 'bg-amber-500/12 text-amber-400 border-amber-500/25',
  critical: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
};

export function ReviewAgentPanel({
  comments,
  agentReviews,
  activeMapping,
  fileAPath,
  fileBPath,
  defaultCommentSide,
  defaultLineA,
  defaultLineB,
  comparisonDescription,
  onComparisonDescriptionChange,
  aiProviderLabel,
  runningAgent,
  focusAgentTabSignal,
  onAddComment,
  onToggleResolve,
  onReplyComment,
  onDeleteComment,
  onRunAgent,
  onJumpToFile,
}: ReviewAgentPanelProps) {
  const [tab, setTab] = useState<'comments' | 'agent'>('comments');
  const [sideFilter, setSideFilter] = useState<'ALL' | Side>('ALL');
  const latestReportId = agentReviews[0]?.id;

  useEffect(() => {
    if (runningAgent) setTab('agent');
  }, [runningAgent]);

  useEffect(() => {
    if (focusAgentTabSignal && focusAgentTabSignal > 0) {
      setTab('agent');
    }
  }, [focusAgentTabSignal]);

  useEffect(() => {
    if (latestReportId && comparisonDescription.trim()) {
      setTab('agent');
    }
  }, [latestReportId, comparisonDescription]);

  const [cmtSide, setCmtSide] = useState<Side>(defaultCommentSide);
  const [cmtAuthor, setCmtAuthor] = useState('Reviewer');
  const [cmtSeverity, setCmtSeverity] =
    useState<ReviewComment['severity']>('suggestion');
  const [cmtBody, setCmtBody] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const [agentFocus, setAgentFocus] = useState<
    'full' | 'logic' | 'security' | 'architecture'
  >('full');
  const [publishComments, setPublishComments] = useState(true);

  const filteredComments = useMemo(() => {
    return comments.filter((c) => {
      if (sideFilter !== 'ALL' && c.side !== sideFilter) return false;
      return true;
    });
  }, [comments, sideFilter]);

  const activeReport = useMemo(() => {
    if (activeMapping) {
      const match = agentReviews.find((r) => r.mappingId === activeMapping.id);
      if (match) return match;
    }
    return agentReviews[0] ?? null;
  }, [agentReviews, activeMapping]);

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmtBody.trim()) return;
    const targetPath =
      (cmtSide === 'A' ? fileAPath : fileBPath) ||
      (cmtSide === 'A'
        ? activeMapping?.sourcesA[0]?.path
        : activeMapping?.targetsB[0]?.path) ||
      '/';
    const range = cmtSide === 'A' ? defaultLineA : defaultLineB;
    await onAddComment({
      side: cmtSide,
      targetPath,
      startLine: range?.[0],
      endLine: range?.[1],
      severity: cmtSeverity,
      author: cmtAuthor,
      body: cmtBody,
    });
    setCmtBody('');
  };

  return (
    <section className="surface-panel flex h-full flex-col border-t border-hairline">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-3 py-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab('comments')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              tab === 'comments'
                ? 'surface-subtle text-primary'
                : 'text-secondary hover:text-primary'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Bình luận 2 bên
            <span className="font-mono text-[11px] tabular-nums text-muted">
              {comments.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab('agent')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
              tab === 'agent'
                ? 'surface-subtle text-primary'
                : 'text-secondary hover:text-primary'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Review Agent
            <span className="font-mono text-[11px] tabular-nums text-muted">
              {agentReviews.length}
            </span>
          </button>
        </div>

        {tab === 'comments' ? (
          <div className="surface-app flex items-center gap-0.5 rounded-md border border-hairline p-0.5 text-[11px]">
            {(['ALL', 'A', 'B'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setSideFilter(f)}
                className={`rounded px-2 py-0.5 font-medium transition ${
                  sideFilter === f
                    ? 'surface-subtle text-primary'
                    : 'text-muted hover:text-primary'
                }`}
              >
                {f === 'ALL' ? 'Cả A & B' : f === 'A' ? 'Bên A' : 'Bên B'}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="surface-subtle rounded px-2 py-0.5 text-[11px] text-secondary">
              {aiProviderLabel}
            </span>
            <select
              value={agentFocus}
              onChange={(e) =>
                setAgentFocus(
                  e.target.value as 'full' | 'logic' | 'security' | 'architecture'
                )
              }
              aria-label="Trọng tâm đánh giá AI Agent"
              className="field-input px-2 py-0.5 text-xs"
            >
              <option value="full">Toàn diện</option>
              <option value="logic">Logic & Edge-case</option>
              <option value="security">Bảo mật & Lỗi</option>
              <option value="architecture">Kiến trúc</option>
            </select>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-secondary">
              <input
                type="checkbox"
                checked={publishComments}
                onChange={(e) => setPublishComments(e.target.checked)}
              />
              Lưu thành comment
            </label>
            <button
              type="button"
              disabled={runningAgent}
              onClick={() =>
                void onRunAgent({
                  focus: agentFocus,
                  publishAsComments: publishComments,
                })
              }
              className="btn-primary inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium"
            >
              <Bot className="h-3.5 w-3.5" />
              {runningAgent ? 'Đang phân tích...' : 'Chạy Agent'}
            </button>
          </div>
        )}
      </div>

      {tab === 'comments' ? (
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-[var(--border-hairline)] lg:grid-cols-[1fr_320px] lg:divide-x lg:divide-y-0">
          <div className="custom-scroll overflow-y-auto p-3 space-y-2">
            {filteredComments.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">
                Chưa có bình luận nào.
              </p>
            ) : (
              filteredComments.map((c) => (
                <div
                  key={c.id}
                  className={`surface-editor rounded-lg border border-hairline p-2.5 text-xs ${
                    c.status === 'resolved' ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{
                          backgroundColor:
                            c.side === 'A' ? 'var(--side-a-soft)' : 'var(--side-b-soft)',
                          color: c.side === 'A' ? 'var(--side-a)' : 'var(--side-b)',
                        }}
                      >
                        Bên {c.side}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] ${SEVERITY_BADGE[c.severity]}`}
                      >
                        {c.role === 'agent' ? (
                          <Bot className="h-2.5 w-2.5" />
                        ) : (
                          <User className="h-2.5 w-2.5" />
                        )}
                        {c.author}
                      </span>
                      <button
                        type="button"
                        onClick={() => onJumpToFile(c.side, c.targetPath)}
                        className="font-mono text-[11px] text-secondary hover:text-primary hover:underline"
                      >
                        {c.targetPath}
                        {c.startLine
                          ? `:${c.startLine}${c.endLine && c.endLine !== c.startLine ? `-${c.endLine}` : ''}`
                          : ''}
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void onToggleResolve(c)}
                        className="btn-ghost inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px]"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {c.status === 'resolved' ? 'Đã xong' : 'Resolve'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteComment(c.id)}
                        aria-label="Xóa bình luận"
                        className="btn-ghost rounded p-1 hover:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  <p className="mt-1.5 leading-relaxed text-primary">{c.body}</p>

                  {c.replies.length > 0 && (
                    <div className="mt-2 space-y-1 border-l border-hairline pl-2.5">
                      {c.replies.map((r) => (
                        <div key={r.id} className="text-[11px] text-secondary">
                          <span className="font-medium text-primary">{r.author}: </span>
                          {r.body}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mt-2 flex items-center gap-1.5">
                    <input
                      type="text"
                      value={replyDrafts[c.id] ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [c.id]: e.target.value,
                        }))
                      }
                      placeholder="Phản hồi..."
                      className="field-input flex-1 px-2 py-1 text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const text = replyDrafts[c.id]?.trim();
                        if (!text) return;
                        await onReplyComment(c.id, text);
                        setReplyDrafts((prev) => ({ ...prev, [c.id]: '' }));
                      }}
                      className="btn-secondary rounded px-2 py-1 text-[11px]"
                    >
                      Gửi
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleSubmitComment}
            className="surface-elevated flex flex-col gap-2 p-3 text-xs"
          >
            <div className="font-medium text-primary">Thêm Comment Review</div>
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={cmtSide}
                onChange={(e) => setCmtSide(e.target.value as Side)}
                aria-label="Chọn bên gắn bình luận"
                className="field-input px-2 py-1 text-xs"
              >
                <option value="A">Bên A (Cũ)</option>
                <option value="B">Bên B (Mới)</option>
              </select>
              <select
                value={cmtSeverity}
                onChange={(e) =>
                  setCmtSeverity(e.target.value as ReviewComment['severity'])
                }
                aria-label="Mức độ"
                className="field-input px-2 py-1 text-xs"
              >
                <option value="info">Info</option>
                <option value="suggestion">Suggestion</option>
                <option value="warning">Warning</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <input
              type="text"
              value={cmtAuthor}
              onChange={(e) => setCmtAuthor(e.target.value)}
              placeholder="Tên người review"
              className="field-input px-2 py-1 text-xs"
            />
            <div className="surface-panel truncate rounded border border-hairline px-2 py-1 font-mono text-[10px] text-muted">
              {(cmtSide === 'A' ? fileAPath : fileBPath) || '(chọn file)'}
              {cmtSide === 'A' && defaultLineA
                ? ` · L${defaultLineA[0]}-${defaultLineA[1]}`
                : cmtSide === 'B' && defaultLineB
                  ? ` · L${defaultLineB[0]}-${defaultLineB[1]}`
                  : ''}
            </div>
            <textarea
              rows={2}
              value={cmtBody}
              onChange={(e) => setCmtBody(e.target.value)}
              placeholder="Nhập ghi chú đối chiếu..."
              className="field-input flex-1 resize-none p-2 text-xs"
            />
            <button
              type="submit"
              className="btn-primary inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium"
            >
              <Send className="h-3.5 w-3.5" />
              Gửi bình luận
            </button>
          </form>
        </div>
      ) : (
        <div className="custom-scroll min-h-0 flex-1 overflow-y-auto p-3 space-y-3">
          {/* Custom Comparison Description Input for Content Evaluation */}
          <div className="surface-elevated rounded-lg border border-hairline p-2.5 text-xs">
            <label
              htmlFor="agent-compare-description"
              className="mb-1 block text-[11px] font-medium text-secondary"
            >
              Mô tả nội dung cần đối chiếu giữa A & B (AI Agent sẽ kiểm tra theo mô tả này):
            </label>
            <input
              id="agent-compare-description"
              type="text"
              value={comparisonDescription}
              onChange={(e) => onComparisonDescriptionChange(e.target.value)}
              placeholder="VD: Kiểm tra mã FLASH50, công thức VAT, xử lý lỗi 404/409 và transaction rollback..."
              className="field-input w-full px-2.5 py-1.5 text-xs"
            />
          </div>

          {!activeReport ? (
            <div className="py-6 text-center text-xs text-muted">
              Chưa có báo cáo từ AI Agent. Nhập mô tả (nếu cần) rồi nhấn{' '}
              <strong className="text-primary">Chạy Agent</strong> để phân tích cặp A ↔ B.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="surface-editor flex flex-wrap items-center justify-between gap-3 rounded-lg border border-hairline p-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-violet-400" />
                    <span className="text-xs font-semibold text-primary">
                      {activeReport.provider.toUpperCase()} · {activeReport.model}
                    </span>
                    <span className="surface-subtle rounded px-1.5 py-0.5 font-mono text-[10px] text-secondary">
                      {activeReport.fileA ?? 'A'} ↔ {activeReport.fileB ?? 'B'}
                    </span>
                  </div>
                  {activeReport.comparisonDescription && (
                    <div className="mt-1 rounded bg-indigo-500/10 px-2 py-1 text-[11px] text-indigo-300">
                      <span className="font-semibold">Tiêu chí so sánh: </span>
                      {activeReport.comparisonDescription}
                    </div>
                  )}
                  <p className="mt-1 text-xs text-secondary">
                    {activeReport.executiveSummary}
                  </p>
                </div>
                <div className="surface-panel rounded-lg border border-hairline px-3 py-1.5 text-right">
                  <div className="text-[10px] uppercase tracking-wider text-muted">
                    Tương đương
                  </div>
                  <div
                    className={`font-mono text-base font-bold tabular-nums ${
                      activeReport.equivalenceScore >= 85
                        ? 'text-emerald-400'
                        : activeReport.equivalenceScore >= 65
                          ? 'text-amber-400'
                          : 'text-rose-400'
                    }`}
                  >
                    {activeReport.equivalenceScore}/100
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <div className="surface-editor rounded-lg border border-hairline p-2.5">
                  <div
                    className="mb-2 flex items-center gap-1.5 text-xs font-semibold"
                    style={{ color: 'var(--side-a)' }}
                  >
                    <AlertCircle className="h-3.5 w-3.5" />
                    Nhận xét Bên A ({activeReport.findingsA.length})
                  </div>
                  <div className="space-y-2">
                    {activeReport.findingsA.map((f) => (
                      <div
                        key={f.id}
                        className="surface-panel rounded-md border border-hairline p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-primary">{f.title}</span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] uppercase ${SEVERITY_BADGE[f.severity]}`}
                          >
                            {f.severity}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-secondary">
                          {f.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="surface-editor rounded-lg border border-hairline p-2.5">
                  <div
                    className="mb-2 flex items-center gap-1.5 text-xs font-semibold"
                    style={{ color: 'var(--side-b)' }}
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Nhận xét Bên B ({activeReport.findingsB.length})
                  </div>
                  <div className="space-y-2">
                    {activeReport.findingsB.map((f) => (
                      <div
                        key={f.id}
                        className="surface-panel rounded-md border border-hairline p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-primary">{f.title}</span>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] uppercase ${SEVERITY_BADGE[f.severity]}`}
                          >
                            {f.severity}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-secondary">
                          {f.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
