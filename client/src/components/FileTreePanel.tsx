import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Braces,
  ChevronRight,
  Cog,
  Cpu,
  Database,
  FileCode2,
  FileText,
  Folder,
  FolderOpen,
  GitBranch,
  Link2,
  MessageSquare,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  HIGHLIGHT_COLORS,
  type ArchitectureMapping,
  type FileTreeNode,
  type GitFileStatus,
  type ReviewComment,
  type Side,
} from '@cross-lang-review/shared';

interface FileTreePanelProps {
  side: Side;
  label: string;
  language: string;
  tree: FileTreeNode[];
  selectedPath: string | null;
  activeMapping: ArchitectureMapping | null;
  linkedPaths: Set<string>;
  mappings: ArchitectureMapping[];
  comments: ReviewComment[];
  gitModified: GitFileStatus[];
  gitBranch?: string;
  gitBranches?: string[];
  switchingBranch?: boolean;
  pulseKey: number;
  onSelectNode: (side: Side, node: FileTreeNode) => void;
  onSwitchBranch?: (side: Side, branch: string) => void;
}

function getParentFolders(relPath: string): string[] {
  const parts = relPath.split('/').filter(Boolean);
  const parents: string[] = [];
  for (let i = 1; i < parts.length; i++) {
    parents.push(parts.slice(0, i).join('/'));
  }
  return parents;
}

function renderSemanticFileIcon(node: FileTreeNode, color?: string) {
  const lower = node.path.toLowerCase();
  const style = color ? { color } : undefined;
  const cls = 'h-3.5 w-3.5 shrink-0 transition-colors duration-150';

  if (lower.includes('auth') || lower.includes('jwt') || lower.includes('middleware')) {
    return <ShieldCheck className={cls} style={style} />;
  }
  if (lower.includes('repo') || lower.includes('database') || lower.includes('db') || lower.includes('model')) {
    return <Database className={cls} style={style} />;
  }
  if (lower.includes('dto') || lower.endsWith('.json')) {
    return <Braces className={cls} style={style} />;
  }
  if (lower.includes('config')) {
    return <Cog className={cls} style={style} />;
  }
  if (lower.endsWith('.md') || lower.endsWith('.txt')) {
    return <FileText className={cls} style={style} />;
  }
  return <FileCode2 className={cls} style={style} />;
}

export function FileTreePanel({
  side,
  label,
  language,
  tree,
  selectedPath,
  activeMapping,
  linkedPaths,
  mappings,
  comments,
  gitModified,
  gitBranch,
  gitBranches,
  switchingBranch,
  pulseKey,
  onSelectNode,
  onSwitchBranch,
}: FileTreePanelProps) {
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const init = new Set<string>();
    const walk = (nodes: FileTreeNode[]) => {
      for (const n of nodes) {
        if (n.kind === 'folder') {
          init.add(n.path);
          if (n.children) walk(n.children);
        }
      }
    };
    walk(tree);
    return init;
  });

  useEffect(() => {
    setExpanded((prev) => {
      const next = new Set(prev);
      const walk = (nodes: FileTreeNode[]) => {
        for (const n of nodes) {
          if (n.kind === 'folder') {
            next.add(n.path);
            if (n.children) walk(n.children);
          }
        }
      };
      if (prev.size === 0) walk(tree);
      for (const p of linkedPaths) {
        for (const parent of getParentFolders(p)) next.add(parent);
        next.add(p);
      }
      return next;
    });
  }, [tree, linkedPaths]);

  const mappingsByPath = useMemo(() => {
    const map = new Map<string, ArchitectureMapping[]>();
    for (const m of mappings) {
      const refs = side === 'A' ? m.sourcesA : m.targetsB;
      for (const ref of refs) {
        const list = map.get(ref.path) ?? [];
        if (!list.some((x) => x.id === m.id)) list.push(m);
        map.set(ref.path, list);
      }
    }
    return map;
  }, [mappings, side]);

  const commentsByPath = useMemo(() => {
    const map = new Map<string, { human: number; agent: number }>();
    for (const c of comments) {
      if (c.side !== side || c.status === 'resolved') continue;
      const cur = map.get(c.targetPath) ?? { human: 0, agent: 0 };
      if (c.role === 'agent') cur.agent += 1;
      else cur.human += 1;
      map.set(c.targetPath, cur);
    }
    return map;
  }, [comments, side]);

  const gitByPath = useMemo(() => {
    const map = new Map<string, GitFileStatus>();
    for (const g of gitModified) {
      map.set(g.path, g);
    }
    return map;
  }, [gitModified]);

  const toggleFolder = (folderPath: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(folderPath)) next.delete(folderPath);
      else next.add(folderPath);
      return next;
    });
  };

  const renderNode = (node: FileTreeNode, depth: number) => {
    const isFolder = node.kind === 'folder';
    const isExpanded = expanded.has(node.path);
    const isSelected = selectedPath === node.path;
    const nodeMappings = mappingsByPath.get(node.path) ?? [];
    const primaryMapping =
      (activeMapping && nodeMappings.find((m) => m.id === activeMapping.id)) ||
      nodeMappings[0];
    const colorToken = primaryMapping
      ? HIGHLIGHT_COLORS[primaryMapping.color]
      : null;
    const isLinkedTarget = linkedPaths.has(node.path);
    const cmtStats = commentsByPath.get(node.path);
    const gitStatus = gitByPath.get(node.path);

    const activeColorHex = activeMapping
      ? HIGHLIGHT_COLORS[activeMapping.color].hex
      : colorToken?.hex;

    const accentHex = isLinkedTarget ? activeColorHex : colorToken?.hex;

    return (
      <div key={`${node.path}-${isLinkedTarget ? pulseKey : 0}`}>
        <button
          type="button"
          onClick={() => {
            if (isFolder) toggleFolder(node.path);
            onSelectNode(side, node);
          }}
          style={{
            paddingLeft: `${depth * 14 + 8}px`,
            borderLeft: isLinkedTarget
              ? `2px solid ${accentHex ?? 'var(--text-primary)'}`
              : isSelected
                ? '2px solid var(--text-secondary)'
                : accentHex
                  ? `2px solid ${accentHex}66`
                  : '2px solid transparent',
            backgroundColor: isSelected
              ? 'var(--bg-subtle)'
              : isLinkedTarget
                ? 'var(--bg-hover)'
                : undefined,
            color:
              isLinkedTarget || isSelected
                ? 'var(--text-primary)'
                : 'var(--text-secondary)',
          }}
          className={`row-interactive group flex w-full items-center gap-1.5 rounded-r-md py-1.5 pr-2 text-left text-xs ${
            isLinkedTarget ? 'linked-target-pulse font-medium' : ''
          }`}
          title={
            primaryMapping
              ? `${node.path} — ${primaryMapping.title}`
              : node.path
          }
        >
          {isFolder ? (
            <ChevronRight
              className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform duration-200 ${
                isExpanded ? 'rotate-90 text-secondary' : ''
              }`}
            />
          ) : (
            <span className="w-3.5 shrink-0" />
          )}

          {isFolder ? (
            isExpanded ? (
              <FolderOpen
                className="h-3.5 w-3.5 shrink-0 transition-colors"
                style={{
                  color: isLinkedTarget
                    ? accentHex ?? 'var(--text-primary)'
                    : 'var(--text-secondary)',
                }}
              />
            ) : (
              <Folder
                className="h-3.5 w-3.5 shrink-0 transition-colors"
                style={{
                  color: isLinkedTarget
                    ? accentHex ?? 'var(--text-primary)'
                    : 'var(--text-muted)',
                }}
              />
            )
          ) : (
            renderSemanticFileIcon(
              node,
              isLinkedTarget
                ? accentHex ?? 'var(--text-primary)'
                : isSelected
                  ? 'var(--text-primary)'
                  : 'var(--text-muted)'
            )
          )}

          <span className="truncate flex-1">{node.name}</span>

          <div className="flex items-center gap-1 shrink-0">
            {isLinkedTarget && side === 'B' && (
              <span
                className="surface-subtle inline-flex items-center justify-center rounded p-0.5 text-primary"
                title="Linked target from Architecture A"
              >
                <Link2 className="h-3 w-3" />
              </span>
            )}
            {nodeMappings.length > 0 && !isLinkedTarget && (
              <span
                className="swatch-preserve h-1.5 w-1.5 rounded-full opacity-75"
                style={{ backgroundColor: colorToken?.hex ?? 'var(--text-muted)' }}
                title={primaryMapping?.title}
              />
            )}
            {gitStatus && (
              <span
                className="surface-subtle rounded px-1 font-mono text-[10px] font-medium"
                style={{ color: 'var(--side-a)' }}
                title={`Git: ${gitStatus.index || gitStatus.workingDir}`}
              >
                {gitStatus.workingDir.trim() || gitStatus.index.trim() || 'M'}
              </span>
            )}
            {cmtStats && cmtStats.human > 0 && (
              <span className="surface-subtle inline-flex items-center gap-0.5 rounded px-1 text-[10px] tabular-nums text-secondary">
                <MessageSquare className="h-2.5 w-2.5" />
                {cmtStats.human}
              </span>
            )}
            {cmtStats && cmtStats.agent > 0 && (
              <span className="surface-subtle inline-flex items-center gap-0.5 rounded px-1 text-[10px] tabular-nums text-secondary">
                <Sparkles className="h-2.5 w-2.5" />
                {cmtStats.agent}
              </span>
            )}
          </div>
        </button>

        {isFolder && isExpanded && node.children && (
          <div>{node.children.map((child) => renderNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  return (
    <aside className="surface-panel flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-hairline px-3 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {side === 'A' ? (
              <Archive
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: 'var(--side-a)' }}
              />
            ) : (
              <Cpu
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: 'var(--side-b)' }}
              />
            )}
            <span className="text-[11px] font-semibold uppercase tracking-wider text-secondary">
              {side === 'A' ? 'Architecture A' : 'Architecture B'}
            </span>
            <span className="surface-subtle rounded px-1.5 py-0.5 font-mono text-[10px] text-muted">
              {language}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <h2 className="truncate text-xs font-medium text-primary" title={label}>
              {label}
            </h2>
            {gitBranch &&
              (gitBranches && gitBranches.length > 0 && onSwitchBranch ? (
                <label className="inline-flex shrink-0 items-center gap-1 text-[11px] text-secondary">
                  <GitBranch className="h-3 w-3 shrink-0 text-muted" />
                  <select
                    value={gitBranch}
                    disabled={switchingBranch}
                    onChange={(e) => onSwitchBranch(side, e.target.value)}
                    aria-label={`Select Git branch for Architecture ${side}`}
                    title="Switch Git source branch"
                    className="field-input max-w-[125px] truncate px-1.5 py-0.5 font-mono text-[11px] disabled:opacity-50"
                  >
                    {gitBranches.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] text-muted">
                  <GitBranch className="h-3 w-3" />
                  {gitBranch}
                </span>
              ))}
          </div>
        </div>
      </div>

      <div className="custom-scroll flex-1 overflow-y-auto px-1.5 py-2 space-y-0.5">
        {tree.length === 0 ? (
          <div className="p-4 text-center text-xs text-muted">
            Empty directory.
          </div>
        ) : (
          tree.map((node) => renderNode(node, 0))
        )}
      </div>
    </aside>
  );
}
