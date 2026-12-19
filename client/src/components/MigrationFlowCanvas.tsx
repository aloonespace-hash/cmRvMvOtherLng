import { useMemo } from 'react';
import {
  Background,
  Controls,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import { ArrowRight, ExternalLink, Layers, Workflow } from 'lucide-react';
import {
  HIGHLIGHT_COLORS,
  type ArchitectureMapping,
} from '@cross-lang-review/shared';

interface MigrationFlowCanvasProps {
  theme: 'dark' | 'light';
  mappings: ArchitectureMapping[];
  activeMapping: ArchitectureMapping | null;
  sideALabel: string;
  sideBLabel: string;
  onSelectMapping: (mapping: ArchitectureMapping) => void;
  onInspectMappingInCode: (mapping: ArchitectureMapping) => void;
}

const TRANSFORM_LABELS: Record<string, string> = {
  split: 'Split (1 → N)',
  merge: 'Merge (N → 1)',
  rewrite: 'Language Rewrite',
  pattern_shift: 'Pattern Shift',
  extract_layer: 'Extract Layer',
  deprecate: 'Deprecate',
};

export function MigrationFlowCanvas({
  theme,
  mappings,
  activeMapping,
  sideALabel,
  sideBLabel,
  onSelectMapping,
  onInspectMappingInCode,
}: MigrationFlowCanvasProps) {
  const focusMapping = activeMapping ?? mappings[0] ?? null;

  const { nodes, edges } = useMemo(() => {
    const outNodes: Node[] = [];
    const outEdges: Edge[] = [];
    if (!focusMapping) return { nodes: outNodes, edges: outEdges };

    const color = HIGHLIGHT_COLORS[focusMapping.color];
    const cardBg = theme === 'dark' ? '#12131a' : '#ffffff';
    const stepBg = theme === 'dark' ? '#0f1014' : '#f8fafc';
    const subtleBorder = theme === 'dark' ? '#272a36' : '#cbd5e1';

    focusMapping.sourcesA.forEach((src, i) => {
      const id = `a-${i}`;
      outNodes.push({
        id,
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        position: { x: 40, y: 100 + i * 175 },
        data: {
          label: (
            <div className="text-left">
              <div className="flex items-center gap-1.5">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: 'var(--side-a)' }}
                />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                  A · Source ({src.kind})
                </span>
              </div>
              <div className="mt-1.5 font-mono text-xs font-semibold text-primary">
                {src.path}
              </div>
              {src.symbolName && (
                <div className="mt-0.5 text-[11px] text-secondary">
                  {src.symbolName}
                </div>
              )}
              {src.startLine && (
                <div className="surface-subtle mt-2 inline-block rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-secondary">
                  L{src.startLine}–{src.endLine ?? src.startLine}
                </div>
              )}
            </div>
          ),
        },
        style: {
          width: 265,
          background: cardBg,
          border: `1px solid ${subtleBorder}`,
          borderLeft: `3px solid ${color.hex}`,
          borderRadius: 10,
          padding: 14,
          boxShadow: theme === 'dark' ? '0 8px 24px rgba(0,0,0,0.35)' : '0 4px 16px rgba(15,23,42,0.06)',
        },
      });
    });

    const steps = focusMapping.flowSteps.length
      ? focusMapping.flowSteps
      : [
          {
            id: 'default-step',
            order: 1,
            title: focusMapping.title,
            description: focusMapping.summary,
            transformationType: 'rewrite' as const,
            fromLabel: focusMapping.sourcesA[0]?.path ?? 'A',
            toLabel: focusMapping.targetsB[0]?.path ?? 'B',
          },
        ];

    steps.forEach((step, idx) => {
      const id = `step-${idx}`;
      outNodes.push({
        id,
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        position: { x: 400, y: 36 + idx * 195 },
        data: {
          label: (
            <div className="text-left">
              <div className="flex items-center justify-between gap-2">
                <span
                  className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: `${color.hex}22`,
                    color: color.hex,
                  }}
                >
                  Step {step.order}
                </span>
                <span className="text-[10px] text-muted">
                  {TRANSFORM_LABELS[step.transformationType] ?? step.transformationType}
                </span>
              </div>
              <div className="mt-1.5 text-xs font-semibold text-primary">
                {step.title}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-secondary">
                {step.description}
              </p>
              <div className="surface-subtle mt-2 flex flex-wrap items-center gap-1 rounded px-2 py-1 font-mono text-[10px] leading-snug text-secondary">
                <span className="break-all">{step.fromLabel}</span>
                <span style={{ color: color.hex }}>→</span>
                <span className="break-all text-primary">{step.toLabel}</span>
              </div>
            </div>
          ),
        },
        style: {
          width: 340,
          background: stepBg,
          border: `1px dashed ${color.hex}99`,
          borderRadius: 10,
          padding: 14,
        },
      });

      focusMapping.sourcesA.forEach((_, aIdx) => {
        if (idx === 0 || focusMapping.sourcesA.length > 1) {
          outEdges.push({
            id: `e-a${aIdx}-step${idx}`,
            source: `a-${aIdx}`,
            target: id,
            animated: true,
            style: { stroke: color.hex, strokeWidth: 1.75 },
            markerEnd: { type: MarkerType.ArrowClosed, color: color.hex },
          });
        }
      });

      if (idx > 0) {
        outEdges.push({
          id: `e-step${idx - 1}-step${idx}`,
          source: `step-${idx - 1}`,
          target: id,
          style: { stroke: subtleBorder, strokeWidth: 1.5, strokeDasharray: '4 4' },
          markerEnd: { type: MarkerType.ArrowClosed, color: subtleBorder },
        });
      }
    });

    focusMapping.targetsB.forEach((tgt, j) => {
      const id = `b-${j}`;
      outNodes.push({
        id,
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        position: { x: 840, y: 60 + j * 175 },
        data: {
          label: (
            <div className="text-left">
              <div className="flex items-center gap-1.5">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: 'var(--side-b)' }}
                />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                  B · Target ({tgt.kind})
                </span>
              </div>
              <div className="mt-1.5 font-mono text-xs font-semibold text-primary">
                {tgt.path}
              </div>
              {tgt.symbolName && (
                <div className="mt-0.5 text-[11px] text-secondary">
                  {tgt.symbolName}
                </div>
              )}
              {tgt.note && (
                <div className="mt-1 text-[11px] text-muted">{tgt.note}</div>
              )}
              {tgt.startLine && (
                <div className="surface-subtle mt-2 inline-block rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-secondary">
                  L{tgt.startLine}–{tgt.endLine ?? tgt.startLine}
                </div>
              )}
            </div>
          ),
        },
        style: {
          width: 270,
          background: cardBg,
          border: `1px solid ${subtleBorder}`,
          borderLeft: `3px solid ${color.hex}`,
          borderRadius: 10,
          padding: 14,
          boxShadow: theme === 'dark' ? '0 8px 24px rgba(0,0,0,0.35)' : '0 4px 16px rgba(15,23,42,0.06)',
        },
      });

      const stepSourceIdx = Math.min(j, steps.length - 1);
      outEdges.push({
        id: `e-step${stepSourceIdx}-b${j}`,
        source: `step-${stepSourceIdx}`,
        target: id,
        animated: true,
        style: { stroke: color.hex, strokeWidth: 1.75 },
        markerEnd: { type: MarkerType.ArrowClosed, color: color.hex },
      });
    });

    return { nodes: outNodes, edges: outEdges };
  }, [focusMapping, theme]);

  return (
    <div className="animate-view-enter grid h-full min-h-0 grid-cols-1 lg:grid-cols-[310px_1fr]">
      <aside className="surface-panel custom-scroll flex flex-col border-r border-hairline overflow-y-auto">
        <div className="border-b border-hairline px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            <Workflow className="h-3.5 w-3.5" />
            Migration Flows ({mappings.length})
          </div>
          <p className="mt-1 text-xs text-secondary">
            {sideALabel} → {sideBLabel}
          </p>
        </div>

        <div className="p-2.5 space-y-1.5">
          {mappings.map((m) => {
            const color = HIGHLIGHT_COLORS[m.color];
            const isActive = focusMapping?.id === m.id;
            return (
              <div
                key={m.id}
                onClick={() => onSelectMapping(m)}
                style={{
                  borderLeft: `3px solid ${color.hex}`,
                  backgroundColor: isActive ? 'var(--bg-subtle)' : 'var(--bg-elevated)',
                }}
                className={`cursor-pointer rounded-lg border p-3 transition ${
                  isActive
                    ? 'border-[var(--border-strong)]'
                    : 'border-hairline hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="surface-panel rounded px-1.5 py-0.5 font-mono text-[10px] uppercase text-secondary">
                    {m.level}
                  </span>
                  <span className="font-mono text-[10px] tabular-nums text-muted">
                    {m.sourcesA.length} A → {m.targetsB.length} B
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-medium text-primary">
                  {m.title}
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-secondary">
                  {m.summary}
                </p>
                <div className="mt-2.5 flex items-center justify-between">
                  <span className="text-[11px] text-muted">
                    {m.flowSteps.length} steps
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspectMappingInCode(m);
                    }}
                    className="btn-ghost inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium"
                  >
                    Open Code <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </aside>

      <div className="surface-editor relative flex min-h-0 flex-col">
        {focusMapping ? (
          <>
            <div className="surface-panel flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-4 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Layers
                    className="h-4 w-4 shrink-0"
                    style={{ color: HIGHLIGHT_COLORS[focusMapping.color].hex }}
                  />
                  <h2 className="truncate text-sm font-semibold tracking-tight text-primary">
                    {focusMapping.title}
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-secondary">
                  {focusMapping.notificationMessage}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onInspectMappingInCode(focusMapping)}
                className="btn-primary inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium"
              >
                Compare Code A <ArrowRight className="h-3.5 w-3.5" /> B
              </button>
            </div>
            <div className="min-h-0 flex-1">
              <ReactFlow
                nodes={nodes}
                edges={edges}
                fitView
                proOptions={{ hideAttribution: true }}
              >
                <Background
                  color={theme === 'dark' ? '#1e2029' : '#e2e8f0'}
                  gap={24}
                />
                <Controls />
              </ReactFlow>
            </div>
          </>
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-muted">
            No mappings yet to display a migration flow diagram.
          </div>
        )}
      </div>
    </div>
  );
}
