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
      title: 'Chuyển đổi luồng xử lý',
      description: 'Mô tả cách logic bên A được tổ chức lại sang kiến trúc B.',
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
            `Mục ${pathA} bên A được ánh xạ sang ${pathB} bên B.`,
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
      title="Tạo Liên kết & Highlight A → B"
      subtitle="Gắn màu highlight cho thư mục, file hoặc khối dòng code và khai báo flow dẫn chứng."
    >
      <form onSubmit={handleSave} className="space-y-3.5 text-xs">
        <div>
          <label className="mb-1 block font-medium text-secondary">
            Tiêu đề Mapping *
          </label>
          <input
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="VD: Chuyển hàm hủy đơn OrderController::cancelOrder → OrderService.CancelOrder"
            className="field-input w-full px-3 py-2"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block font-medium text-secondary">
              Cấp độ Highlight
            </label>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as MappingLevel)}
              className="field-input w-full px-2.5 py-2"
            >
              <option value="code">Khối Code (Line range)</option>
              <option value="file">Cấp File</option>
              <option value="folder">Cấp Thư mục</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium text-secondary">
              Trạng thái
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as MappingStatus)}
              className="field-input w-full px-2.5 py-2"
            >
              <option value="mapped">Đã chuyển đổi</option>
              <option value="partial">Chuyển đổi 1 phần</option>
              <option value="review_needed">Cần Review</option>
              <option value="deprecated">Đã loại bỏ</option>
              <option value="new">Mới hoàn toàn</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium text-secondary">
              Màu Highlight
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
              Nguồn bên A (Cũ) *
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
                  placeholder="Từ dòng"
                  className="field-input px-2 py-1"
                />
                <input
                  type="number"
                  min={1}
                  value={endA}
                  onChange={(e) => setEndA(e.target.value)}
                  placeholder="Đến dòng"
                  className="field-input px-2 py-1"
                />
              </div>
            )}
          </div>

          <div className="surface-elevated space-y-2 rounded-lg border border-hairline p-3">
            <div className="font-semibold" style={{ color: 'var(--side-b)' }}>
              Đích bên B (Mới) *{' '}
              <span className="font-normal text-muted">(phẩy nếu 1→N)</span>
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
                  placeholder="Từ dòng"
                  className="field-input px-2 py-1"
                />
                <input
                  type="number"
                  min={1}
                  value={endB}
                  onChange={(e) => setEndB(e.target.value)}
                  placeholder="Đến dòng"
                  className="field-input px-2 py-1"
                />
              </div>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1 block font-medium text-secondary">
            Thông báo khi chọn A → B
          </label>
          <input
            value={notificationMessage}
            onChange={(e) => setNotificationMessage(e.target.value)}
            placeholder="VD: Logic này đã được tách sang Go Service + Handler..."
            className="field-input w-full px-3 py-2"
          />
        </div>

        <div>
          <label className="mb-1 block font-medium text-secondary">
            Tóm tắt kiến trúc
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
              Các bước Flow dẫn chứng (A → B)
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
              <Plus className="h-3 w-3" /> Thêm bước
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
                placeholder={`Bước ${idx + 1}: Tiêu đề biến đổi`}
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
                  <option value="split">Phân tách (Split 1→N)</option>
                  <option value="extract_layer">Tách tầng (Extract Layer)</option>
                  <option value="pattern_shift">Đổi mẫu (Pattern Shift)</option>
                  <option value="rewrite">Viết lại ngôn ngữ</option>
                  <option value="merge">Gộp (Merge N→1)</option>
                  <option value="deprecate">Loại bỏ</option>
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
                placeholder="Giải thích chi tiết cách chuyển đổi..."
                className="field-input sm:col-span-2 px-2 py-1"
              />
            </div>
          ))}
        </div>

        {/* Send to AI Agent Evaluation Box */}
        <div className="surface-elevated space-y-2.5 rounded-lg border border-hairline p-3">
          <label className="flex cursor-pointer items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
              <Bot className="h-3.5 w-3.5 text-violet-400" />
              Gửi Mapping này cho AI Agent đánh giá & trả báo cáo ngay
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
                    Trọng tâm Agent đánh giá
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
                    <option value="full">Đánh giá toàn diện (Logic + Bảo mật + Kiến trúc)</option>
                    <option value="logic">Tương đương Logic & Edge-case</option>
                    <option value="security">Bảo mật & Xử lý lỗi</option>
                    <option value="architecture">Kiến trúc & Clean Code</option>
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-secondary">
                    <input
                      type="checkbox"
                      checked={publishAsComments}
                      onChange={(e) => setPublishAsComments(e.target.checked)}
                    />
                    Tự động gắn kết quả thành Comment vào A & B
                  </label>
                </div>
              </div>
              <input
                value={agentDescription}
                onChange={(e) => setAgentDescription(e.target.value)}
                placeholder="Câu hỏi / yêu cầu kiểm tra gửi Agent (VD: Kiểm tra giúp công thức chiết khấu và mã lỗi HTTP có khớp không...)"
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
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 font-medium"
          >
            {sendToAgent && <Sparkles className="h-3.5 w-3.5" />}
            {saving
              ? sendToAgent
                ? 'Đang lưu & gửi Agent đánh giá...'
                : 'Đang lưu...'
              : sendToAgent
                ? 'Lưu & Gửi Agent đánh giá'
                : 'Lưu Mapping'}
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

  // Inline local directory picker state (works for both Side A and Side B)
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
      setError(err instanceof Error ? err.message : 'Không thể đọc thư mục');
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
          ? 'Chọn thư mục Kiến trúc A (Cũ)'
          : 'Chọn thư mục Kiến trúc B (Mới)'
      );
      if (res.path) {
        if (side === 'A') setSideAPath(res.path);
        else setSideBPath(res.path);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể mở hộp thoại OS, hãy dùng nút Chọn vị trí bên cạnh.'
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
      setError(err instanceof Error ? err.message : 'Không thể tạo dự án');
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
      title="Mở cặp thư mục Local mới (A ↔ B)"
      subtitle="Chọn trực tiếp vị trí 2 thư mục trên máy của bạn. Nếu có sẵn .git, công cụ Git & chọn branch sẽ tự kích hoạt."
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
              Tên dự án *
            </label>
            <input
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="VD: Core Billing Java → Go Migration"
              className="field-input w-full px-3 py-1.5"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium text-secondary">Mô tả</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Phạm vi chuyển đổi..."
              className="field-input w-full px-3 py-1.5"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="surface-elevated space-y-2 rounded-lg border border-hairline p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold" style={{ color: 'var(--side-a)' }}>
                Kiến trúc A (Cũ)
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => openInlineBrowser('A')}
                  className="btn-secondary inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px]"
                >
                  <FolderOpen className="h-3 w-3" />
                  Chọn vị trí
                </button>
                <button
                  type="button"
                  disabled={pickingOsFor !== null}
                  onClick={() => void handleNativeOsPick('A')}
                  title="Mở hộp thoại chọn thư mục Windows"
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
                placeholder="Nhãn A"
                className="field-input w-full px-2 py-1.5"
              />
              <input
                value={sideALanguage}
                onChange={(e) => setSideALanguage(e.target.value)}
                placeholder="Ngôn ngữ (PHP, Java...)"
                className="field-input w-full px-2 py-1.5"
              />
            </div>
            <input
              required
              value={sideAPath}
              onChange={(e) => setSideAPath(e.target.value)}
              placeholder="Đường dẫn thư mục A (bấm Chọn vị trí hoặc dán đường dẫn)"
              className="field-input w-full px-2.5 py-1.5 font-mono text-[11px]"
            />
          </div>

          <div className="surface-elevated space-y-2 rounded-lg border border-hairline p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold" style={{ color: 'var(--side-b)' }}>
                Kiến trúc B (Mới)
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => openInlineBrowser('B')}
                  className="btn-secondary inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px]"
                >
                  <FolderOpen className="h-3 w-3" />
                  Chọn vị trí
                </button>
                <button
                  type="button"
                  disabled={pickingOsFor !== null}
                  onClick={() => void handleNativeOsPick('B')}
                  title="Mở hộp thoại chọn thư mục Windows"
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
                placeholder="Nhãn B"
                className="field-input w-full px-2 py-1.5"
              />
              <input
                value={sideBLanguage}
                onChange={(e) => setSideBLanguage(e.target.value)}
                placeholder="Ngôn ngữ (Go, TS...)"
                className="field-input w-full px-2 py-1.5"
              />
            </div>
            <input
              required
              value={sideBPath}
              onChange={(e) => setSideBPath(e.target.value)}
              placeholder="Đường dẫn thư mục B (bấm Chọn vị trí hoặc dán đường dẫn)"
              className="field-input w-full px-2.5 py-1.5 font-mono text-[11px]"
            />
          </div>
        </div>

        {/* Inline Local Directory Location Picker */}
        {browsingFor && (
          <div className="surface-editor rounded-lg border border-[var(--border-strong)] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HardDrive className="h-3.5 w-3.5 text-secondary" />
                <span className="font-semibold text-primary">
                  Chọn vị trí thư mục cho Bên {browsingFor}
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
                    Chọn thư mục này
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setBrowsingFor(null)}
                  className="btn-ghost rounded px-2 py-1 text-[11px]"
                >
                  Đóng
                </button>
              </div>
            </div>

            {browseData && (
              <>
                {/* Quick Drive / Shortcut Pills */}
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

                {/* Current path + Go Up button */}
                <div className="surface-panel flex items-center gap-2 rounded border border-hairline px-2 py-1">
                  <button
                    type="button"
                    disabled={!browseData.parentPath || loadingBrowse}
                    onClick={() =>
                      browseData.parentPath && void loadDirectory(browseData.parentPath)
                    }
                    className="btn-ghost inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] disabled:opacity-40"
                    title="Lên thư mục cha"
                  >
                    <ArrowUp className="h-3 w-3" />
                    Lên
                  </button>
                  <span className="truncate font-mono text-[11px] text-primary">
                    {browseData.currentPath}
                  </span>
                </div>

                {/* Subdirectories list */}
                <div className="custom-scroll max-h-44 space-y-1 overflow-y-auto pr-1">
                  {loadingBrowse ? (
                    <div className="py-4 text-center text-[11px] text-muted">
                      Đang tải danh sách thư mục...
                    </div>
                  ) : browseData.entries.length === 0 ? (
                    <div className="py-4 text-center text-[11px] text-muted">
                      Không có thư mục con. Bấm &ldquo;Chọn thư mục này&rdquo; ở trên để chọn vị trí hiện tại.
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
                          Chọn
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
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary rounded-md px-4 py-1.5 font-medium"
          >
            {saving ? 'Đang kết nối...' : 'Tạo Workspace'}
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
      title="Cấu hình AI Review Agent"
      subtitle="Hỗ trợ Mock Smart Agent (chạy offline) hoặc kết nối trực tiếp Google Gemini / OpenAI."
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div>
          <label className="mb-1.5 block font-medium text-secondary">
            Chế độ AI Agent
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'mock', label: 'Mock Offline', desc: 'Heuristic tức thì' },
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
                  (Đã lưu — để trống nếu giữ nguyên)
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
                  (Đã lưu — để trống nếu giữ nguyên)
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
            Đóng
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary rounded-md px-4 py-1.5 font-medium"
          >
            {saving ? 'Đang lưu...' : 'Lưu cấu hình'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
