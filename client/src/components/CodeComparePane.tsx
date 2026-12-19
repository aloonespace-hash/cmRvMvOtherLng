import { useEffect, useMemo, useRef, useState } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import type * as Monaco from 'monaco-editor';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Code2,
  FunctionSquare,
  Link2,
  Lock,
  LockOpen,
  MessageSquarePlus,
  PanelLeft,
  PanelRight,
  Plus,
  Sparkles,
  Variable,
  WrapText,
} from 'lucide-react';
import {
  HIGHLIGHT_COLORS,
  type ArchitectureMapping,
  type Side,
  type SymbolHighlightLink,
  type SymbolKind,
  type TargetRef,
} from '@cross-lang-review/shared';
import { registerCrossLangThemes } from '../monacoTheme.js';
import {
  autoMatchFileSymbols,
  locateTokenInContent,
} from '../utils/symbolExtractor.js';

export interface LoadedFile {
  path: string;
  content: string;
  language: string;
  lineCount: number;
}

export interface LineSelection {
  side: Side;
  path: string;
  startLine: number;
  endLine: number;
}

interface CodeComparePaneProps {
  theme: 'dark' | 'light';
  fileA: LoadedFile | null;
  fileB: LoadedFile | null;
  mappings: ArchitectureMapping[];
  activeMapping: ArchitectureMapping | null;
  activeTargetB: TargetRef | null;
  selectionA: LineSelection | null;
  selectionB: LineSelection | null;
  showTreeA: boolean;
  showTreeB: boolean;
  onToggleTreeA: () => void;
  onToggleTreeB: () => void;
  onCloseCompare: () => void;
  onSelectionChange: (sel: LineSelection) => void;
  onActivateMappingFromCode: (mapping: ArchitectureMapping, side: Side) => void;
  onJumpToTargetB: (target: TargetRef) => void;
  onOpenCreateMapping: () => void;
  onOpenAddComment: (side: Side) => void;
  onTriggerAgentReview: () => void;
}

const SYMBOL_KIND_META: Record<
  SymbolKind,
  { label: string; shortTag: string; colorHex: string }
> = {
  method: { label: 'Phương thức', shortTag: 'fn', colorHex: '#a78bfa' },
  object: { label: 'Object / DTO', shortTag: 'obj', colorHex: '#7dd3fc' },
  variable: { label: 'Biến', shortTag: 'var', colorHex: '#6ee7b7' },
};

export function CodeComparePane({
  theme,
  fileA,
  fileB,
  mappings,
  activeMapping,
  selectionA,
  selectionB,
  showTreeA,
  showTreeB,
  onToggleTreeA,
  onToggleTreeB,
  onCloseCompare,
  onSelectionChange,
  onActivateMappingFromCode,
  onJumpToTargetB,
  onOpenCreateMapping,
  onOpenAddComment,
  onTriggerAgentReview,
}: CodeComparePaneProps) {
  const editorARef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const editorBRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const containerARef = useRef<HTMLDivElement | null>(null);
  const containerBRef = useRef<HTMLDivElement | null>(null);
  const monacoRef = useRef<typeof Monaco | null>(null);
  const decosByPathARef = useRef<Record<string, string[]>>({});
  const decosByPathBRef = useRef<Record<string, string[]>>({});
  const isSyncingScrollRef = useRef(false);

  const [symbolFilter, setSymbolFilter] = useState<'all' | SymbolKind>('all');
  const [activeSymbolId, setActiveSymbolId] = useState<string | null>(null);
  const [onlyCurrentTargetB, setOnlyCurrentTargetB] = useState(false);
  const [wordWrapEnabled, setWordWrapEnabled] = useState(true);
  const [syncScrollEnabled, setSyncScrollEnabled] = useState(true);
  const [editorAMountCount, setEditorAMountCount] = useState(0);
  const [editorBMountCount, setEditorBMountCount] = useState(0);

  const syncScrollEnabledRef = useRef(syncScrollEnabled);
  syncScrollEnabledRef.current = syncScrollEnabled;

  const monacoThemeName = theme === 'dark' ? 'crosslang-dark' : 'crosslang-light';

  const mappingsInFileA = useMemo(() => {
    if (!fileA) return [];
    return mappings.filter((m) =>
      m.sourcesA.some((s) => s.kind === 'file' && s.path === fileA.path)
    );
  }, [mappings, fileA]);

  const mappingsInFileB = useMemo(() => {
    if (!fileB) return [];
    return mappings.filter((m) =>
      m.targetsB.some((t) => t.kind === 'file' && t.path === fileB.path)
    );
  }, [mappings, fileB]);

  // Combine explicit curated symbolLinks with automatic cross-language symbol matching
  const allSymbolLinks = useMemo<SymbolHighlightLink[]>(() => {
    const curated: SymbolHighlightLink[] = [];
    const seenIds = new Set<string>();

    const relevantMappings = activeMapping
      ? [activeMapping, ...mappingsInFileA.filter((m) => m.id !== activeMapping.id)]
      : mappingsInFileA;

    for (const m of relevantMappings) {
      for (const link of m.symbolLinks ?? []) {
        if (!fileA || link.sourceA.path === fileA.path) {
          if (!seenIds.has(link.id)) {
            seenIds.add(link.id);
            curated.push(link);
          }
        }
      }
    }

    if (curated.length > 0) return curated;

    if (fileA && fileB) {
      return autoMatchFileSymbols(fileA.path, fileA.content, fileB.path, fileB.content);
    }
    return [];
  }, [activeMapping, mappingsInFileA, fileA, fileB]);

  const visibleSymbolLinks = useMemo(() => {
    return allSymbolLinks.filter((link) => {
      if (symbolFilter !== 'all' && link.kind !== symbolFilter) return false;
      if (onlyCurrentTargetB && fileB) {
        return link.targetsB.some((t) => t.path === fileB.path);
      }
      return true;
    });
  }, [allSymbolLinks, symbolFilter, onlyCurrentTargetB, fileB]);

  const activeSymbol = useMemo(
    () => allSymbolLinks.find((s) => s.id === activeSymbolId) ?? null,
    [allSymbolLinks, activeSymbolId]
  );

  useEffect(() => {
    if (activeSymbol && fileA && activeSymbol.sourceA.path !== fileA.path) {
      setActiveSymbolId(null);
    }
  }, [fileA, activeSymbol]);

  const symbolCountsByKind = useMemo(() => {
    const c = { all: allSymbolLinks.length, method: 0, object: 0, variable: 0 };
    for (const s of allSymbolLinks) c[s.kind] += 1;
    return c;
  }, [allSymbolLinks]);

  const countSymbolsForTargetPath = (targetPath: string) =>
    allSymbolLinks.filter((s) => s.targetsB.some((t) => t.path === targetPath))
      .length;

  // Refit BOTH Monaco editors cleanly when sidebars toggle (avoiding duplicate ResizeObserver loops)
  useEffect(() => {
    const id = window.setTimeout(() => {
      editorARef.current?.layout();
      editorBRef.current?.layout();
    }, 50);
    return () => window.clearTimeout(id);
  }, [showTreeA, showTreeB, fileA?.path, fileB?.path, wordWrapEnabled]);

  // Keep latest state accessible inside Monaco mouse/scroll handlers without stale closures
  const visibleSymbolsRef = useRef<SymbolHighlightLink[]>([]);
  visibleSymbolsRef.current = visibleSymbolLinks;
  const fileARef = useRef<LoadedFile | null>(null);
  fileARef.current = fileA;
  const fileBRef = useRef<LoadedFile | null>(null);
  fileBRef.current = fileB;
  const mappingsInFileARef = useRef<ArchitectureMapping[]>([]);
  mappingsInFileARef.current = mappingsInFileA;
  const mappingsInFileBRef = useRef<ArchitectureMapping[]>([]);
  mappingsInFileBRef.current = mappingsInFileB;

  const pendingScrollARef = useRef<{ path: string; line: number } | null>(null);
  const pendingScrollBRef = useRef<{ path: string; line: number } | null>(null);

  const syncScrollRatio = (
    source: Monaco.editor.IStandaloneCodeEditor,
    target: Monaco.editor.IStandaloneCodeEditor | null
  ) => {
    if (!syncScrollEnabledRef.current || !target || isSyncingScrollRef.current) return;
    const srcLayout = source.getLayoutInfo();
    const tgtLayout = target.getLayoutInfo();
    const srcMax = Math.max(1, source.getScrollHeight() - srcLayout.height);
    const tgtMax = Math.max(0, target.getScrollHeight() - tgtLayout.height);
    const ratio = Math.min(1, Math.max(0, source.getScrollTop() / srcMax));

    isSyncingScrollRef.current = true;
    target.setScrollTop(Math.round(ratio * tgtMax));
    requestAnimationFrame(() => {
      isSyncingScrollRef.current = false;
    });
  };

  const mapLineProportionally = (
    line: number,
    srcStart: number,
    srcEnd: number,
    tgtStart: number,
    tgtEnd: number
  ): number => {
    const srcSpan = Math.max(1, srcEnd - srcStart);
    const ratio = Math.min(1, Math.max(0, (line - srcStart) / srcSpan));
    return Math.round(tgtStart + ratio * Math.max(0, tgtEnd - tgtStart));
  };

  const selectSymbolAndSync = (sym: SymbolHighlightLink) => {
    setActiveSymbolId(sym.id);

    if (
      editorARef.current &&
      fileARef.current &&
      sym.sourceA.path === fileARef.current.path
    ) {
      isSyncingScrollRef.current = true;
      editorARef.current.revealLineInCenter(sym.sourceA.line);
      editorARef.current.setPosition({ lineNumber: sym.sourceA.line, column: 1 });
      requestAnimationFrame(() => {
        isSyncingScrollRef.current = false;
      });
    } else {
      pendingScrollARef.current = { path: sym.sourceA.path, line: sym.sourceA.line };
    }

    const curFileB = fileBRef.current;
    const targetInCurrentB = curFileB
      ? sym.targetsB.find((t) => t.path === curFileB.path)
      : undefined;
    const chosenTarget = targetInCurrentB ?? sym.targetsB[0];

    if (chosenTarget) {
      if (!curFileB || chosenTarget.path !== curFileB.path) {
        pendingScrollBRef.current = { path: chosenTarget.path, line: chosenTarget.line };
        onJumpToTargetB({
          path: chosenTarget.path,
          kind: 'file',
          startLine: chosenTarget.line,
          endLine: chosenTarget.endLine ?? chosenTarget.line,
          symbolName: chosenTarget.identifier,
        });
      } else if (editorBRef.current) {
        isSyncingScrollRef.current = true;
        editorBRef.current.revealLineInCenter(chosenTarget.line);
        editorBRef.current.setPosition({ lineNumber: chosenTarget.line, column: 1 });
        requestAnimationFrame(() => {
          isSyncingScrollRef.current = false;
        });
      }
    }
  };

  // Apply block gutter + granular inline Method/Object/Variable highlights on Editor A
  useEffect(() => {
    const editor = editorARef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco || !fileA) return;

    const decorations: Monaco.editor.IModelDeltaDecoration[] = [];

    for (const m of mappingsInFileA) {
      for (const ref of m.sourcesA) {
        if (ref.kind !== 'file' || ref.path !== fileA.path) continue;
        const start = Math.max(1, ref.startLine ?? 1);
        const end = Math.min(fileA.lineCount, ref.endLine ?? fileA.lineCount);
        decorations.push({
          range: new monaco.Range(start, 1, end, 1),
          options: {
            isWholeLine: true,
            linesDecorationsClassName: `hl-gutter-${m.color}`,
          },
        });
      }
    }

    for (const sym of visibleSymbolLinks) {
      if (sym.sourceA.path !== fileA.path) continue;
      const loc = locateTokenInContent(
        fileA.content,
        sym.sourceA.line,
        sym.sourceA.identifier
      );
      const isActive = activeSymbolId === sym.id;
      const meta = SYMBOL_KIND_META[sym.kind];
      const targetSummary = sym.targetsB
        .map((t) => `\`${t.path.split('/').pop()}:${t.line}\` (**${t.identifier}**)`)
        .join(', ');

      if (isActive) {
        decorations.push({
          range: new monaco.Range(
            loc.line,
            1,
            sym.sourceA.endLine ?? loc.line,
            1
          ),
          options: {
            isWholeLine: true,
            className: 'sym-line-focus',
          },
        });
      }

      decorations.push({
        range: new monaco.Range(
          loc.line,
          loc.startColumn,
          loc.line,
          loc.endColumn
        ),
        options: {
          inlineClassName: isActive ? 'sym-tok-active' : `sym-tok-${sym.kind}`,
          hoverMessage: [
            { value: `**[${meta.label}]** ${sym.label}` },
            { value: `Đích bên B: ${targetSummary}` },
            ...(sym.note ? [{ value: sym.note }] : []),
          ],
        },
      });
    }

    const prevIds = decosByPathARef.current[fileA.path] ?? [];
    decosByPathARef.current[fileA.path] = editor.deltaDecorations(prevIds, decorations);
  }, [fileA, mappingsInFileA, visibleSymbolLinks, activeSymbolId, editorAMountCount]);

  // Apply block gutter + granular inline Method/Object/Variable highlights on Editor B
  useEffect(() => {
    const editor = editorBRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco || !fileB) return;

    const decorations: Monaco.editor.IModelDeltaDecoration[] = [];

    for (const m of mappingsInFileB) {
      for (const ref of m.targetsB) {
        if (ref.kind !== 'file' || ref.path !== fileB.path) continue;
        const start = Math.max(1, ref.startLine ?? 1);
        const end = Math.min(fileB.lineCount, ref.endLine ?? fileB.lineCount);
        decorations.push({
          range: new monaco.Range(start, 1, end, 1),
          options: {
            isWholeLine: true,
            linesDecorationsClassName: `hl-gutter-${m.color}`,
          },
        });
      }
    }

    for (const sym of visibleSymbolLinks) {
      const matchingTargets = sym.targetsB.filter((t) => t.path === fileB.path);
      if (matchingTargets.length === 0) continue;

      const isActive = activeSymbolId === sym.id;
      const meta = SYMBOL_KIND_META[sym.kind];

      for (const tgt of matchingTargets) {
        const loc = locateTokenInContent(fileB.content, tgt.line, tgt.identifier);

        if (isActive) {
          decorations.push({
            range: new monaco.Range(loc.line, 1, tgt.endLine ?? loc.line, 1),
            options: {
              isWholeLine: true,
              className: 'sym-line-focus',
            },
          });
        }

        decorations.push({
          range: new monaco.Range(
            loc.line,
            loc.startColumn,
            loc.line,
            loc.endColumn
          ),
          options: {
            inlineClassName: isActive ? 'sym-tok-active' : `sym-tok-${sym.kind}`,
            hoverMessage: [
              { value: `**[${meta.label}]** ${sym.label}` },
              {
                value: `Nguồn bên A: \`${sym.sourceA.path.split('/').pop()}:${sym.sourceA.line}\` (**${sym.sourceA.identifier}**)`,
              },
              ...(tgt.note || sym.note ? [{ value: tgt.note || sym.note || '' }] : []),
            ],
          },
        });
      }
    }

    const prevIds = decosByPathBRef.current[fileB.path] ?? [];
    decosByPathBRef.current[fileB.path] = editor.deltaDecorations(prevIds, decorations);
  }, [fileB, mappingsInFileB, visibleSymbolLinks, activeSymbolId, editorBMountCount]);

  // Stage 1: Initial file open scrolls cleanly to TOP (line 1);
  // Stage 2: Explicit line/symbol clicks scroll to the requested line!
  useEffect(() => {
    const editor = editorARef.current;
    if (!editor || !fileA) return;
    const targetPath = fileA.path;
    const frameId = requestAnimationFrame(() => {
      const ed = editorARef.current;
      if (!ed) return;
      isSyncingScrollRef.current = true;
      if (pendingScrollARef.current && pendingScrollARef.current.path === targetPath) {
        const targetLine = pendingScrollARef.current.line;
        pendingScrollARef.current = null;
        ed.revealLineInCenter(targetLine);
        ed.setPosition({ lineNumber: targetLine, column: 1 });
      } else {
        ed.setScrollTop(0);
        ed.revealLine(1);
      }
      requestAnimationFrame(() => {
        isSyncingScrollRef.current = false;
      });
    });
    return () => cancelAnimationFrame(frameId);
  }, [fileA?.path, editorAMountCount]);

  useEffect(() => {
    const editor = editorBRef.current;
    if (!editor || !fileB) return;
    const targetPath = fileB.path;
    const frameId = requestAnimationFrame(() => {
      const ed = editorBRef.current;
      if (!ed) return;
      isSyncingScrollRef.current = true;
      if (pendingScrollBRef.current && pendingScrollBRef.current.path === targetPath) {
        const targetLine = pendingScrollBRef.current.line;
        pendingScrollBRef.current = null;
        ed.revealLineInCenter(targetLine);
        ed.setPosition({ lineNumber: targetLine, column: 1 });
      } else {
        ed.setScrollTop(0);
        ed.revealLine(1);
      }
      requestAnimationFrame(() => {
        isSyncingScrollRef.current = false;
      });
    });
    return () => cancelAnimationFrame(frameId);
  }, [fileB?.path, editorBMountCount]);

  const selectSymbolAndSyncRef = useRef(selectSymbolAndSync);
  selectSymbolAndSyncRef.current = selectSymbolAndSync;

  const handleMountA: OnMount = (editor, monaco) => {
    registerCrossLangThemes(monaco);
    monaco.editor.setTheme(monacoThemeName);
    editorARef.current = editor;
    monacoRef.current = monaco;
    setEditorAMountCount((c) => c + 1);

    editor.onDidScrollChange(() => {
      syncScrollRatio(editor, editorBRef.current);
    });

    editor.onDidChangeCursorSelection((e) => {
      const currentFileA = fileARef.current;
      if (!currentFileA) return;
      onSelectionChange({
        side: 'A',
        path: currentFileA.path,
        startLine: e.selection.startLineNumber,
        endLine: e.selection.endLineNumber,
      });
    });

    editor.onMouseDown((e) => {
      const line = e.target.position?.lineNumber;
      const currentFileA = fileARef.current;
      if (!line || !currentFileA) return;

      isSyncingScrollRef.current = true;
      editor.revealLineInCenter(line);
      requestAnimationFrame(() => {
        isSyncingScrollRef.current = false;
      });

      const symHit = visibleSymbolsRef.current.find(
        (s) =>
          s.sourceA.path === currentFileA.path &&
          line >= s.sourceA.line &&
          line <= (s.sourceA.endLine ?? s.sourceA.line)
      );
      if (symHit) {
        selectSymbolAndSyncRef.current(symHit);
        return;
      }

      const hit = mappingsInFileARef.current.find((m) =>
        m.sourcesA.some(
          (s) =>
            s.path === currentFileA.path &&
            line >= (s.startLine ?? 1) &&
            line <= (s.endLine ?? currentFileA.lineCount)
        )
      );
      if (hit) {
        const curFileB = fileBRef.current;
        const srcRef = hit.sourcesA.find((s) => s.path === currentFileA.path);
        const matchedTarget = curFileB
          ? hit.targetsB.find((t) => t.path === curFileB.path)
          : hit.targetsB[0];
        if (matchedTarget?.startLine) {
          const syncedLineB = mapLineProportionally(
            line,
            srcRef?.startLine ?? 1,
            srcRef?.endLine ?? currentFileA.lineCount,
            matchedTarget.startLine,
            matchedTarget.endLine ?? matchedTarget.startLine
          );
          if (curFileB && matchedTarget.path === curFileB.path && editorBRef.current) {
            isSyncingScrollRef.current = true;
            editorBRef.current.revealLineInCenter(syncedLineB);
            requestAnimationFrame(() => {
              isSyncingScrollRef.current = false;
            });
          } else {
            pendingScrollBRef.current = {
              path: matchedTarget.path,
              line: syncedLineB,
            };
          }
        }
        onActivateMappingFromCode(hit, 'A');
      }
    });
  };

  const handleMountB: OnMount = (editor, monaco) => {
    registerCrossLangThemes(monaco);
    monaco.editor.setTheme(monacoThemeName);
    editorBRef.current = editor;
    monacoRef.current = monaco;
    setEditorBMountCount((c) => c + 1);

    editor.onDidScrollChange(() => {
      syncScrollRatio(editor, editorARef.current);
    });

    editor.onDidChangeCursorSelection((e) => {
      const currentFileB = fileBRef.current;
      if (!currentFileB) return;
      onSelectionChange({
        side: 'B',
        path: currentFileB.path,
        startLine: e.selection.startLineNumber,
        endLine: e.selection.endLineNumber,
      });
    });

    editor.onMouseDown((e) => {
      const line = e.target.position?.lineNumber;
      const currentFileB = fileBRef.current;
      if (!line || !currentFileB) return;

      isSyncingScrollRef.current = true;
      editor.revealLineInCenter(line);
      requestAnimationFrame(() => {
        isSyncingScrollRef.current = false;
      });

      const symHit = visibleSymbolsRef.current.find((s) =>
        s.targetsB.some(
          (t) =>
            t.path === currentFileB.path &&
            line >= t.line &&
            line <= (t.endLine ?? t.line)
        )
      );
      if (symHit) {
        setActiveSymbolId(symHit.id);
        const currentFileA = fileARef.current;
        if (
          editorARef.current &&
          currentFileA &&
          symHit.sourceA.path === currentFileA.path
        ) {
          isSyncingScrollRef.current = true;
          editorARef.current.revealLineInCenter(symHit.sourceA.line);
          editorARef.current.setPosition({ lineNumber: symHit.sourceA.line, column: 1 });
          requestAnimationFrame(() => {
            isSyncingScrollRef.current = false;
          });
        }
        return;
      }

      const hit = mappingsInFileBRef.current.find((m) =>
        m.targetsB.some(
          (t) =>
            t.path === currentFileB.path &&
            line >= (t.startLine ?? 1) &&
            line <= (t.endLine ?? currentFileB.lineCount)
        )
      );
      if (hit) {
        const tgtRef = hit.targetsB.find((t) => t.path === currentFileB.path);
        const refA = hit.sourcesA.find((s) => s.kind === 'file' && s.startLine);
        if (refA?.startLine && editorARef.current && fileARef.current?.path === refA.path) {
          const syncedLineA = mapLineProportionally(
            line,
            tgtRef?.startLine ?? 1,
            tgtRef?.endLine ?? currentFileB.lineCount,
            refA.startLine,
            refA.endLine ?? refA.startLine
          );
          isSyncingScrollRef.current = true;
          editorARef.current.revealLineInCenter(syncedLineA);
          requestAnimationFrame(() => {
            isSyncingScrollRef.current = false;
          });
        }
        onActivateMappingFromCode(hit, 'B');
      }
    });
  };

  const editorOptions: Monaco.editor.IStandaloneEditorConstructionOptions = {
    readOnly: true,
    minimap: { enabled: false },
    wordWrap: wordWrapEnabled ? 'on' : 'off',
    wrappingIndent: 'indent',
    wrappingStrategy: 'advanced',
    fontFamily: "'JetBrains Mono', 'Cascadia Code', ui-monospace, monospace",
    fontLigatures: true,
    fontSize: 12.5,
    lineHeight: 20,
    padding: { top: 10, bottom: 10 },
    lineNumbersMinChars: 3,
    lineDecorationsWidth: 8,
    overviewRulerLanes: 0,
    overviewRulerBorder: false,
    hideCursorInOverviewRuler: true,
    scrollBeyondLastLine: false,
    glyphMargin: false,
    folding: false,
    stickyScroll: { enabled: false },
    renderLineHighlight: 'line',
    scrollbar: {
      verticalScrollbarSize: 8,
      horizontalScrollbarSize: 8,
      useShadows: false,
    },
    automaticLayout: true,
  };

  return (
    <div className="surface-editor flex h-full min-w-0 flex-col overflow-hidden">
      {/* Unified Editor Workbench Sub-Bar */}
      <div className="surface-panel flex items-center justify-between gap-2 border-b border-hairline px-3 py-1.5">
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          <button
            type="button"
            onClick={onCloseCompare}
            className="btn-secondary inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium"
            title="Đóng so sánh file và quay lại kiến trúc thư mục"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kiến trúc thư mục
          </button>
          <span className="h-4 w-px shrink-0 bg-[var(--border-hairline)]" />
          <button
            type="button"
            onClick={onToggleTreeA}
            title={showTreeA ? 'Ẩn cây thư mục A' : 'Hiện cây thư mục A'}
            className={`btn-ghost shrink-0 rounded-md p-1.5 ${showTreeA ? 'text-primary' : 'text-muted'}`}
          >
            <PanelLeft className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-0 flex-1 truncate text-xs text-secondary">
            {activeMapping ? (
              <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
                <span
                  className="swatch-preserve h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: HIGHLIGHT_COLORS[activeMapping.color].hex }}
                />
                <span className="truncate font-medium text-primary" title={activeMapping.title}>
                  {activeMapping.title}
                </span>
              </span>
            ) : (
              'Click vào phương thức, object hoặc biến được bôi màu để đối chiếu A ↔ B'
            )}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setWordWrapEnabled((v) => !v)}
            title={wordWrapEnabled ? 'Đang tự xuống dòng vừa khung (Click để tắt)' : 'Bật tự xuống dòng vừa khung'}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition ${
              wordWrapEnabled ? 'btn-secondary text-primary' : 'btn-ghost text-muted'
            }`}
          >
            <WrapText className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">Wrap</span>
          </button>
          <button
            type="button"
            onClick={() => setSyncScrollEnabled((v) => !v)}
            title={syncScrollEnabled ? 'Đang đồng bộ cuộn A ↔ B (Click để tắt)' : 'Bật đồng bộ cuộn A ↔ B'}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-medium transition ${
              syncScrollEnabled ? 'btn-secondary text-primary' : 'btn-ghost text-muted'
            }`}
          >
            {syncScrollEnabled ? (
              <Lock className="h-3 w-3 text-primary" />
            ) : (
              <LockOpen className="h-3 w-3" />
            )}
            <span className="hidden xl:inline">Đồng bộ cuộn</span>
          </button>
          <button
            type="button"
            onClick={onOpenCreateMapping}
            className="btn-secondary inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            Tạo Mapping
          </button>
          <button
            type="button"
            onClick={onTriggerAgentReview}
            className="btn-primary inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium"
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Đánh giá
          </button>
          <button
            type="button"
            onClick={onToggleTreeB}
            title={showTreeB ? 'Ẩn cây thư mục B' : 'Hiện cây thư mục B'}
            className={`btn-ghost shrink-0 rounded-md p-1.5 ${showTreeB ? 'text-primary' : 'text-muted'}`}
          >
            <PanelRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Shared Multi-Target Đích B Bar (Monochrome pills with subtle active border) */}
      {activeMapping && activeMapping.targetsB.length > 1 && (
        <div className="surface-panel flex items-center gap-1.5 overflow-x-auto border-b border-hairline px-3 py-1.5">
          <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] font-medium text-muted">
            <Link2 className="h-3 w-3" />
            Đích B ({activeMapping.targetsB.length}):
          </span>
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
            {activeMapping.targetsB.map((t, idx) => {
              const isCurrent = fileB?.path === t.path;
              const symCount = countSymbolsForTargetPath(t.path);
              return (
                <button
                  key={`${t.path}-${idx}`}
                  type="button"
                  onClick={() => onJumpToTargetB(t)}
                  className={`group inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 font-mono text-[11px] transition-all duration-150 ${
                    isCurrent
                      ? 'surface-subtle border-[var(--border-strong)] text-primary'
                      : 'surface-elevated border-hairline text-secondary hover:border-[var(--border-strong)] hover:text-primary'
                  }`}
                >
                  <ArrowRight className="h-2.5 w-2.5 text-muted transition-transform duration-150 group-hover:translate-x-0.5" />
                  {t.path.split('/').pop()}
                  {t.startLine ? `:${t.startLine}` : ''}
                  {symCount > 0 && (
                    <span className="surface-panel ml-0.5 rounded px-1 text-[10px] text-muted">
                      {symCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Calm Monochrome Granular Symbol Bar (Method · Object/DTO · Variable) */}
      {allSymbolLinks.length > 0 && (
        <div className="surface-elevated border-b border-hairline px-3 py-1.5 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              <span className="mr-1 font-medium text-muted">Đối chiếu:</span>
              <button
                type="button"
                onClick={() => setSymbolFilter('all')}
                className={`rounded-md px-2 py-0.5 font-medium transition ${
                  symbolFilter === 'all'
                    ? 'surface-subtle text-primary'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                Tất cả ({symbolCountsByKind.all})
              </button>
              <button
                type="button"
                onClick={() => setSymbolFilter('method')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium transition ${
                  symbolFilter === 'method'
                    ? 'surface-subtle text-primary'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                <FunctionSquare className="h-3 w-3 text-muted" />
                Phương thức ({symbolCountsByKind.method})
              </button>
              <button
                type="button"
                onClick={() => setSymbolFilter('object')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium transition ${
                  symbolFilter === 'object'
                    ? 'surface-subtle text-primary'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                <Box className="h-3 w-3 text-muted" />
                Object ({symbolCountsByKind.object})
              </button>
              <button
                type="button"
                onClick={() => setSymbolFilter('variable')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium transition ${
                  symbolFilter === 'variable'
                    ? 'surface-subtle text-primary'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                <Variable className="h-3 w-3 text-muted" />
                Biến ({symbolCountsByKind.variable})
              </button>
            </div>

            {activeMapping && activeMapping.targetsB.length > 1 && fileB && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-secondary">
                <input
                  type="checkbox"
                  checked={onlyCurrentTargetB}
                  onChange={(e) => setOnlyCurrentTargetB(e.target.checked)}
                />
                Chỉ lọc theo{' '}
                <span className="font-mono text-primary">
                  {fileB.path.split('/').pop()}
                </span>
              </label>
            )}
          </div>

          <div className="no-scrollbar mt-1.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {visibleSymbolLinks.map((sym) => {
              const meta = SYMBOL_KIND_META[sym.kind];
              const isActive = activeSymbolId === sym.id;
              return (
                <button
                  key={sym.id}
                  type="button"
                  onClick={() => selectSymbolAndSync(sym)}
                  title={sym.note || sym.label}
                  className={`group inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] transition-all duration-150 ${
                    isActive
                      ? 'surface-subtle border-[var(--text-primary)] text-primary'
                      : 'surface-panel border-hairline text-secondary hover:border-[var(--border-strong)] hover:text-primary'
                  }`}
                >
                  <span
                    className="swatch-preserve h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: meta.colorHex }}
                  />
                  <span className="font-mono text-[10px] text-muted">
                    {meta.shortTag}
                  </span>
                  <span className="font-mono text-primary">
                    {sym.sourceA.identifier}
                  </span>
                  <ArrowRight className="h-2.5 w-2.5 text-muted transition-transform duration-150 group-hover:translate-x-0.5" />
                  <span className="font-mono text-secondary">
                    {sym.targetsB[0]?.identifier}
                    {sym.targetsB.length > 1 ? ` (+${sym.targetsB.length - 1})` : ''}
                  </span>
                </button>
              );
            })}
          </div>

          {activeSymbol && (
            <div className="surface-panel animate-row-in mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-hairline px-2.5 py-1.5 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="surface-subtle rounded px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary">
                  {SYMBOL_KIND_META[activeSymbol.kind].label}
                </span>
                <span className="font-medium text-primary">{activeSymbol.label}</span>
                {activeSymbol.note && (
                  <span className="text-secondary">— {activeSymbol.note}</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {activeSymbol.targetsB.map((t, idx) => (
                  <button
                    key={`${t.path}-${t.line}-${idx}`}
                    type="button"
                    onClick={() => {
                      if (fileB?.path === t.path && editorBRef.current) {
                        isSyncingScrollRef.current = true;
                        editorBRef.current.revealLineInCenter(t.line);
                        editorBRef.current.setPosition({ lineNumber: t.line, column: 1 });
                        requestAnimationFrame(() => {
                          isSyncingScrollRef.current = false;
                        });
                      } else {
                        pendingScrollBRef.current = { path: t.path, line: t.line };
                        onJumpToTargetB({
                          path: t.path,
                          kind: 'file',
                          startLine: t.line,
                          endLine: t.endLine ?? t.line,
                        });
                      }
                    }}
                    className="btn-secondary inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px]"
                  >
                    {t.path.split('/').pop()}:{t.line}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pixel-Aligned Dual Responsive Monaco Editors (Strictly 50% / 50% with min-w-0 + ResizeObserver + Word Wrap) */}
      <div className="grid min-h-0 min-w-0 flex-1 grid-cols-1 divide-y divide-[var(--border-hairline)] overflow-hidden lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {/* SIDE A */}
        <section className="flex min-h-0 min-w-0 flex-col overflow-hidden">
          <div className="surface-panel flex h-9 shrink-0 items-center justify-between gap-2 border-b border-hairline px-3">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                style={{
                  backgroundColor: 'var(--side-a-soft)',
                  color: 'var(--side-a)',
                }}
              >
                A · Cũ
              </span>
              <span className="truncate font-mono text-xs text-primary" title={fileA?.path}>
                {fileA ? fileA.path : 'Chưa mở file'}
              </span>
              {selectionA && fileA?.path === selectionA.path && (
                <span className="surface-subtle shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-muted">
                  L{selectionA.startLine}–{selectionA.endLine}
                </span>
              )}
            </div>
            {fileA && (
              <button
                type="button"
                onClick={() => onOpenAddComment('A')}
                className="btn-ghost inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[11px]"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                Comment
              </button>
            )}
          </div>

          <div
            ref={containerARef}
            className="relative min-h-0 min-w-0 flex-1 overflow-hidden"
          >
            {fileA ? (
              <Editor
                path={`side-a/${fileA.path}`}
                height="100%"
                width="100%"
                theme={monacoThemeName}
                language={fileA.language}
                value={fileA.content}
                onMount={handleMountA}
                options={editorOptions}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center text-xs text-muted">
                <Code2 className="mb-2 h-6 w-6 opacity-40" />
                <p>Chọn file ở cây kiến trúc A để xem mã nguồn cũ.</p>
              </div>
            )}
          </div>
        </section>

        {/* SIDE B */}
        <section className="flex min-h-0 min-w-0 flex-col overflow-hidden">
          <div className="surface-panel flex h-9 shrink-0 items-center justify-between gap-2 border-b border-hairline px-3">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                style={{
                  backgroundColor: 'var(--side-b-soft)',
                  color: 'var(--side-b)',
                }}
              >
                B · Mới
              </span>
              <span className="truncate font-mono text-xs text-primary" title={fileB?.path}>
                {fileB ? fileB.path : 'Chưa mở file'}
              </span>
              {selectionB && fileB?.path === selectionB.path && (
                <span className="surface-subtle shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-muted">
                  L{selectionB.startLine}–{selectionB.endLine}
                </span>
              )}
            </div>
            {fileB && (
              <button
                type="button"
                onClick={() => onOpenAddComment('B')}
                className="btn-ghost inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[11px]"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                Comment
              </button>
            )}
          </div>

          <div
            ref={containerBRef}
            className="relative min-h-0 min-w-0 flex-1 overflow-hidden"
          >
            {fileB ? (
              <Editor
                path={`side-b/${fileB.path}`}
                height="100%"
                width="100%"
                theme={monacoThemeName}
                language={fileB.language}
                value={fileB.content}
                onMount={handleMountB}
                options={editorOptions}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center text-xs text-muted">
                <Link2 className="mb-2 h-6 w-6 opacity-40" />
                <p>Chọn mục bên A để tự động mở file liên quan bên B.</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
