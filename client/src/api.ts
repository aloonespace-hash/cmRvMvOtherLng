import type {
  AIProviderSettings,
  AgentReviewReport,
  ArchitectureMapping,
  ArchitectureTraceEvent,
  DirectoryBrowseResult,
  FileTreeNode,
  GitCommitInfo,
  GitRepoSummary,
  ProjectConfig,
  ProjectWorkspaceData,
  ReviewComment,
  Side,
} from '@cross-lang-review/shared';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export interface AISettingsResponse {
  provider: AIProviderSettings['provider'];
  geminiModel: string;
  openaiModel: string;
  hasGeminiKey: boolean;
  hasOpenaiKey: boolean;
}

export const api = {
  browseDirectories: (dirPath?: string) =>
    request<DirectoryBrowseResult>(
      `/api/fs/browse${dirPath ? `?path=${encodeURIComponent(dirPath)}` : ''}`
    ),

  pickNativeFolder: (title?: string) =>
    request<{ path: string | null; cancelled: boolean }>('/api/fs/pick-folder', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),

  listProjects: () => request<ProjectConfig[]>('/api/projects'),

  createProject: (payload: Partial<ProjectConfig>) =>
    request<ProjectConfig>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteProject: (id: string) =>
    request<{ deleted: string }>(`/api/projects/${id}`, { method: 'DELETE' }),

  getWorkspace: (id: string) =>
    request<ProjectWorkspaceData>(`/api/projects/${id}/workspace`),

  getTree: (id: string, side: Side) =>
    request<{ side: Side; rootPath: string; tree: FileTreeNode[] }>(
      `/api/projects/${id}/tree/${side}`
    ),

  getFile: (id: string, side: Side, filePath: string) =>
    request<{ path: string; content: string; language: string; lineCount: number }>(
      `/api/projects/${id}/file/${side}?path=${encodeURIComponent(filePath)}`
    ),

  createMapping: (id: string, payload: Partial<ArchitectureMapping>) =>
    request<ArchitectureMapping>(`/api/projects/${id}/mappings`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateMapping: (
    id: string,
    mappingId: string,
    payload: Partial<ArchitectureMapping>
  ) =>
    request<ArchitectureMapping>(`/api/projects/${id}/mappings/${mappingId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteMapping: (id: string, mappingId: string) =>
    request<{ deleted: string }>(`/api/projects/${id}/mappings/${mappingId}`, {
      method: 'DELETE',
    }),

  createComment: (id: string, payload: Partial<ReviewComment>) =>
    request<ReviewComment>(`/api/projects/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateComment: (
    id: string,
    commentId: string,
    payload: { status?: 'open' | 'resolved'; body?: string }
  ) =>
    request<ReviewComment>(`/api/projects/${id}/comments/${commentId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  replyComment: (
    id: string,
    commentId: string,
    payload: { author: string; body: string }
  ) =>
    request<ReviewComment>(`/api/projects/${id}/comments/${commentId}/replies`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteComment: (id: string, commentId: string) =>
    request<{ deleted: string }>(`/api/projects/${id}/comments/${commentId}`, {
      method: 'DELETE',
    }),

  getGitSummary: (id: string, side: Side) =>
    request<GitRepoSummary>(`/api/projects/${id}/git/${side}/summary`),

  getGitDiff: (id: string, side: Side, opts?: { path?: string; commit?: string }) => {
    const params = new URLSearchParams();
    if (opts?.path) params.set('path', opts.path);
    if (opts?.commit) params.set('commit', opts.commit);
    return request<{ diff: string; title: string }>(
      `/api/projects/${id}/git/${side}/diff?${params.toString()}`
    );
  },

  getGitFileLog: (id: string, side: Side, filePath: string) =>
    request<{ commits: GitCommitInfo[] }>(
      `/api/projects/${id}/git/${side}/file-log?path=${encodeURIComponent(filePath)}`
    ),

  checkoutGitBranch: (id: string, side: Side, branch: string) =>
    request<{ currentBranch: string }>(`/api/projects/${id}/git/${side}/checkout`, {
      method: 'POST',
      body: JSON.stringify({ branch }),
    }),

  getAISettings: () => request<AISettingsResponse>('/api/settings/ai'),

  updateAISettings: (payload: Partial<AIProviderSettings>) =>
    request<AISettingsResponse>('/api/settings/ai', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  runAgentReview: (
    id: string,
    payload: {
      mappingId?: string;
      fileA?: string;
      fileB?: string;
      comparisonDescription?: string;
      focus: 'full' | 'logic' | 'security' | 'architecture';
      publishAsComments: boolean;
    }
  ) =>
    request<AgentReviewReport>(`/api/projects/${id}/agent-review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createTrace: (id: string, payload: Partial<ArchitectureTraceEvent>) =>
    request<ArchitectureTraceEvent>(`/api/projects/${id}/traces`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteTrace: (id: string, traceId: string) =>
    request<{ deleted: string }>(`/api/projects/${id}/traces/${traceId}`, {
      method: 'DELETE',
    }),
};
