import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import type {
  AIProviderSettings,
  ArchitectureMapping,
  ArchitectureTraceEvent,
  ProjectConfig,
  ReviewComment,
  Side,
  TraceEventType,
} from '@cross-lang-review/shared';
import { loadStore, saveStore } from './store.js';
import {
  browseLocalDirectories,
  buildFileTree,
  pickNativeFolderDialog,
  readProjectFile,
} from './services/fsService.js';
import {
  checkoutGitBranch,
  getGitDiff,
  getGitFileLog,
  getGitSummary,
} from './services/gitService.js';
import { runAgentReview } from './services/aiAgentService.js';

const app = Fastify({ logger: true });

await app.register(cors, {
  origin: true,
});

function getWorkspaceOr404(projectId: string) {
  const store = loadStore();
  const ws = store.workspaces[projectId];
  if (!ws) return null;
  return { store, ws };
}

function getSidePath(project: ProjectConfig, side: Side): string {
  return side === 'A' ? project.sideAPath : project.sideBPath;
}

async function appendTrace(
  ws: {
    project: ProjectConfig;
    traceHistory: ArchitectureTraceEvent[];
  },
  event: Omit<ArchitectureTraceEvent, 'id' | 'createdAt' | 'gitBranchB' | 'gitCommitB'> & {
    gitBranchB?: string;
    gitCommitB?: string;
  }
): Promise<ArchitectureTraceEvent> {
  let gitBranchB = event.gitBranchB;
  let gitCommitB = event.gitCommitB;
  if (!gitBranchB || !gitCommitB) {
    try {
      const gitB = await getGitSummary(ws.project.sideBPath);
      if (gitB.isGitRepo) {
        gitBranchB = gitBranchB ?? gitB.currentBranch;
        gitCommitB = gitCommitB ?? gitB.recentCommits[0]?.shortHash;
      }
    } catch {
      // ignore non-git directories
    }
  }

  const item: ArchitectureTraceEvent = {
    id: `trc-${crypto.randomUUID().slice(0, 8)}`,
    ...event,
    gitBranchB,
    gitCommitB,
    createdAt: new Date().toISOString(),
  };
  if (!Array.isArray(ws.traceHistory)) ws.traceHistory = [];
  ws.traceHistory.unshift(item);
  return item;
}

app.get('/api/health', async () => ({ ok: true, timestamp: new Date().toISOString() }));

// --- Local Directory Browser & Native OS Picker ---
app.get('/api/fs/browse', async (req) => {
  const { path: targetPath } = req.query as { path?: string };
  return browseLocalDirectories(targetPath);
});

app.post('/api/fs/pick-folder', async (req, reply) => {
  const body = (req.body ?? {}) as { title?: string };
  try {
    return await pickNativeFolderDialog(body.title);
  } catch (err) {
    return reply.code(500).send({
      error: err instanceof Error ? err.message : 'Cannot open folder picker',
    });
  }
});

// --- Projects ---
app.get('/api/projects', async () => {
  const store = loadStore();
  return Object.values(store.workspaces).map((w) => w.project);
});

app.post('/api/projects', async (req, reply) => {
  const body = req.body as Partial<ProjectConfig>;
  if (!body.name || !body.sideAPath || !body.sideBPath) {
    return reply.code(400).send({ error: 'name, sideAPath, and sideBPath are required' });
  }
  const absA = path.resolve(body.sideAPath);
  const absB = path.resolve(body.sideBPath);
  if (!fs.existsSync(absA) || !fs.existsSync(absB)) {
    return reply.code(400).send({
      error: `Both local directories must exist. Checked A=${absA} (${fs.existsSync(absA)}) and B=${absB} (${fs.existsSync(absB)})`,
    });
  }

  const store = loadStore();
  const now = new Date().toISOString();
  const id = `proj-${crypto.randomUUID().slice(0, 8)}`;
  const project: ProjectConfig = {
    id,
    name: body.name.trim(),
    description: body.description?.trim() ?? '',
    sideALabel: body.sideALabel?.trim() || 'A — Legacy Architecture',
    sideALanguage: body.sideALanguage?.trim() || 'Legacy',
    sideAPath: absA,
    sideBLabel: body.sideBLabel?.trim() || 'B — New Architecture',
    sideBLanguage: body.sideBLanguage?.trim() || 'Modern',
    sideBPath: absB,
    createdAt: now,
    updatedAt: now,
  };

  store.workspaces[id] = {
    project,
    mappings: [],
    comments: [],
    agentReviews: [],
    traceHistory: [
      {
        id: `trc-${crypto.randomUUID().slice(0, 8)}`,
        type: 'milestone',
        side: 'B',
        title: `Initialized workspace tracking new architecture (${project.sideBLabel})`,
        detail: `Connected A (${project.sideAPath}) → B (${project.sideBPath}) to track migration history.`,
        author: 'System',
        actorRole: 'system',
        color: 'blue',
        createdAt: now,
      },
    ],
  };
  saveStore(store);
  return reply.code(201).send(project);
});

app.delete('/api/projects/:id', async (req, reply) => {
  const { id } = req.params as { id: string };
  const store = loadStore();
  if (!store.workspaces[id]) {
    return reply.code(404).send({ error: 'Project not found' });
  }
  delete store.workspaces[id];
  saveStore(store);
  return { deleted: id };
});

app.get('/api/projects/:id/workspace', async (req, reply) => {
  const { id } = req.params as { id: string };
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });
  return found.ws;
});

// --- File System Tree & Files ---
app.get('/api/projects/:id/tree/:side', async (req, reply) => {
  const { id, side } = req.params as { id: string; side: Side };
  if (side !== 'A' && side !== 'B') {
    return reply.code(400).send({ error: 'side must be A or B' });
  }
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  const rootDir = getSidePath(found.ws.project, side);
  const tree = await buildFileTree(rootDir);
  return { side, rootPath: rootDir, tree };
});

app.get('/api/projects/:id/file/:side', async (req, reply) => {
  const { id, side } = req.params as { id: string; side: Side };
  const { path: relPath } = req.query as { path?: string };
  if (side !== 'A' && side !== 'B') {
    return reply.code(400).send({ error: 'side must be A or B' });
  }
  if (!relPath) {
    return reply.code(400).send({ error: 'path query parameter is required' });
  }
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  try {
    const fileData = await readProjectFile(getSidePath(found.ws.project, side), relPath);
    return fileData;
  } catch (err) {
    return reply.code(400).send({ error: err instanceof Error ? err.message : 'Cannot read file' });
  }
});

// --- Mappings & Flow ---
app.post('/api/projects/:id/mappings', async (req, reply) => {
  const { id } = req.params as { id: string };
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  const body = req.body as Partial<ArchitectureMapping>;
  if (!body.title || !body.sourcesA?.length || !body.targetsB?.length) {
    return reply.code(400).send({
      error: 'title, sourcesA (at least 1), and targetsB (at least 1) are required',
    });
  }

  const now = new Date().toISOString();
  const mapping: ArchitectureMapping = {
    id: `map-${crypto.randomUUID().slice(0, 8)}`,
    title: body.title.trim(),
    summary: body.summary?.trim() ?? '',
    level: body.level ?? 'code',
    status: body.status ?? 'mapped',
    color: body.color ?? 'blue',
    notificationMessage:
      body.notificationMessage?.trim() ||
      `${body.sourcesA.map((s) => s.path).join(', ')} maps to ${body.targetsB.map((t) => t.path).join(', ')} in B.`,
    sourcesA: body.sourcesA,
    targetsB: body.targetsB,
    flowSteps: (body.flowSteps ?? []).map((step, idx) => ({
      ...step,
      id: step.id || `fs-${crypto.randomUUID().slice(0, 6)}`,
      order: idx + 1,
    })),
    createdAt: now,
    updatedAt: now,
  };

  found.ws.mappings.unshift(mapping);
  found.ws.project.updatedAt = now;
  await appendTrace(found.ws, {
    type: 'mapping_created',
    side: 'BOTH',
    title: `Created mapping: ${mapping.title}`,
    detail: mapping.notificationMessage || mapping.summary,
    author: 'Reviewer',
    actorRole: 'human',
    color: mapping.color,
    sourcePathA: mapping.sourcesA[0]?.path,
    targetPathB: mapping.targetsB[0]?.path,
    mappingId: mapping.id,
  });
  saveStore(found.store);
  return reply.code(201).send(mapping);
});

app.put('/api/projects/:id/mappings/:mappingId', async (req, reply) => {
  const { id, mappingId } = req.params as { id: string; mappingId: string };
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  const idx = found.ws.mappings.findIndex((m) => m.id === mappingId);
  if (idx === -1) return reply.code(404).send({ error: 'Mapping not found' });

  const body = req.body as Partial<ArchitectureMapping>;
  const existing = found.ws.mappings[idx];
  const updated: ArchitectureMapping = {
    ...existing,
    ...body,
    id: existing.id,
    createdAt: existing.createdAt,
    updatedAt: new Date().toISOString(),
  };

  found.ws.mappings[idx] = updated;
  await appendTrace(found.ws, {
    type: 'mapping_updated',
    side: 'BOTH',
    title: `Updated mapping: ${updated.title}`,
    detail: `Status: ${updated.status} · Targets B: ${updated.targetsB.map((t) => t.path).join(', ')}`,
    author: 'Reviewer',
    actorRole: 'human',
    color: updated.color,
    sourcePathA: updated.sourcesA[0]?.path,
    targetPathB: updated.targetsB[0]?.path,
    mappingId: updated.id,
  });
  saveStore(found.store);
  return updated;
});

app.delete('/api/projects/:id/mappings/:mappingId', async (req, reply) => {
  const { id, mappingId } = req.params as { id: string; mappingId: string };
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  const removed = found.ws.mappings.find((m) => m.id === mappingId);
  found.ws.mappings = found.ws.mappings.filter((m) => m.id !== mappingId);
  if (removed) {
    await appendTrace(found.ws, {
      type: 'mapping_deleted',
      side: 'BOTH',
      title: `Removed mapping: ${removed.title}`,
      detail: `Removed link ${removed.sourcesA[0]?.path ?? ''} → ${removed.targetsB[0]?.path ?? ''}`,
      author: 'Reviewer',
      actorRole: 'human',
      color: removed.color,
      sourcePathA: removed.sourcesA[0]?.path,
      targetPathB: removed.targetsB[0]?.path,
    });
  }
  saveStore(found.store);
  return { deleted: mappingId };
});

// --- Comments ---
app.post('/api/projects/:id/comments', async (req, reply) => {
  const { id } = req.params as { id: string };
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  const body = req.body as Partial<ReviewComment>;
  if (!body.side || !body.targetPath || !body.body) {
    return reply.code(400).send({ error: 'side, targetPath, and body are required' });
  }

  const comment: ReviewComment = {
    id: `cmt-${crypto.randomUUID().slice(0, 8)}`,
    side: body.side,
    targetPath: body.targetPath,
    targetKind: body.targetKind ?? 'file',
    startLine: body.startLine,
    endLine: body.endLine,
    mappingId: body.mappingId,
    author: body.author?.trim() || 'Reviewer',
    role: body.role ?? 'human',
    severity: body.severity ?? 'info',
    status: 'open',
    body: body.body.trim(),
    replies: [],
    createdAt: new Date().toISOString(),
  };

  found.ws.comments.unshift(comment);
  await appendTrace(found.ws, {
    type: 'comment_added',
    side: comment.side,
    title: `Comment added on Side ${comment.side} at ${comment.targetPath}`,
    detail: comment.body,
    author: comment.author,
    actorRole: comment.role,
    color: comment.severity === 'critical' ? 'rose' : comment.severity === 'warning' ? 'amber' : 'cyan',
    sourcePathA: comment.side === 'A' ? comment.targetPath : undefined,
    targetPathB: comment.side === 'B' ? comment.targetPath : undefined,
    mappingId: comment.mappingId,
  });
  saveStore(found.store);
  return reply.code(201).send(comment);
});

app.patch('/api/projects/:id/comments/:commentId', async (req, reply) => {
  const { id, commentId } = req.params as { id: string; commentId: string };
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  const comment = found.ws.comments.find((c) => c.id === commentId);
  if (!comment) return reply.code(404).send({ error: 'Comment not found' });

  const body = req.body as { status?: 'open' | 'resolved'; body?: string };
  const prevStatus = comment.status;
  if (body.status) comment.status = body.status;
  if (body.body) comment.body = body.body;

  if (body.status === 'resolved' && prevStatus !== 'resolved') {
    await appendTrace(found.ws, {
      type: 'comment_resolved',
      side: comment.side,
      title: `Resolved review comment at ${comment.targetPath}`,
      detail: comment.body,
      author: 'Reviewer',
      actorRole: 'human',
      color: 'emerald',
      sourcePathA: comment.side === 'A' ? comment.targetPath : undefined,
      targetPathB: comment.side === 'B' ? comment.targetPath : undefined,
      mappingId: comment.mappingId,
    });
  }

  saveStore(found.store);
  return comment;
});

app.post('/api/projects/:id/comments/:commentId/replies', async (req, reply) => {
  const { id, commentId } = req.params as { id: string; commentId: string };
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  const comment = found.ws.comments.find((c) => c.id === commentId);
  if (!comment) return reply.code(404).send({ error: 'Comment not found' });

  const body = req.body as { author?: string; body?: string };
  if (!body.body?.trim()) {
    return reply.code(400).send({ error: 'Reply body is required' });
  }

  const replyItem = {
    id: `rep-${crypto.randomUUID().slice(0, 8)}`,
    author: body.author?.trim() || 'Reviewer',
    body: body.body.trim(),
    createdAt: new Date().toISOString(),
  };
  comment.replies.push(replyItem);
  saveStore(found.store);
  return reply.code(201).send(comment);
});

app.delete('/api/projects/:id/comments/:commentId', async (req, reply) => {
  const { id, commentId } = req.params as { id: string; commentId: string };
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  found.ws.comments = found.ws.comments.filter((c) => c.id !== commentId);
  saveStore(found.store);
  return { deleted: commentId };
});

// --- Git Tools (Dual Repo A & B) ---
app.get('/api/projects/:id/git/:side/summary', async (req, reply) => {
  const { id, side } = req.params as { id: string; side: Side };
  if (side !== 'A' && side !== 'B') return reply.code(400).send({ error: 'Invalid side' });
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  return getGitSummary(getSidePath(found.ws.project, side));
});

app.get('/api/projects/:id/git/:side/diff', async (req, reply) => {
  const { id, side } = req.params as { id: string; side: Side };
  const { path: filePath, commit } = req.query as { path?: string; commit?: string };
  if (side !== 'A' && side !== 'B') return reply.code(400).send({ error: 'Invalid side' });
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  try {
    return await getGitDiff(getSidePath(found.ws.project, side), {
      filePath,
      commitHash: commit,
    });
  } catch (err) {
    return reply.code(400).send({ error: err instanceof Error ? err.message : 'Git diff failed' });
  }
});

app.get('/api/projects/:id/git/:side/file-log', async (req, reply) => {
  const { id, side } = req.params as { id: string; side: Side };
  const { path: filePath } = req.query as { path?: string };
  if (side !== 'A' && side !== 'B') return reply.code(400).send({ error: 'Invalid side' });
  if (!filePath) return reply.code(400).send({ error: 'path is required' });
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  try {
    const commits = await getGitFileLog(getSidePath(found.ws.project, side), filePath);
    return { commits };
  } catch (err) {
    return reply.code(400).send({ error: err instanceof Error ? err.message : 'Git file log failed' });
  }
});

app.post('/api/projects/:id/git/:side/checkout', async (req, reply) => {
  const { id, side } = req.params as { id: string; side: Side };
  const { branch } = req.body as { branch?: string };
  if (side !== 'A' && side !== 'B') return reply.code(400).send({ error: 'Invalid side' });
  if (!branch) return reply.code(400).send({ error: 'branch is required' });
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  try {
    const result = await checkoutGitBranch(getSidePath(found.ws.project, side), branch);
    await appendTrace(found.ws, {
      type: 'branch_switched',
      side,
      title: `Switched Side ${side} Git branch to "${result.currentBranch}"`,
      detail: `Checked out branch ${result.currentBranch} for ${side === 'B' ? 'New Architecture (B)' : 'Legacy Architecture (A)'}.`,
      author: 'Git Tool',
      actorRole: 'system',
      color: side === 'B' ? 'emerald' : 'amber',
      gitBranchB: side === 'B' ? result.currentBranch : undefined,
    });
    saveStore(found.store);
    return result;
  } catch (err) {
    return reply.code(400).send({ error: err instanceof Error ? err.message : 'Checkout failed' });
  }
});

// --- AI Settings & Agent Review ---
app.get('/api/settings/ai', async () => {
  const store = loadStore();
  return {
    provider: store.aiSettings.provider,
    geminiModel: store.aiSettings.geminiModel,
    openaiModel: store.aiSettings.openaiModel,
    hasGeminiKey: Boolean(store.aiSettings.geminiApiKey),
    hasOpenaiKey: Boolean(store.aiSettings.openaiApiKey),
  };
});

app.put('/api/settings/ai', async (req) => {
  const store = loadStore();
  const body = req.body as Partial<AIProviderSettings>;
  store.aiSettings = {
    provider: body.provider ?? store.aiSettings.provider,
    geminiModel: body.geminiModel?.trim() || store.aiSettings.geminiModel,
    openaiModel: body.openaiModel?.trim() || store.aiSettings.openaiModel,
    geminiApiKey:
      body.geminiApiKey !== undefined
        ? body.geminiApiKey.trim() || undefined
        : store.aiSettings.geminiApiKey,
    openaiApiKey:
      body.openaiApiKey !== undefined
        ? body.openaiApiKey.trim() || undefined
        : store.aiSettings.openaiApiKey,
  };
  saveStore(store);
  return {
    provider: store.aiSettings.provider,
    geminiModel: store.aiSettings.geminiModel,
    openaiModel: store.aiSettings.openaiModel,
    hasGeminiKey: Boolean(store.aiSettings.geminiApiKey),
    hasOpenaiKey: Boolean(store.aiSettings.openaiApiKey),
  };
});

app.post('/api/projects/:id/agent-review', async (req, reply) => {
  const { id } = req.params as { id: string };
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  const body = req.body as {
    mappingId?: string;
    fileA?: string;
    fileB?: string;
    comparisonDescription?: string;
    focus?: 'full' | 'logic' | 'security' | 'architecture';
    publishAsComments?: boolean;
  };

  const mapping = body.mappingId
    ? found.ws.mappings.find((m) => m.id === body.mappingId)
    : undefined;

  const sourceFilesA = mapping
    ? mapping.sourcesA.filter((s) => s.kind === 'file')
    : [];
  const targetFilesB = mapping
    ? mapping.targetsB.filter((t) => t.kind === 'file')
    : [];

  const fileAPath = body.fileA || sourceFilesA[0]?.path;
  const fileBPath = body.fileB || targetFilesB[0]?.path;

  const readCombinedFiles = async (
    rootDir: string,
    refs: Array<{ path: string; startLine?: number; endLine?: number }>,
    fallbackPath?: string
  ): Promise<string | undefined> => {
    const uniqueRefs =
      refs.length > 0
        ? refs
        : fallbackPath
          ? [{ path: fallbackPath }]
          : [];
    if (uniqueRefs.length === 0) return undefined;

    const chunks: string[] = [];
    for (const ref of uniqueRefs) {
      try {
        const f = await readProjectFile(rootDir, ref.path);
        const lines = f.content.split(/\r?\n/);
        const snippet =
          ref.startLine && ref.endLine
            ? lines
                .slice(Math.max(0, ref.startLine - 1), Math.min(lines.length, ref.endLine))
                .join('\n')
            : f.content;
        const rangeLabel = ref.startLine
          ? ` (L${ref.startLine}-${ref.endLine ?? f.lineCount})`
          : '';
        chunks.push(`// === ${ref.path}${rangeLabel} ===\n${snippet}`);
      } catch {
        // skip unreadable or folder paths
      }
    }
    return chunks.length > 0 ? chunks.join('\n\n') : undefined;
  };

  const codeA = await readCombinedFiles(
    found.ws.project.sideAPath,
    sourceFilesA,
    fileAPath
  );
  const codeB = await readCombinedFiles(
    found.ws.project.sideBPath,
    targetFilesB,
    fileBPath
  );

  try {
    const report = await runAgentReview({
      projectName: found.ws.project.name,
      sideALabel: found.ws.project.sideALabel,
      sideALanguage: found.ws.project.sideALanguage,
      sideBLabel: found.ws.project.sideBLabel,
      sideBLanguage: found.ws.project.sideBLanguage,
      fileAPath,
      codeA,
      fileBPath,
      codeB,
      mapping,
      comparisonDescription: body.comparisonDescription,
      focus: body.focus ?? 'full',
      settings: found.store.aiSettings,
    });

    found.ws.agentReviews.unshift(report);
    await appendTrace(found.ws, {
      type: 'agent_reviewed',
      side: 'BOTH',
      title: `AI Agent review (${report.equivalenceScore}/100): ${fileBPath ?? mapping?.title ?? 'Architecture B'}`,
      detail: report.comparisonDescription
        ? `[Criteria: ${report.comparisonDescription}] ${report.executiveSummary}`
        : report.executiveSummary,
      author: `AI Agent (${report.model})`,
      actorRole: 'agent',
      color:
        report.equivalenceScore >= 85
          ? 'emerald'
          : report.equivalenceScore >= 65
            ? 'amber'
            : 'rose',
      sourcePathA: fileAPath,
      targetPathB: fileBPath,
      mappingId: mapping?.id,
      score: report.equivalenceScore,
    });

    if (body.publishAsComments) {
      const allFindings = [...report.findingsA, ...report.findingsB];
      for (const f of allFindings) {
        if (f.side === 'A' || f.side === 'B') {
          found.ws.comments.unshift({
            id: `cmt-${crypto.randomUUID().slice(0, 8)}`,
            side: f.side,
            targetPath: f.path || (f.side === 'A' ? fileAPath : fileBPath) || '/',
            targetKind: 'file',
            startLine: f.lineRange?.[0],
            endLine: f.lineRange?.[1],
            mappingId: mapping?.id,
            author: `AI Agent (${report.model})`,
            role: 'agent',
            severity: f.severity,
            status: 'open',
            body: `[${f.title}] ${f.detail}`,
            replies: [],
            createdAt: new Date().toISOString(),
          });
        }
      }
    }

    saveStore(found.store);
    return reply.code(201).send(report);
  } catch (err) {
    return reply.code(502).send({
      error: err instanceof Error ? err.message : 'Agent review failed',
    });
  }
});

// --- Architecture Trace History (Audit Trail for New Architecture B) ---
app.post('/api/projects/:id/traces', async (req, reply) => {
  const { id } = req.params as { id: string };
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  const body = req.body as Partial<ArchitectureTraceEvent>;
  if (!body.title?.trim() || !body.detail?.trim()) {
    return reply.code(400).send({ error: 'title and detail are required' });
  }

  const allowedTypes: TraceEventType[] = [
    'milestone',
    'decision',
    'mapping_created',
    'mapping_updated',
    'mapping_deleted',
    'agent_reviewed',
    'branch_switched',
    'comment_added',
    'comment_resolved',
  ];
  const type: TraceEventType =
    body.type && allowedTypes.includes(body.type) ? body.type : 'decision';

  const created = await appendTrace(found.ws, {
    type,
    side: body.side ?? 'B',
    title: body.title.trim(),
    detail: body.detail.trim(),
    author: body.author?.trim() || 'Architect',
    actorRole: body.actorRole ?? 'human',
    color: body.color ?? 'emerald',
    sourcePathA: body.sourcePathA?.trim() || undefined,
    targetPathB: body.targetPathB?.trim() || undefined,
    mappingId: body.mappingId || undefined,
  });

  saveStore(found.store);
  return reply.code(201).send(created);
});

app.delete('/api/projects/:id/traces/:traceId', async (req, reply) => {
  const { id, traceId } = req.params as { id: string; traceId: string };
  const found = getWorkspaceOr404(id);
  if (!found) return reply.code(404).send({ error: 'Project not found' });

  found.ws.traceHistory = (found.ws.traceHistory ?? []).filter(
    (t) => t.id !== traceId
  );
  saveStore(found.store);
  return { deleted: traceId };
});

const PORT = Number(process.env.PORT ?? 4000);
try {
  await app.listen({ port: PORT, host: '127.0.0.1' });
  console.log(`Cross-Language Migration Review API running at http://127.0.0.1:${PORT}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
