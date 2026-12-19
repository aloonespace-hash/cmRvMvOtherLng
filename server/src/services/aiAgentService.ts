import crypto from 'node:crypto';
import type {
  AIProviderSettings,
  AgentFinding,
  AgentReviewReport,
  ArchitectureMapping,
} from '@cross-lang-review/shared';

interface RunAgentInput {
  projectName: string;
  sideALabel: string;
  sideALanguage: string;
  sideBLabel: string;
  sideBLanguage: string;
  fileAPath?: string;
  codeA?: string;
  fileBPath?: string;
  codeB?: string;
  mapping?: ArchitectureMapping;
  comparisonDescription?: string;
  focus: 'full' | 'logic' | 'security' | 'architecture';
  settings: AIProviderSettings;
}

function buildPrompt(input: RunAgentInput): string {
  const mappingContext = input.mapping
    ? `Mapping: "${input.mapping.title}" (${input.mapping.status})
Summary: ${input.mapping.summary}
Flow Steps:
${input.mapping.flowSteps
  .map((s) => `  ${s.order}. [${s.transformationType}] ${s.fromLabel} -> ${s.toLabel}: ${s.description}`)
  .join('\n')}`
    : 'No explicit mapping selected; compare the two provided files directly.';

  const userCriteria = input.comparisonDescription?.trim()
    ? `\nUser's Specific Comparison Criteria:\n"""\n${input.comparisonDescription.trim()}\n"""\nAddress every requirement mentioned above.\n`
    : '';

  return `You are a Principal Cross-Language Migration Review Agent.
Compare Legacy Architecture A (${input.sideALabel} - ${input.sideALanguage}) against Modern Architecture B (${input.sideBLabel} - ${input.sideBLanguage}) for project "${input.projectName}".
Focus area: ${input.focus}.
${userCriteria}
${mappingContext}

--- FILE A (${input.fileAPath ?? 'N/A'}) ---
${(input.codeA ?? '(not provided)').slice(0, 8000)}

--- FILE B (${input.fileBPath ?? 'N/A'}) ---
${(input.codeB ?? '(not provided)').slice(0, 8000)}

Return STRICT valid JSON (no markdown fences) matching this exact schema:
{
  "equivalenceScore": number (0-100),
  "verdict": "equivalent" | "minor_gaps" | "major_divergence",
  "executiveSummary": "Concise English architectural and logic verdict",
  "migrationFlowProof": ["Step 1 proof in English...", "Step 2..."],
  "findingsA": [
    {
      "severity": "info" | "suggestion" | "warning" | "critical",
      "category": "logic" | "architecture" | "error_handling" | "security" | "performance",
      "title": "Short English title",
      "detail": "Detailed English explanation",
      "lineRange": [startLine, endLine]
    }
  ],
  "findingsB": [
    {
      "severity": "info" | "suggestion" | "warning" | "critical",
      "category": "logic" | "architecture" | "error_handling" | "security" | "performance",
      "title": "Short English title",
      "detail": "Detailed English explanation",
      "lineRange": [startLine, endLine]
    }
  ]
}`;
}

function parseModelJson(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const jsonText = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(jsonText) as Record<string, unknown>;
}

function normalizeFindings(
  items: unknown,
  side: 'A' | 'B',
  filePath?: string
): AgentFinding[] {
  if (!Array.isArray(items)) return [];
  return items.map((item) => {
    const obj = (item ?? {}) as Record<string, unknown>;
    return {
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side,
      severity:
        obj.severity === 'critical' ||
        obj.severity === 'warning' ||
        obj.severity === 'suggestion'
          ? obj.severity
          : 'info',
      category:
        obj.category === 'architecture' ||
        obj.category === 'error_handling' ||
        obj.category === 'security' ||
        obj.category === 'performance'
          ? obj.category
          : 'logic',
      title: String(obj.title ?? 'Review Finding'),
      detail: String(obj.detail ?? ''),
      path: filePath,
      lineRange:
        Array.isArray(obj.lineRange) && obj.lineRange.length === 2
          ? [Number(obj.lineRange[0]) || 1, Number(obj.lineRange[1]) || 1]
          : undefined,
    };
  });
}

function runSmartMockAgent(input: RunAgentInput): AgentReviewReport {
  const codeA = input.codeA ?? '';
  const codeB = input.codeB ?? '';
  const findingsA: AgentFinding[] = [];
  const findingsB: AgentFinding[] = [];
  let score = 92;

  const customDesc = input.comparisonDescription?.trim();
  if (customDesc) {
    const tokens = Array.from(
      new Set(
        customDesc
          .split(/[\s,.;:!?()/\\[\]"'`]+/)
          .map((t) => t.trim())
          .filter((t) => t.length >= 3 && /[a-zA-Z0-9_]/.test(t))
      )
    ).slice(0, 12);

    const matchedInA = tokens.filter((t) =>
      codeA.toLowerCase().includes(t.toLowerCase())
    );
    const matchedInB = tokens.filter((t) =>
      codeB.toLowerCase().includes(t.toLowerCase())
    );
    const missingInB = matchedInA.filter((t) => !matchedInB.includes(t));

    if (missingInB.length > 0) {
      score -= Math.min(20, missingInB.length * 8);
      findingsB.push({
        id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
        side: 'B',
        severity: 'warning',
        category: 'logic',
        title: `Criteria check: missing ${missingInB.join(', ')} in Side B`,
        detail: `Based on your criteria ("${customDesc.slice(0, 140)}"), tokens [${missingInB.join(', ')}] appear in Side A but have no matching counterpart in Side B.`,
        path: input.fileBPath,
      });
    } else if (tokens.length > 0) {
      findingsB.push({
        id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
        side: 'B',
        severity: 'info',
        category: 'logic',
        title: 'Evaluated against custom comparison criteria',
        detail: `Checked criteria: "${customDesc}". Found ${matchedInA.length} matching references in Side A and ${matchedInB.length} in Side B.`,
        path: input.fileBPath,
      });
    }
  }

  const hasFlash50A = codeA.includes("'FLASH50'") || codeA.includes('"FLASH50"');
  const hasFlash50B = codeB.includes("'FLASH50'") || codeB.includes('"FLASH50"');
  if (hasFlash50A && !hasFlash50B) {
    score -= 22;
    findingsA.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'A',
      severity: 'warning',
      category: 'logic',
      title: 'Legacy code includes FLASH50 discount rule',
      detail:
        'Side A implements the FLASH50 promo code ($50 off orders >= $250), which is not yet present in Side B.',
      path: input.fileAPath,
      lineRange: [15, 17],
    });
    findingsB.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'B',
      severity: 'critical',
      category: 'logic',
      title: 'Missing FLASH50 coupon branch in new architecture',
      detail:
        'CalculateDiscountCents in Go only handles WELCOME10 and VIP25. Add `case "FLASH50": if subtotalCents >= 25000 { return 5000 }` before cutover.',
      path: input.fileBPath,
      lineRange: [10, 24],
    });
  }

  if (codeA.includes('float') && codeB.includes('Cents')) {
    findingsA.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'A',
      severity: 'suggestion',
      category: 'logic',
      title: 'Floating-point currency arithmetic risks rounding drift',
      detail:
        'Legacy code uses float + round(..., 2), which can accumulate 1-cent errors across multi-item orders.',
      path: input.fileAPath,
      lineRange: [1, 20],
    });
    findingsB.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'B',
      severity: 'info',
      category: 'architecture',
      title: 'Improvement: deterministic int64 cents representation',
      detail:
        'Side B standardizes currency onto int64 cents, eliminating floating-point precision bugs. Ensure API consumers align on minor units.',
      path: input.fileBPath,
      lineRange: [1, 28],
    });
  }

  if (codeA.includes('$_SESSION') || codeA.includes('base64_encode')) {
    findingsA.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'A',
      severity: 'critical',
      category: 'security',
      title: 'Unsigned base64 token coupled with PHP $_SESSION',
      detail:
        'Legacy auth generates plain base64 tokens and depends on stateful server-side $_SESSION storage, limiting horizontal scaling.',
      path: input.fileAPath,
      lineRange: [20, 24],
    });
  }

  if (codeB.includes('verifySignedJWT') && codeB.includes('return 42')) {
    score -= 15;
    findingsB.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'B',
      severity: 'critical',
      category: 'security',
      title: 'verifySignedJWT returns hardcoded stub values',
      detail:
        'Middleware separation is clean, but verifySignedJWT currently returns hardcoded userID=42 and role="admin". Wire real HMAC/RSA signature and exp verification before production.',
      path: input.fileBPath,
      lineRange: [44, 49],
    });
  }

  if (codeA.includes('beginTransaction') && codeB.includes('BeginTx')) {
    findingsA.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'A',
      severity: 'info',
      category: 'architecture',
      title: 'PDO transaction coupled to static ActiveRecord singleton',
      detail:
        'Side A couples SQL statements directly to static Database::getConnection(), making isolated unit testing difficult.',
      path: input.fileAPath,
      lineRange: [5, 36],
    });
    findingsB.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'B',
      severity: 'info',
      category: 'architecture',
      title: 'Clean Repository interface with context-aware BeginTx',
      detail:
        'Side B introduces an OrderRepository interface and uses defer tx.Rollback() for reliable rollback on early returns.',
      path: input.fileBPath,
      lineRange: [37, 68],
    });
  }

  if (findingsA.length === 0) {
    findingsA.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'A',
      severity: 'info',
      category: 'architecture',
      title: `Legacy source overview (${input.fileAPath ?? input.sideALabel})`,
      detail: `File A spans ${codeA.split(/\r?\n/).length} lines (${input.sideALanguage}). HTTP handling and domain logic are coupled; verify all error status codes against Side B.`,
      path: input.fileAPath,
      lineRange: [1, Math.min(25, Math.max(1, codeA.split(/\r?\n/).length))],
    });
  }

  if (findingsB.length === 0) {
    findingsB.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'B',
      severity: 'suggestion',
      category: 'architecture',
      title: `Target architecture evaluation (${input.fileBPath ?? input.sideBLabel})`,
      detail: `File B spans ${codeB.split(/\r?\n/).length} lines (${input.sideBLanguage}). Separation of concerns and explicit error propagation are improved; consider adding JSON contract parity tests.`,
      path: input.fileBPath,
      lineRange: [1, Math.min(25, Math.max(1, codeB.split(/\r?\n/).length))],
    });
  }

  const verdict: AgentReviewReport['verdict'] =
    score >= 85 ? 'equivalent' : score >= 65 ? 'minor_gaps' : 'major_divergence';

  const migrationFlowProof = input.mapping?.flowSteps?.length
    ? input.mapping.flowSteps.map(
        (s) => `Step ${s.order} (${s.transformationType}): ${s.fromLabel} → ${s.toLabel} — ${s.description}`
      )
    : [
        `Analyzed legacy execution path in A (${input.fileAPath ?? 'N/A'}, ${input.sideALanguage}).`,
        `Mapped layered implementation in B (${input.fileBPath ?? 'N/A'}, ${input.sideBLanguage}).`,
        'Cross-checked HTTP status codes, edge cases, and data integrity constraints across both sides.',
      ];

  return {
    id: `rev-${crypto.randomUUID().slice(0, 8)}`,
    mappingId: input.mapping?.id,
    fileA: input.fileAPath,
    fileB: input.fileBPath,
    comparisonDescription: input.comparisonDescription?.trim() || undefined,
    provider: 'mock',
    model: 'cross-lang-heuristic-v1',
    focus: input.focus,
    equivalenceScore: Math.max(0, Math.min(100, score)),
    verdict,
    executiveSummary:
      verdict === 'equivalent'
        ? `Target architecture B preserves core business logic from A (${score}/100) while improving modularity and testability.`
        : `Detected ${findingsB.filter((f) => f.severity === 'critical' || f.severity === 'warning').length} notable parity or security gap(s) between A and B (score ${score}/100). Resolve flagged items before production cutover.`,
    migrationFlowProof,
    findingsA,
    findingsB,
    createdAt: new Date().toISOString(),
  };
}

export async function runAgentReview(input: RunAgentInput): Promise<AgentReviewReport> {
  const { settings } = input;

  if (settings.provider === 'gemini' && settings.geminiApiKey) {
    const model = settings.geminiModel || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: buildPrompt(input) }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 280)}`);
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    const parsed = parseModelJson(rawText);

    return {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      mappingId: input.mapping?.id,
      fileA: input.fileAPath,
      fileB: input.fileBPath,
      comparisonDescription: input.comparisonDescription?.trim() || undefined,
      provider: 'gemini',
      model,
      focus: input.focus,
      equivalenceScore: Number(parsed.equivalenceScore ?? 80),
      verdict:
        parsed.verdict === 'equivalent' || parsed.verdict === 'major_divergence'
          ? parsed.verdict
          : 'minor_gaps',
      executiveSummary: String(parsed.executiveSummary ?? 'Completed evaluation with Gemini.'),
      migrationFlowProof: Array.isArray(parsed.migrationFlowProof)
        ? parsed.migrationFlowProof.map(String)
        : [],
      findingsA: normalizeFindings(parsed.findingsA, 'A', input.fileAPath),
      findingsB: normalizeFindings(parsed.findingsB, 'B', input.fileBPath),
      createdAt: new Date().toISOString(),
    };
  }

  if (settings.provider === 'openai' && settings.openaiApiKey) {
    const model = settings.openaiModel || 'gpt-4o-mini';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.openaiApiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'You are a cross-language code migration reviewer. Output strict JSON only.',
          },
          { role: 'user', content: buildPrompt(input) },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 280)}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawText = data.choices?.[0]?.message?.content ?? '{}';
    const parsed = parseModelJson(rawText);

    return {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      mappingId: input.mapping?.id,
      fileA: input.fileAPath,
      fileB: input.fileBPath,
      comparisonDescription: input.comparisonDescription?.trim() || undefined,
      provider: 'openai',
      model,
      focus: input.focus,
      equivalenceScore: Number(parsed.equivalenceScore ?? 80),
      verdict:
        parsed.verdict === 'equivalent' || parsed.verdict === 'major_divergence'
          ? parsed.verdict
          : 'minor_gaps',
      executiveSummary: String(parsed.executiveSummary ?? 'Completed evaluation with OpenAI.'),
      migrationFlowProof: Array.isArray(parsed.migrationFlowProof)
        ? parsed.migrationFlowProof.map(String)
        : [],
      findingsA: normalizeFindings(parsed.findingsA, 'A', input.fileAPath),
      findingsB: normalizeFindings(parsed.findingsB, 'B', input.fileBPath),
      createdAt: new Date().toISOString(),
    };
  }

  return runSmartMockAgent(input);
}
