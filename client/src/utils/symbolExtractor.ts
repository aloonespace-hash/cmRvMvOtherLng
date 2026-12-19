import type {
  HighlightColorId,
  SymbolHighlightLink,
  SymbolKind,
} from '@cross-lang-review/shared';

export interface ExtractedSymbol {
  kind: SymbolKind;
  identifier: string;
  normalized: string;
  line: number;
}

const SKIP_WORDS = new Set([
  'if',
  'for',
  'while',
  'switch',
  'return',
  'catch',
  'try',
  'else',
  'case',
  'default',
  'package',
  'import',
  'var',
  'err',
  'ctx',
  'req',
  'res',
  'this',
  'self',
  'true',
  'false',
  'null',
  'nil',
]);

function normalizeName(raw: string): string {
  return raw
    .replace(/^\$/, '')
    .replace(/^req\./i, '')
    .replace(/^this->/i, '')
    .replace(/cents$/i, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
}

export function extractSymbolsFromCode(content: string): ExtractedSymbol[] {
  const lines = content.split(/\r?\n/);
  const found: ExtractedSymbol[] = [];
  const seen = new Set<string>();

  const push = (kind: SymbolKind, identifier: string, line: number) => {
    const clean = identifier.trim();
    const norm = normalizeName(clean);
    if (!clean || norm.length < 3 || SKIP_WORDS.has(norm)) return;
    const key = `${kind}:${norm}`;
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ kind, identifier: clean, normalized: norm, line });
  };

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const line = rawLine.trim();
    if (!line || line.startsWith('//') || line.startsWith('*') || line.startsWith('#')) {
      return;
    }

    // 1. Objects / Classes / Structs / Interfaces / Types
    const classMatch = line.match(
      /^(?:export\s+)?(?:abstract\s+)?(?:class|interface|struct|enum)\s+([A-Za-z_][A-Za-z0-9_]*)/
    );
    if (classMatch) push('object', classMatch[1], lineNum);

    const goTypeMatch = line.match(
      /^type\s+([A-Za-z_][A-Za-z0-9_]*)\s+(?:struct|interface)\b/
    );
    if (goTypeMatch) push('object', goTypeMatch[1], lineNum);

    // 2. Methods / Functions
    const phpJsFnMatch = line.match(
      /(?:public|private|protected|static|async|export)?\s*function\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/
    );
    if (phpJsFnMatch) push('method', phpJsFnMatch[1], lineNum);

    const goFnMatch = line.match(
      /^func\s+(?:\([^)]*\)\s*)?([A-Za-z_][A-Za-z0-9_]*)\s*\(/
    );
    if (goFnMatch) push('method', goFnMatch[1], lineNum);

    const pyFnMatch = line.match(/^(?:async\s+)?def\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
    if (pyFnMatch) push('method', pyFnMatch[1], lineNum);

    // 3. Variables (PHP $var, Go := / var, JS/TS const/let)
    const phpVarMatch = line.match(/(\$[A-Za-z_][A-Za-z0-9_]*)\s*=/);
    if (phpVarMatch) push('variable', phpVarMatch[1], lineNum);

    const goVarMatch = line.match(/^([A-Za-z_][A-Za-z0-9_]*)(?:,\s*[A-Za-z_][A-Za-z0-9_]*)?\s*:=/);
    if (goVarMatch) push('variable', goVarMatch[1], lineNum);

    const goDeclMatch = line.match(/^var\s+([A-Za-z_][A-Za-z0-9_]*)\s+[A-Za-z0-9_*[\].]+/);
    if (goDeclMatch) push('variable', goDeclMatch[1], lineNum);

    const jsVarMatch = line.match(/^(?:const|let|var)\s+([A-Za-z_][A-Za-z0-9_]*)\s*=/);
    if (jsVarMatch) push('variable', jsVarMatch[1], lineNum);
  });

  return found;
}

const KIND_DEFAULT_COLOR: Record<SymbolKind, HighlightColorId> = {
  method: 'violet',
  object: 'cyan',
  variable: 'emerald',
};

export function autoMatchFileSymbols(
  fileAPath: string,
  codeA: string,
  fileBPath: string,
  codeB: string
): SymbolHighlightLink[] {
  const symsA = extractSymbolsFromCode(codeA);
  const symsB = extractSymbolsFromCode(codeB);
  const links: SymbolHighlightLink[] = [];

  for (const sA of symsA) {
    const matchB = symsB.find(
      (sB) =>
        sB.kind === sA.kind &&
        (sB.normalized === sA.normalized ||
          (sA.normalized.length >= 4 &&
            (sB.normalized.includes(sA.normalized) ||
              sA.normalized.includes(sB.normalized))))
    );
    if (matchB) {
      links.push({
        id: `auto-${sA.kind}-${sA.normalized}-${sA.line}`,
        kind: sA.kind,
        label: `${sA.identifier} → ${matchB.identifier}`,
        color: KIND_DEFAULT_COLOR[sA.kind],
        note: `Auto-matched ${sA.kind} between ${fileAPath.split('/').pop()} and ${fileBPath.split('/').pop()}.`,
        sourceA: {
          path: fileAPath,
          line: sA.line,
          identifier: sA.identifier,
        },
        targetsB: [
          {
            path: fileBPath,
            line: matchB.line,
            identifier: matchB.identifier,
          },
        ],
      });
    }
  }

  return links;
}

export interface TokenLocation {
  line: number;
  startColumn: number;
  endColumn: number;
}

/**
 * Finds the exact column range of `identifier` on or near `preferredLine`
 * so Monaco can highlight the exact method, object, or variable token inline.
 */
export function locateTokenInContent(
  content: string,
  preferredLine: number,
  identifier: string
): TokenLocation {
  const lines = content.split(/\r?\n/);
  const clampedLine = Math.max(1, Math.min(lines.length, preferredLine));
  const needle = identifier.trim();

  const searchOrder = [
    clampedLine,
    clampedLine - 1,
    clampedLine + 1,
    clampedLine - 2,
    clampedLine + 2,
  ].filter((n) => n >= 1 && n <= lines.length);

  for (const ln of searchOrder) {
    const text = lines[ln - 1] ?? '';
    const idx = text.indexOf(needle);
    if (idx !== -1) {
      return {
        line: ln,
        startColumn: idx + 1,
        endColumn: idx + 1 + needle.length,
      };
    }
  }

  // Fallback to non-whitespace span of preferredLine
  const fallbackText = lines[clampedLine - 1] ?? '';
  const firstNonSpace = fallbackText.search(/\S/);
  return {
    line: clampedLine,
    startColumn: firstNonSpace >= 0 ? firstNonSpace + 1 : 1,
    endColumn: Math.max(2, fallbackText.length + 1),
  };
}
