const N = [
  ["me", "Sushma", 300, 205, "#a9dfbb", "I build production LLM agents, enterprise retrieval and recommendation systems at Strategy (formerly MicroStrategy). I live in Fairfax, Virginia.", "experience engineer", "https://linkedin.com/in/sushr06"],
  ["strategy", "Strategy", 112, 105, "#8cb6ee", "Production LLM agents, retrieval and dashboard recommendations at Strategy in Tysons, Virginia, since June 2025.", "agents engineering production experience work career", "#experience"],
  ["memory", "Memory", 65, 240, "#8cb6ee", "Cut per-turn memory latency 58%, from 910 ms to 385 ms, in a ClickHouse-backed system. Moved summarization off the request path and parallelized entity extraction and vector search. Added source-aware retrieval and cross-session preferences.", "agents latency reliability", "Sushma_Ganapuram_Resume.pdf"],
  ["cache", "Caching", 150, 340, "#8cb6ee", "Cut cache-hit latency 80%, from about 200 ms to 40 ms, and resolved 10 production defects with Redis response reuse, semantic matching and SQL validation.", "reliability performance latency", "Sushma_Ganapuram_Resume.pdf"],
  ["vault", "vault-mcp", 463, 100, "#eac68d", "Vault-MCP combines BM25 and dense retrieval with reciprocal rank fusion. On 29 labeled queries, hybrid Recall@3 reached 100%, compared with 94.8% for keyword-only and 93.1% for vector-only retrieval. Evaluation runs in CI.", "retrieval search evaluation mcp", "https://github.com/sush06/vault-mcp"],
  ["poly", "PolyQuery", 520, 245, "#eac68d", "Fine-tuned Qwen3-4B with QLoRA for PolyQuery. Strict planning accuracy rose from 45% to 66.25% and dependency-binding accuracy from 10% to 80% versus the base model. Typed execution DAGs span SQL, graph and statistical backends with deterministic validation, authorization and read-only execution. Verified with 700 regression tests.", "graph traversal planning agents retrieval", "https://medium.com/@sushr06/building-polyquery-what-a-local-llm-planner-got-right-and-wrong-8beb2c862899"],
  ["eval", "Benchmark", 300, 57, "#c7a9e8", "Benchmarked Strategy Mosaic on 17 insurance analytics questions across 28 tables. Mosaic answered 17/17 correctly versus 15/17 for direct text-to-SQL, with 37% lower estimated per-query LLM cost.", "evaluation benchmark accuracy cost reliability", "#experience"],
  ["writing", "Writing", 430, 350, "#c7a9e8", "Technical writing about AI harnesses, system design and evaluation.", "research articles agents reliability evaluation", "https://medium.com/@sushr06"],
  ["teach", "Teaching", 290, 365, "#8cb6ee", "Taught regression, hypothesis testing and measurement uncertainty in 15 physics lab sections (about 300 enrollments) at George Mason University.", "education statistics communication experience teaching", "#gmu"],
  ["dash", "Dashboards", 65, 28, "#8cb6ee", "Built production ReAct and ReWOO agents in Python and LangGraph with specialist routing, parallel tool calls, result deduplication, structured outputs and per-tool telemetry.", "visualization charts fastapi agents dashboard", "#experience"],
  ["mcp", "Enterprise MCP", 160, 450, "#8cb6ee", "Owned 10+ customer escalations involving OAuth 2.0/PKCE, authorization, model discovery and query execution. Added 16 structured error codes, request tracing, session rate limiting and tool guidance across two MCP servers.", "mcp rag tools retrieval production", "#experience"],
  ["migration", "Migration", 65, 390, "#8cb6ee", "Owned a full-stack prompt migration tool (FastAPI, React/TypeScript). Raised async batch capacity from 50 to 500 prompts per request and cut validation failures 75-90% with deduplication, constraint checks and a diff preview.", "prompt engineering evaluation migration models", "#experience"],
  ["mytiki", "MyTiki", 80, 545, "#8cb6ee", "Consolidated over one million privacy-consent records using AWS Glue, Athena and entity resolution. Built S3 and Lambda ingestion to keep dashboard data under five minutes old.", "aws data analyst entity resolution internship experience", "#mytiki"],
  ["sticsoft", "Sticsoft", 490, 540, "#8cb6ee", "Built secure ASP.NET Core APIs with JWT authentication and SQL Server workflows for a healthcare appointment-booking app. Indexing and leaner Entity Framework Core queries cut retrieval time about 15%.", "software engineering full stack sql aspnet experience", "#sticsoft"],
  ["recommend", "Recommenders", 330, 465, "#8cb6ee", "Engineered two-tower recommender features and per-user temporal validation. Team results: +15 pp new-user discovery, 44% lower time to first meaningful use, +5 pp engagement and +2 pp business-action completion.", "recommendation recommendations recommender recommenders ranking embeddings tf idf dashboards cold start", "Sushma_Ganapuram_Resume.pdf"],
  ["graphrag", "GraphRAG", 475, 425, "#8cb6ee", "Extended multi-hop retrieval across metadata, concepts and policies. Added an interactive trace showing how each query traversed the graph.", "graphrag debugger graph retrieval traversal metadata policies", "Sushma_Ganapuram_Resume.pdf"],
  ["edu", "Education", 300, 545, "#8cb6ee", "M.S. Data Analytics at George Mason University (GPA 3.78/4.0) and B.Tech. Computer Science at Keshav Memorial Institute of Technology. Won first place in the 2024 PatriotHacks MetroStar Track for real-time object detection with AWS Rekognition and YOLOv5.", "education degree awards hackathon gpa recognition", "Sushma_Ganapuram_Resume.pdf"]
].map(([id, name, x, y, color, desc, tags, url]) => ({ id, name, x, y, color, desc, tags, url }));

const E = [
  ["strategy", "recommend"], ["recommend", "dash"], ["strategy", "graphrag"], ["graphrag", "mcp"],
  ["me", "edu"], ["edu", "teach"], ["me", "strategy"], ["me", "vault"], ["me", "poly"], ["me", "eval"],
  ["me", "writing"], ["me", "teach"], ["strategy", "memory"], ["strategy", "cache"], ["strategy", "eval"],
  ["vault", "eval"], ["vault", "poly"], ["poly", "writing"], ["poly", "eval"], ["cache", "memory"],
  ["strategy", "dash"], ["strategy", "mcp"], ["strategy", "migration"], ["migration", "eval"],
  ["mcp", "vault"], ["me", "mytiki"], ["me", "sticsoft"]
];

const by = (id) => N.find((n) => n.id === id);
const $ = (id) => document.getElementById(id);
const tokens = (s) => s.toLowerCase().match(/[a-z0-9]+/g) || [];

function rank(q) {
  const ts = [...new Set(tokens(q))].filter((t) => !["a", "the", "what", "how", "do", "you", "is", "my", "in", "and", "ai"].includes(t));
  return N.map((n) => ({
    id: n.id,
    score: ts.reduce((s, t) => s + 3 * tokens(n.tags).filter((x) => x === t).length + 2 * tokens(n.name).filter((x) => x === t).length + tokens(n.desc).filter((x) => x === t).length, 0)
  })).filter((n) => n.score).sort((a, b) => b.score - a.score).slice(0, 3);
}

function bfs(seeds, depth) {
  const paths = new Map(seeds.map((s) => [s, [s]]));
  const queue = [...seeds];
  while (queue.length) {
    const a = queue.shift();
    const p = paths.get(a);
    if (p.length - 1 >= depth) continue;
    for (const [x, y] of E) {
      const b = x === a ? y : y === a ? x : null;
      if (b && !paths.has(b)) {
        paths.set(b, [...p, b]);
        queue.push(b);
      }
    }
  }
  return paths;
}

function svgEl(tag, attrs, parent) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent.append(e);
  return e;
}

function draw(paths = null, seeds = []) {
  const g = $("graph");
  if (!g) return;
  g.replaceChildren();
  for (const [a, b] of E) {
    const x = by(a);
    const y = by(b);
    const on = paths && (paths.get(a)?.at(-2) === b || paths.get(b)?.at(-2) === a);
    svgEl("line", { x1: x.x, y1: x.y, x2: y.x, y2: y.y, stroke: on ? "#d8b875" : "#3d5346", "stroke-width": on ? 2.5 : 1, opacity: paths && !on ? 0.25 : 1 }, g);
  }
  for (const n of N) {
    const p = svgEl("g", { class: "node", tabindex: 0, role: "button", "aria-label": n.name, opacity: !paths || paths.has(n.id) ? 1 : 0.2 }, g);
    svgEl("circle", { cx: n.x, cy: n.y, r: n.id === "me" ? 23 : 15, fill: "#102018", stroke: n.color, "stroke-width": seeds.includes(n.id) ? 4 : 2 }, p);
    const t = svgEl("text", { x: n.x, y: n.y + 36, fill: "#f5f1e6", "text-anchor": "middle", "font-size": 14 }, p);
    t.textContent = n.name;
    p.onclick = () => run([n.id]);
    p.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        run([n.id]);
      }
    };
  }
}

function text(tag, s, parent, cls) {
  const e = document.createElement(tag);
  e.textContent = s;
  if (cls) e.className = cls;
  parent.append(e);
  return e;
}

function link(n, p) {
  if (n.url) {
    const a = text("a", "Read source ↗", p);
    a.href = n.url;
  }
}

function run(seeds) {
  if (!$("mode") || !$("depth") || !$("results") || !$("trace")) return;
  const start = performance.now();
  const depth = $("mode").value === "graph" ? Number($("depth").value) : 0;
  const paths = bfs(seeds, depth);
  if (!seeds.length) draw();
  else draw(paths, seeds);
  const r = $("results");
  r.replaceChildren();
  text("h3", seeds.length ? "Retrieved evidence" : "No matching evidence", r);
  for (const [id, path] of paths) {
    const n = by(id);
    const d = text("div", "", r, "result");
    text("strong", n.name, d);
    text("p", n.desc, d);
    text("small", path.map((x) => by(x).name).join(" → "), d);
    d.append(document.createElement("br"));
    link(n, d);
  }
  $("trace").textContent = `${seeds.length} seed(s) · ${depth} hop(s) · ${paths.size} nodes · ${(performance.now() - start).toFixed(1)} ms (retrieval + rendering)`;
}

function search() {
  if (!$("query")) return;
  run(rank($("query").value).map((x) => x.id));
}

function fillProjects() {
  const root = $("projects");
  if (!root || root.children.length) return;
  const vault = by("vault");
  const poly = by("poly");
  const cards = [
    {
      node: vault,
      kicker: "Retrieval",
      problem: "Keyword-only and vector-only retrieval each missed labeled queries.",
      work: vault.desc,
      outcome: "Hybrid Recall@3 reached 100% on 29 labeled queries, compared with 94.8% for keyword-only and 93.1% for vector-only retrieval. Evaluation runs in CI."
    },
    {
      node: poly,
      kicker: "Planning",
      problem: "A local LLM planner needed stronger typed plans across SQL, graph, and statistical backends.",
      work: poly.desc,
      outcome: "Strict planning accuracy rose from 45% to 66.25% and dependency-binding accuracy from 10% to 80% versus the base model. Verified with 700 regression tests."
    }
  ];
  for (const card of cards) {
    const article = text("article", "", root, "card project-card");
    text("p", card.kicker, article, "tag");
    text("h3", card.node.name === "vault-mcp" ? "Vault-MCP" : card.node.name, article);
    text("h4", "Problem", article);
    text("p", card.problem, article);
    text("h4", "What I did", article);
    text("p", card.work, article);
    text("h4", "Outcome", article);
    text("p", card.outcome, article);
    link(card.node, article);
  }
}

function fillArticles() {
  const root = $("articles");
  if (!root || root.children.length) return;
  for (const [name, url] of [
    ["AI harnesses and model capabilities", "https://medium.com/@sushr06/if-models-keep-getting-better-do-ai-harnesses-become-less-important-or-more-5450a71461c4"],
    ["Building PolyQuery: what a local planner got right and wrong", by("poly").url],
    ["More engineering notes", by("writing").url]
  ]) {
    const d = text("article", "", root, "card");
    text("h3", name, d);
    link({ url }, d);
  }
}

if ($("search")) {
  $("search").onsubmit = (e) => {
    e.preventDefault();
    search();
  };
}

if ($("examples")) {
  $("examples").onclick = (e) => {
    if (e.target.tagName !== "BUTTON") return;
    if (e.target.id === "reset") {
      if ($("query")) $("query").value = "";
      draw();
      if ($("results")) $("results").textContent = "Select a topic or node.";
      if ($("trace")) $("trace").textContent = "Ready.";
    } else {
      if ($("query")) $("query").value = e.target.textContent;
      search();
    }
  };
}

fillProjects();
fillArticles();
draw();
