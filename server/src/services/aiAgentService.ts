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
    ? `\nUser's Specific Comparison Criteria / Description:\n"""\n${input.comparisonDescription.trim()}\n"""\nMake sure to directly address every point in the user's description above.\n`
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
  "executiveSummary": "Vietnamese concise architectural & logic verdict",
  "migrationFlowProof": ["Step 1 proof in Vietnamese...", "Step 2..."],
  "findingsA": [
    {
      "severity": "info" | "suggestion" | "warning" | "critical",
      "category": "logic" | "architecture" | "error_handling" | "security" | "performance",
      "title": "Short Vietnamese title",
      "detail": "Detailed Vietnamese explanation",
      "lineRange": [startLine, endLine]
    }
  ],
  "findingsB": [
    {
      "severity": "info" | "suggestion" | "warning" | "critical",
      "category": "logic" | "architecture" | "error_handling" | "security" | "performance",
      "title": "Short Vietnamese title",
      "detail": "Detailed Vietnamese explanation",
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
      title: String(obj.title ?? 'Nhận xét đánh giá'),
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

  // Heuristic 0: User-supplied comparison description matching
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
        title: `Đối chiếu theo mô tả: chưa thấy ${missingInB.join(', ')} bên B`,
        detail: `Theo mô tả yêu cầu ("${customDesc.slice(0, 140)}"), các từ khóa [${missingInB.join(', ')}] xuất hiện trong mã nguồn A nhưng chưa tìm thấy tương ứng rõ ràng trong file B.`,
        path: input.fileBPath,
      });
    } else if (tokens.length > 0) {
      findingsB.push({
        id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
        side: 'B',
        severity: 'info',
        category: 'logic',
        title: 'Đối chiếu theo mô tả yêu cầu so sánh',
        detail: `Đã kiểm tra yêu cầu: "${customDesc}". Tìm thấy ${matchedInA.length} điểm khớp bên A và ${matchedInB.length} điểm khớp bên B.`,
        path: input.fileBPath,
      });
    }
  }

  // Heuristic 1: Coupon / business rule parity (e.g. FLASH50 string literal in code)
  const hasFlash50A = codeA.includes("'FLASH50'") || codeA.includes('"FLASH50"');
  const hasFlash50B = codeB.includes("'FLASH50'") || codeB.includes('"FLASH50"');
  if (hasFlash50A && !hasFlash50B) {
    score -= 22;
    findingsA.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'A',
      severity: 'warning',
      category: 'logic',
      title: 'Quy tắc mã giảm giá FLASH50 tồn tại ở bản cũ',
      detail:
        'Mã nguồn A có xử lý mã khuyến mãi FLASH50 (giảm $50 cho đơn từ $250) nhưng chưa thấy xuất hiện trong mã nguồn B.',
      path: input.fileAPath,
      lineRange: [15, 17],
    });
    findingsB.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'B',
      severity: 'critical',
      category: 'logic',
      title: 'Thiếu nhánh xử lý coupon FLASH50 bên kiến trúc mới',
      detail:
        'Hàm CalculateDiscountCents bên Go chỉ xử lý WELCOME10 và VIP25. Nếu release sẽ làm mất ưu đãi FLASH50 của khách hàng. Đề xuất bổ sung case "FLASH50" (subtotalCents >= 25000 -> return 5000).',
      path: input.fileBPath,
      lineRange: [10, 24],
    });
  }

  // Heuristic 2: Float vs Integer cents
  if (codeA.includes('float') && codeB.includes('Cents')) {
    findingsA.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'A',
      severity: 'suggestion',
      category: 'logic',
      title: 'Tính toán tiền tệ bằng kiểu float có rủi ro sai số làm tròn',
      detail:
        'Kiến trúc cũ dùng float + round(..., 2), có thể lệch 1 cent với các phép cộng dồn nhiều dòng sản phẩm.',
      path: input.fileAPath,
      lineRange: [1, 20],
    });
    findingsB.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'B',
      severity: 'info',
      category: 'architecture',
      title: 'Nâng cấp tốt: chuyển sang đơn vị cents (int64)',
      detail:
        'Kiến trúc mới chuẩn hóa đơn vị tiền sang int64 cents giúp loại bỏ sai số dấu phẩy động. Lưu ý đảm bảo API gateway hoặc client đổi đơn vị đồng nhất khi chuyển đổi.',
      path: input.fileBPath,
      lineRange: [1, 28],
    });
  }

  // Heuristic 3: Session vs Stateless JWT
  if (codeA.includes('$_SESSION') || codeA.includes('base64_encode')) {
    findingsA.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'A',
      severity: 'critical',
      category: 'security',
      title: 'Token base64 không có chữ ký số & phụ thuộc PHP Session',
      detail:
        'Mã nguồn A tạo token bằng base64_encode thuần và lưu trạng thái vào $_SESSION, rất dễ bị giả mạo và khó scale ngang.',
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
      title: 'Hàm verifySignedJWT đang dùng giá trị hardcode',
      detail:
        'Middleware mới đã tách tầng xác thực tốt, nhưng verifySignedJWT đang trả về userID=42 cố định. Cần nối thư viện xác thực chữ ký HMAC/RSA và kiểm tra exp claim trước khi lên production.',
      path: input.fileBPath,
      lineRange: [44, 49],
    });
  }

  // Heuristic 4: Transaction / Error handling
  if (codeA.includes('beginTransaction') && codeB.includes('BeginTx')) {
    findingsA.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'A',
      severity: 'info',
      category: 'architecture',
      title: 'PDO Transaction lồng trực tiếp trong ActiveRecord static',
      detail:
        'Tầng Model bên A vừa định nghĩa truy vấn SQL vừa gọi static singleton Database::getConnection(), khó viết unit test cô lập.',
      path: input.fileAPath,
      lineRange: [5, 36],
    });
    findingsB.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'B',
      severity: 'info',
      category: 'architecture',
      title: 'Tách Repository Interface + defer tx.Rollback() chuẩn Go',
      detail:
        'Kiến trúc B dùng context-aware BeginTx và interface OrderRepository giúp dễ mock test và tự động rollback khi gặp lỗi sớm.',
      path: input.fileBPath,
      lineRange: [37, 68],
    });
  }

  // Fallback general findings so every pair gets useful dual-side insight
  if (findingsA.length === 0) {
    findingsA.push({
      id: `fnd-${crypto.randomUUID().slice(0, 8)}`,
      side: 'A',
      severity: 'info',
      category: 'architecture',
      title: `Phân tích nguồn cũ (${input.fileAPath ?? input.sideALabel})`,
      detail: `File A dài ${codeA.split(/\r?\n/).length} dòng (${input.sideALanguage}). Logic nghiệp vụ và xử lý HTTP/DB đang gắn chặt theo kiểu nguyên khối, cần đối chiếu từng nhánh trả về mã lỗi HTTP.`,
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
      title: `Đánh giá kiến trúc mới (${input.fileBPath ?? input.sideBLabel})`,
      detail: `File B dài ${codeB.split(/\r?\n/).length} dòng (${input.sideBLanguage}). Cấu trúc phân tầng rõ ràng hơn và có xử lý lỗi tường minh. Nên bổ sung contract test so sánh response JSON với bản A.`,
      path: input.fileBPath,
      lineRange: [1, Math.min(25, Math.max(1, codeB.split(/\r?\n/).length))],
    });
  }

  const verdict: AgentReviewReport['verdict'] =
    score >= 85 ? 'equivalent' : score >= 65 ? 'minor_gaps' : 'major_divergence';

  const migrationFlowProof = input.mapping?.flowSteps?.length
    ? input.mapping.flowSteps.map(
        (s) => `Bước ${s.order} (${s.transformationType}): ${s.fromLabel} → ${s.toLabel} — ${s.description}`
      )
    : [
        `Đọc luồng xử lý gốc tại A (${input.fileAPath ?? 'N/A'}) với ngôn ngữ ${input.sideALanguage}.`,
        `Ánh xạ cấu trúc sang kiến trúc phân tầng tại B (${input.fileBPath ?? 'N/A'}) bằng ${input.sideBLanguage}.`,
        'Đối chiếu mã trạng thái HTTP, quy tắc nghiệp vụ biên và tính toàn vẹn dữ liệu giữa 2 bên.',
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
        ? `Kiến trúc B bảo toàn tốt logic cốt lõi từ A (${score}/100) đồng thời cải thiện khả năng tách lớp và kiểm thử.`
        : `Phát hiện ${findingsB.filter((f) => f.severity === 'critical' || f.severity === 'warning').length} điểm lệch quan trọng giữa A và B (điểm tương đương ${score}/100). Cần xử lý các cảnh báo trước khi chuyển lưu lượng thực tế.`,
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
      executiveSummary: String(parsed.executiveSummary ?? 'Đã hoàn tất đánh giá bằng Gemini.'),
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
      executiveSummary: String(parsed.executiveSummary ?? 'Đã hoàn tất đánh giá bằng OpenAI.'),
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
