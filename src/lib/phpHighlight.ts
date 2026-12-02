/* Small PHP tokenizer for display only. Line-by-line; multi-line block comments are shown plain. */

export type TokenKind = "comment" | "string" | "variable" | "number" | "keyword" | "fn" | "op" | "text";

export interface Token {
  kind: TokenKind;
  text: string;
}

const PATTERN = new RegExp(
  [
    String.raw`(?<comment>\/\/.*|#.*|\/\*.*?\*\/)`,
    String.raw`(?<string>'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")`,
    String.raw`(?<variable>\$[A-Za-z_]\w*)`,
    String.raw`(?<number>\b\d+(?:\.\d+)?\b)`,
    String.raw`(?<keyword>\b(?:function|public|protected|private|static|class|extends|implements|return|if|else|elseif|foreach|as|new|null|true|false|use|namespace|fn|array|void|int|string|bool|throw|try|catch|echo)\b)`,
    String.raw`(?<fn>[A-Za-z_]\w*(?=\s*\())`,
    String.raw`(?<op>->|::|=>|\?->|[=!<>+\-*/%&|.]+)`,
    String.raw`(?<ident>[A-Za-z_]\w*)`,
    String.raw`(?<any>[\s\S])`,
  ].join("|"),
  "g",
);

const KINDS: TokenKind[] = ["comment", "string", "variable", "number", "keyword", "fn", "op", "text", "text"];

export function tokenizePhp(line: string): Token[] {
  const tokens: Token[] = [];
  for (const match of line.matchAll(PATTERN)) {
    const groups = match.groups ?? {};
    const kind = KINDS.find((k) => groups[k] !== undefined) ?? "text";
    const last = tokens[tokens.length - 1];
    // Merge adjacent plain characters so the DOM stays small.
    if (kind === "text" && last?.kind === "text") last.text += match[0];
    else tokens.push({ kind, text: match[0] });
  }
  return tokens;
}

export const TOKEN_CLASS: Record<TokenKind, string> = {
  comment: "italic text-slate-500",
  string: "text-[#a5d6a7]",
  variable: "text-[#9cdcfe]",
  number: "text-[#f9ae77]",
  keyword: "text-[#c792ea]",
  fn: "text-[#82aaff]",
  op: "text-[#89ddff]",
  text: "text-slate-200",
};
