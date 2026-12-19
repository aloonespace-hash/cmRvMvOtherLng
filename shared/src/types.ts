export type Side = 'A' | 'B';

export type NodeKind = 'folder' | 'file';

export type MappingLevel = 'folder' | 'file' | 'code';

export type MappingStatus =
  | 'mapped'
  | 'partial'
  | 'review_needed'
  | 'deprecated'
  | 'new';

export type HighlightColorId =
  | 'blue'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'violet'
  | 'cyan'
  | 'orange'
  | 'lime';

export interface HighlightColorToken {
  id: HighlightColorId;
  label: string;
  hex: string;
  bgSoft: string;
  border: string;
}

export const HIGHLIGHT_COLORS: Record<HighlightColorId, HighlightColorToken> = {
  blue: {
    id: 'blue',
    label: 'Auth & Security',
    hex: '#3b82f6',
    bgSoft: 'rgba(59, 130, 246, 0.16)',
    border: 'rgba(59, 130, 246, 0.55)',
  },
  emerald: {
    id: 'emerald',
    label: 'Domain & Business',
    hex: '#10b981',
    bgSoft: 'rgba(16, 185, 129, 0.16)',
    border: 'rgba(16, 185, 129, 0.55)',
  },
  amber: {
    id: 'amber',
    label: 'Data & Repository',
    hex: '#f59e0b',
    bgSoft: 'rgba(245, 158, 11, 0.16)',
    border: 'rgba(245, 158, 11, 0.55)',
  },
  rose: {
    id: 'rose',
    label: 'Error / Edge Case',
    hex: '#f43f5e',
    bgSoft: 'rgba(244, 63, 94, 0.16)',
    border: 'rgba(244, 63, 94, 0.55)',
  },
  violet: {
    id: 'violet',
    label: 'Routing & Middleware',
    hex: '#8b5cf6',
    bgSoft: 'rgba(139, 92, 246, 0.16)',
    border: 'rgba(139, 92, 246, 0.55)',
  },
  cyan: {
    id: 'cyan',
    label: 'DTO & Contract',
    hex: '#06b6d4',
    bgSoft: 'rgba(6, 182, 212, 0.16)',
    border: 'rgba(6, 182, 212, 0.55)',
  },
  orange: {
    id: 'orange',
    label: 'Config & Infra',
    hex: '#f97316',
    bgSoft: 'rgba(249, 115, 22, 0.16)',
    border: 'rgba(249, 115, 22, 0.55)',
  },
  lime: {
    id: 'lime',
    label: 'Utility & Helpers',
    hex: '#84cc16',
    bgSoft: 'rgba(132, 204, 22, 0.16)',
    border: 'rgba(132, 204, 22, 0.55)',
  },
};

export interface FileTreeNode {
  name: string;
  /** Relative POSIX path from project root (e.g. "src/controllers/OrderController.php") */
  path: string;
  kind: NodeKind;
  extension?: string;
  language?: string;
  children?: FileTreeNode[];
}

export interface TargetRef {
  path: string;
  kind: NodeKind;
  startLine?: number;
  endLine?: number;
  symbolName?: string;
  note?: string;
}

export interface FlowStep {
  id: string;
  order: number;
  title: string;
  description: string;
  transformationType:
    | 'split'
    | 'merge'
    | 'rewrite'
    | 'pattern_shift'
    | 'extract_layer'
    | 'deprecate';
  fromLabel: string;
  toLabel: string;
}

export type SymbolKind = 'method' | 'object' | 'variable';

export interface SymbolRangeRef {
  path: string;
  line: number;
  endLine?: number;
  /** Exact token text to locate inline column range automatically */
  identifier: string;
  note?: string;
}

export interface SymbolHighlightLink {
  id: string;
  kind: SymbolKind;
  label: string;
  color: HighlightColorId;
  note?: string;
  sourceA: SymbolRangeRef;
  targetsB: SymbolRangeRef[];
}

export interface ArchitectureMapping {
  id: string;
  title: string;
  summary: string;
  level: MappingLevel;
  status: MappingStatus;
  color: HighlightColorId;
  /** Notification text shown when user clicks A and jumps to B */
  notificationMessage: string;
  sourcesA: TargetRef[];
  targetsB: TargetRef[];
  flowSteps: FlowStep[];
  /** Granular highlights by Method, Object/Struct/DTO, and Variable */
  symbolLinks?: SymbolHighlightLink[];
  createdAt: string;
  updatedAt: string;
}

export interface ReviewCommentReply {
  id: string;
  author: string;
  body: string;
  createdAt: string;
}

export interface ReviewComment {
  id: string;
  side: Side;
  targetPath: string;
  targetKind: NodeKind;
  startLine?: number;
  endLine?: number;
  mappingId?: string;
  author: string;
  role: 'human' | 'agent';
  severity: 'info' | 'suggestion' | 'warning' | 'critical';
  status: 'open' | 'resolved';
  body: string;
  replies: ReviewCommentReply[];
  createdAt: string;
}

export interface AgentFinding {
  id: string;
  side: Side | 'BOTH';
  severity: 'info' | 'suggestion' | 'warning' | 'critical';
  category: 'logic' | 'architecture' | 'error_handling' | 'security' | 'performance';
  title: string;
  detail: string;
  path?: string;
  lineRange?: [number, number];
}

export interface AgentReviewReport {
  id: string;
  mappingId?: string;
  fileA?: string;
  fileB?: string;
  comparisonDescription?: string;
  provider: 'gemini' | 'openai' | 'mock';
  model: string;
  focus: 'full' | 'logic' | 'security' | 'architecture';
  equivalenceScore: number;
  verdict: 'equivalent' | 'minor_gaps' | 'major_divergence';
  executiveSummary: string;
  migrationFlowProof: string[];
  findingsA: AgentFinding[];
  findingsB: AgentFinding[];
  createdAt: string;
}

export interface DirectoryEntryInfo {
  name: string;
  path: string;
  hasGit: boolean;
}

export interface DirectoryBrowseResult {
  currentPath: string;
  parentPath: string | null;
  quickPaths: Array<{ label: string; path: string }>;
  entries: DirectoryEntryInfo[];
}

export interface ProjectConfig {
  id: string;
  name: string;
  description: string;
  sideALabel: string;
  sideALanguage: string;
  sideAPath: string;
  sideBLabel: string;
  sideBLanguage: string;
  sideBPath: string;
  createdAt: string;
  updatedAt: string;
}

export type TraceEventType =
  | 'milestone'
  | 'decision'
  | 'mapping_created'
  | 'mapping_updated'
  | 'mapping_deleted'
  | 'agent_reviewed'
  | 'branch_switched'
  | 'comment_added'
  | 'comment_resolved';

export interface ArchitectureTraceEvent {
  id: string;
  type: TraceEventType;
  side: Side | 'BOTH';
  title: string;
  detail: string;
  author: string;
  actorRole: 'human' | 'agent' | 'system';
  color?: HighlightColorId;
  targetPathB?: string;
  sourcePathA?: string;
  mappingId?: string;
  gitBranchB?: string;
  gitCommitB?: string;
  score?: number;
  createdAt: string;
}

export interface ProjectWorkspaceData {
  project: ProjectConfig;
  mappings: ArchitectureMapping[];
  comments: ReviewComment[];
  agentReviews: AgentReviewReport[];
  traceHistory: ArchitectureTraceEvent[];
}

export interface GitFileStatus {
  path: string;
  index: string;
  workingDir: string;
}

export interface GitCommitInfo {
  hash: string;
  shortHash: string;
  date: string;
  message: string;
  authorName: string;
  authorEmail: string;
}

export interface GitRepoSummary {
  isGitRepo: boolean;
  currentBranch: string;
  branches: string[];
  ahead: number;
  behind: number;
  modifiedFiles: GitFileStatus[];
  recentCommits: GitCommitInfo[];
  error?: string;
}

export interface AIProviderSettings {
  provider: 'mock' | 'gemini' | 'openai';
  geminiApiKey?: string;
  geminiModel: string;
  openaiApiKey?: string;
  openaiModel: string;
}
