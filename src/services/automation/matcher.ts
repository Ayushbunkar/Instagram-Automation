export type MatchMode = "exact" | "contains" | "whole_word";
export type LogicalOperator = "OR" | "AND";

export interface KeywordRule {
  id: string;
  keyword: string;
  resourceId?: string | null;
  customDmText?: string | null;
}

export interface MatchOptions {
  matchMode: MatchMode;
  logicalOperator: LogicalOperator;
  caseSensitive: boolean;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function matchSingleKeyword(
  inputText: string,
  keyword: string,
  options: Pick<MatchOptions, "matchMode" | "caseSensitive">
): boolean {
  const text = options.caseSensitive ? inputText.trim() : inputText.trim().toLowerCase();
  const target = options.caseSensitive ? keyword.trim() : keyword.trim().toLowerCase();

  if (!target || !text) return false;

  switch (options.matchMode) {
    case "exact":
      return text === target;
    case "whole_word": {
      const regex = new RegExp(`(^|\\W)${escapeRegExp(target)}(\\W|$)`, options.caseSensitive ? "" : "i");
      return regex.test(inputText);
    }
    case "contains":
    default:
      return text.includes(target);
  }
}

export function matchKeywords(
  inputText: string,
  rules: KeywordRule[],
  options: MatchOptions
): { matched: boolean; matchedRule: KeywordRule | null } {
  if (!inputText.trim() || rules.length === 0) {
    return { matched: false, matchedRule: null };
  }

  if (options.logicalOperator === "AND") {
    const allMatched = rules.every((r) => matchSingleKeyword(inputText, r.keyword, options));
    return {
      matched: allMatched,
      matchedRule: allMatched ? rules[0] : null,
    };
  }

  for (const rule of rules) {
    if (matchSingleKeyword(inputText, rule.keyword, options)) {
      return { matched: true, matchedRule: rule };
    }
  }

  return { matched: false, matchedRule: null };
}

export function shouldIgnoreActor(params: {
  actorId?: string;
  actorUsername?: string;
  ownerIgUserId: string;
  ownerUsername: string;
  ignoreOwnerComments: boolean;
  excludedUsernames: string[];
}): boolean {
  if (params.ignoreOwnerComments) {
    if (params.actorId && params.actorId === params.ownerIgUserId) return true;
    if (
      params.actorUsername &&
      params.actorUsername.toLowerCase() === params.ownerUsername.toLowerCase()
    ) {
      return true;
    }
  }

  if (params.actorUsername && params.excludedUsernames.length > 0) {
    const lowerActor = params.actorUsername.toLowerCase().replace(/^@/, "");
    const excluded = params.excludedUsernames.map((u) =>
      u.toLowerCase().trim().replace(/^@/, "")
    );
    if (excluded.includes(lowerActor)) return true;
  }

  return false;
}

export function pickPublicReply(templates: string[]): string | null {
  const valid = templates.map((t) => t.trim()).filter(Boolean);
  if (valid.length === 0) return null;
  const idx = Math.floor(Math.random() * valid.length);
  return valid[idx];
}

export function formatDmMessage(
  baseText: string,
  resources: Array<{ name: string; slug: string }>,
  appUrl: string,
  actorUsername?: string
): string {
  let text = baseText;
  if (actorUsername) {
    text = text.replace(/\{\{\s*username\s*\}\}/gi, `@${actorUsername}`);
  } else {
    text = text.replace(/\{\{\s*username\s*\}\}/gi, "there");
  }

  if (resources.length > 0) {
    const cleanBase = appUrl.replace(/\/+$/, "");
    const linksBlock = resources
      .map((r) => `${r.name}: ${cleanBase}/r/${r.slug}`)
      .join("\n");
    if (!text.includes("/r/")) {
      text = `${text.trim()}\n\n${linksBlock}`;
    }
  }

  return text.trim();
}
