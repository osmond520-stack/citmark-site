/** Decide whether a robots.txt group blocks a crawler at the site root. */

export const BOTS = [
  "GPTBot",
  "OAI-SearchBot",
  "PerplexityBot",
  "Google-Extended",
  "ClaudeBot",
];

function stripComment(line) {
  const mark = line.indexOf("#");
  return (mark === -1 ? line : line.slice(0, mark)).trim();
}

export function parseGroups(text) {
  const groups = [];
  let current = null;
  for (const raw of String(text ?? "").split(/\r?\n/)) {
    const line = stripComment(raw);
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const field = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (field === "user-agent") {
      if (!current || current.rules.length) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      continue;
    }
    if (field !== "allow" && field !== "disallow") continue;
    if (!current) {
      current = { agents: ["*"], rules: [] };
      groups.push(current);
    }
    current.rules.push({ field, value });
  }
  return groups;
}

function ruleMatches(pattern, path) {
  if (!pattern) return false;
  let body = pattern;
  let end = false;
  if (body.endsWith("$")) {
    end = true;
    body = body.slice(0, -1);
  }
  const parts = body.split("*").map(escapeRegex);
  const expression = `^${parts.join(".*")}${end ? "$" : ""}`;
  return new RegExp(expression).test(path);
}

function escapeRegex(value) {
  return value.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
}

export function pathBlocked(rules, path = "/") {
  let best = null;
  for (const rule of rules) {
    if (!rule.value) continue;
    if (!ruleMatches(rule.value, path)) continue;
    const longer = !best || rule.value.length > best.value.length;
    const same = best && rule.value.length === best.value.length;
    if (longer || (same && rule.field === "allow")) {
      best = rule;
    }
  }
  return Boolean(best && best.field === "disallow");
}

function rulesFor(groups, token) {
  const specific = groups.filter((group) => group.agents.includes(token));
  const chosen = specific.length
    ? specific
    : groups.filter((group) => group.agents.includes("*"));
  return chosen.flatMap((group) => group.rules);
}

export function fixSnippet(bot) {
  return `User-agent: ${bot}\nAllow: /\n`;
}

export function checkRobots(text) {
  const groups = parseGroups(text);
  return BOTS.map((bot) => {
    const blocked = pathBlocked(rulesFor(groups, bot.toLowerCase()), "/");
    return {
      bot,
      blocked,
      fix: blocked ? fixSnippet(bot) : "",
    };
  });
}
