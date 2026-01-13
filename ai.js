let LINEUPS = [];

// ---------- helpers ----------
function norm(s) {
  return (s || "")
    .toString()
    .toLowerCase()
    .replace(/[_\-]/g, " ")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(s) {
  const t = norm(s);
  return t ? t.split(" ").filter(Boolean) : [];
}

// tiny synonym map (extend whenever you want)
const SYN = {
  postplant: ["post", "plant", "postplant"],
  b: ["b", "bsite", "siteb", "bsite"],
  a: ["a", "asite", "sitea", "asite"],
  mid: ["mid", "middle"],
  defense: ["def", "defense", "ct"],
  attack: ["atk", "attack", "t"],
  recon: ["recon", "reconbolt", "dart"],
  shock: ["shock", "shockdart"],
  smoke: ["smoke", "smokes"],
  molly: ["molly", "incendiary", "snakebite", "hot hands", "nanoswarm"],
  flash: ["flash", "blind"],
  ult: ["ult", "ultimate"]
};

function expandTokens(tokens) {
  const out = new Set(tokens);
  for (const tok of tokens) {
    for (const [k, arr] of Object.entries(SYN)) {
      if (tok === k || arr.includes(tok)) {
        out.add(k);
        arr.forEach(x => out.add(x));
      }
    }
  }
  return Array.from(out);
}

function includesAny(hay, tokens) {
  const h = norm(hay);
  return tokens.some(t => h.includes(t));
}

function countMatches(text, tokens) {
  const h = norm(text);
  let score = 0;
  for (const t of tokens) {
    if (t.length < 2) continue;
    if (h.includes(t)) score += 1;
  }
  return score;
}

// ---------- load lineups.json ----------
async function loadLineups() {
  try {
    const res = await fetch("./lineups.json", { cache: "no-store" });
    const data = await res.json();

    // support either {lineups:[...]} or [...]
    LINEUPS = Array.isArray(data) ? data : (data.lineups || []);
  } catch (e) {
    console.error("Failed to load lineups.json", e);
    LINEUPS = [];
  }
}

// ---------- main search ----------
function searchLineups({ map, side, agent, ability, query }) {
  const qTokensRaw = tokenize(query);
  const qTokens = expandTokens(qTokensRaw);

  const hasQuery = qTokens.length > 0;

  // If user typed a lot, we still want results.
  // We'll score by matches across title/desc/tags/meta fields.
  const results = [];

  for (const item of LINEUPS) {
    const iMap = item.map || item.Map || "";
    const iSide = item.side || item.Side || "";
    const iAgent = item.agent || item.Agent || "";
    const iAbility = item.ability || item.Ability || "";

    // dropdown filters (strict but "Any" means don't filter)
    if (map && map !== "Any" && norm(iMap) !== norm(map)) continue;
    if (side && side !== "Any" && norm(iSide) !== norm(side)) continue;
    if (agent && agent !== "Any" && norm(iAgent) !== norm(agent)) continue;
    if (ability && ability !== "Any" && norm(iAbility) !== norm(ability)) continue;

    const title = item.title || item.name || "";
    const desc = item.description || item.desc || "";
    const tags = (item.tags || []).join(" ");

    const blob = [
      title,
      desc,
      tags,
      iMap,
      iSide,
      iAgent,
      iAbility,
      item.site || "",
      item.area || ""
    ].join(" ");

    let score = 0;

    // Base score for passing dropdown filters
    score += 2;

    // If query exists, score it
    if (hasQuery) {
      score += countMatches(blob, qTokens) * 3;

      // extra boost for direct agent/map/ability mentions
      score += includesAny(iAgent, qTokens) ? 4 : 0;
      score += includesAny(iMap, qTokens) ? 4 : 0;
      score += includesAny(iAbility, qTokens) ? 4 : 0;
    } else {
      // no query: still rank by "completeness"
      if (title) score += 1;
      if (desc) score += 1;
    }

    // Keep only those that have *some* relevance if query is present
    if (hasQuery && score <= 2) continue;

    results.push({ item, score });
  }

  // Sort by score desc
  results.sort((a, b) => b.score - a.score);

  return results.map(r => r.item);
}

// ---------- UI render ----------
function renderResults(list) {
  const wrap = document.getElementById("resultsList");
  const count = document.getElementById("resultsCount");
  wrap.innerHTML = "";

  count.textContent = `${list.length} results`;

  list.slice(0, 20).forEach((l) => {
    const card = document.createElement("div");
    card.className = "result-card";

    const title = document.createElement("div");
    title.className = "title";
    title.textContent = l.title || l.name || "Untitled lineup";

    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = `${l.agent || ""} • ${l.map || ""} • ${l.side || ""} • ${l.ability || ""}${l.site ? " • " + l.site : ""}`;

    const desc = document.createElement("div");
    desc.className = "meta";
    desc.style.marginTop = "6px";
    desc.textContent = l.description || l.desc || "";

    card.appendChild(title);
    card.appendChild(meta);
    if (desc.textContent.trim()) card.appendChild(desc);

    wrap.appendChild(card);
  });
}

function setAiOutput(text) {
  const out = document.getElementById("aiOutputText");
  out.textContent = text;
}

// ---------- "always return something" fallback ----------
function fallbackAny({ map, side, agent, ability }) {
  // If nothing matched query, show best items matching dropdown filters only
  const list = [];

  for (const item of LINEUPS) {
    const iMap = item.map || "";
    const iSide = item.side || "";
    const iAgent = item.agent || "";
    const iAbility = item.ability || "";

    if (map && map !== "Any" && norm(iMap) !== norm(map)) continue;
    if (side && side !== "Any" && norm(iSide) !== norm(side)) continue;
    if (agent && agent !== "Any" && norm(iAgent) !== norm(agent)) continue;
    if (ability && ability !== "Any" && norm(iAbility) !== norm(ability)) continue;

    list.push(item);
  }

  // if even dropdown filters too strict, return everything
  return list.length ? list : LINEUPS;
}

// ---------- wire up ----------
document.addEventListener("DOMContentLoaded", async () => {
  await loadLineups();

  const askBtn = document.getElementById("askAiBtn");
  const prompt = document.getElementById("aiPrompt");

  askBtn.addEventListener("click", () => {
    const map = document.getElementById("filterMap").value;
    const side = document.getElementById("filterSide").value;
    const agent = document.getElementById("filterAgent").value;
    const ability = document.getElementById("filterAbility").value;
    const q = prompt.value;

    let matches = searchLineups({ map, side, agent, ability, query: q });

    if (!matches.length) {
      // ALWAYS return something
      matches = fallbackAny({ map, side, agent, ability });

      setAiOutput(
        `No exact match for "${q}". Showing the best available lineups based on your filters instead. ` +
        `Tip: try fewer words (e.g. "Sova B post plant") or leave filters as "Any".`
      );
    } else {
      setAiOutput(
        `Found ${matches.length} matching lineup(s) for: "${q}". Showing the best results below.`
      );
    }

    renderResults(matches);
  });

  // Optional: press Enter to search (Ctrl+Enter on textarea)
  prompt.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      askBtn.click();
    }
  });

  // initial render (show something immediately)
  renderResults(LINEUPS);
  setAiOutput(`Loaded ${LINEUPS.length} lineups. Use filters or ask in natural language.`);
});
