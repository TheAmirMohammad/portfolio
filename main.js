const $ = (s) => document.querySelector(s);
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
const html = document.documentElement;

// theme toggle (saved choice wins over system)
const dark = () => html.dataset.theme ? html.dataset.theme === "dark" : matchMedia("(prefers-color-scheme:dark)").matches;
const themeBtn = $("#theme");
const label = () => (themeBtn.textContent = dark() ? "light" : "dark");
try { const t = localStorage.theme; if (t) html.dataset.theme = t; } catch {}
label();
themeBtn.onclick = () => {
  html.dataset.theme = dark() ? "light" : "dark";
  try { localStorage.theme = html.dataset.theme; } catch {}
  label();
};

// rotating headline word
const rot = [...document.querySelectorAll("#rot i")];
let w = 0;
if (!still) setInterval(() => {
  rot[w].classList.remove("on");
  w = (w + 1) % rot.length;
  rot[w].classList.add("on");
}, 2600);

// ClickGuard playground
const pipe = $("#pipe"), log = $("#log"), count = $("#count");
const nodes = [...pipe.querySelectorAll(".node")];
const pkt = Object.assign(document.createElement("i"), { className: "pkt" });
pkt.hidden = true; pipe.append(pkt);
let ok = 0, bad = 0;
const HOP = 260;
const cx = (n) => n.offsetLeft + n.offsetWidth / 2 - 4;
const id = () => Math.random().toString(16).slice(2, 6);

function line(html) {
  const d = document.createElement("div"); d.innerHTML = html; log.append(d);
  while (log.children.length > 5) log.firstChild.remove();
}
function send(bot) {
  const stop = bot ? 2 : nodes.length - 1;
  if (!still && pkt.offsetParent !== null) {
    pkt.hidden = false;
    pkt.animate([{ transform: `translateX(${cx(nodes[0])}px)`, opacity: 1 }, { transform: `translateX(${cx(nodes[stop])}px)`, opacity: 0.2 }],
      { duration: stop * HOP, easing: "linear", fill: "forwards" });
  }
  for (let i = 0; i <= stop; i++) setTimeout(() => {
    const n = nodes[i], blocked = bot && i === stop;
    n.classList.add(blocked ? "no" : "on");
    setTimeout(() => n.classList.remove("on", "no"), 380);
  }, i * HOP);
  setTimeout(() => {
    const c = id();
    if (bot) { bad++; line(`<span class="t">click</span> id=${c} <span class="t">-&gt;</span> stream <span class="t">-&gt;</span> rules <span class="bad">BLOCK velocity</span> <span class="t">-&gt;</span> dropped`); }
    else { ok++; line(`<span class="t">click</span> id=${c} <span class="ok">accepted</span> <span class="t">-&gt;</span> stream <span class="t">-&gt;</span> rules <span class="ok">pass</span> <span class="t">-&gt;</span> score 0.0${1 + Math.floor(Math.random() * 8)} <span class="t">-&gt;</span> stored`); }
    count.textContent = `accepted ${ok} / blocked ${bad}`;
  }, stop * HOP + 120);
}
let last = 0;
document.querySelectorAll("[data-send]").forEach((b) => b.onclick = () => {
  last = Date.now();
  const k = b.dataset.send;
  if (k === "burst") for (let i = 0; i < 20; i++) setTimeout(() => send(Math.random() < 0.2), i * 90);
  else send(k === "bot");
});
let seen = false;
new IntersectionObserver((e) => (seen = e[0].isIntersecting)).observe(pipe);
if (!still) setInterval(() => { if (seen && Date.now() - last > 4000) send(Math.random() < 0.2); }, 2400);

// copy email
$("#copy").onclick = async (e) => {
  try { await navigator.clipboard.writeText("the.am.sohrabi@gmail.com"); e.target.textContent = "Copied"; }
  catch { e.target.textContent = "the.am.sohrabi@gmail.com"; }
  setTimeout(() => (e.target.textContent = "Copy email"), 1600);
};

// ---- extra demos ----
const feed = (el, html, max = 5) => {
  const d = document.createElement("div"); d.innerHTML = html; el.append(d);
  while (el.children.length > max) el.firstChild.remove();
};

// Gatekeeper: token bucket + breaker failover
{
  const out = $("#gate-out"), tok = $("#gate-tok"), down = $("#gate-down");
  let t = 5, n = 0;
  const show = () => (tok.textContent = `tokens ${t}/5`);
  setInterval(() => { if (t < 5) { t++; show(); } }, 1000);
  $("#gate-send").onclick = () => {
    const id = `req-${String(++n).padStart(2, "0")}`;
    if (t < 1) return feed(out, `<span class="t">${id}</span> <span class="bad">429</span> rate limited, retry in 1s`);
    t--; show();
    feed(out, down.checked
      ? `<span class="t">${id}</span> <span class="bad">anthropic 503</span> <span class="t">-&gt;</span> breaker open <span class="t">-&gt;</span> gemini <span class="ok">200</span>`
      : `<span class="t">${id}</span> anthropic <span class="ok">200</span>`);
  };
}

// DocsQA: reciprocal rank fusion
{
  const docs = ["Auth setup", "Rate limits", "Webhooks", "Retries", "Streaming", "Pagination"];
  const out = $("#rrf-out");
  const shuf = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  const col = (title, items) => `<div><h4>${title}</h4><ol>${items.join("")}</ol></div>`;
  const run = () => {
    const a = shuf(docs).slice(0, 4), b = shuf(docs).slice(0, 4), s = {};
    [a, b].forEach((l) => l.forEach((d, i) => (s[d] = (s[d] || 0) + 1 / (60 + i + 1))));
    const fused = Object.entries(s).sort((p, q) => q[1] - p[1]);
    out.innerHTML =
      col("full-text", a.map((d) => `<li>${d}</li>`)) +
      col("vector", b.map((d) => `<li>${d}</li>`)) +
      col("fused", fused.slice(0, 4).map(([d, v], i) => `<li class="${i ? "" : "top"}">${d} <span class="t">${v.toFixed(4)}</span></li>`));
  };
  $("#rrf-go").onclick = run; run();
}

// EconoSim: hash-chained ledger (FNV-1a, demo only)
{
  const out = $("#led-out"), state = $("#led-state");
  const who = ["player", "shop", "treasury"];
  const fnv = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(16).padStart(8, "0"); };
  const hash = (b, prev) => fnv(`${prev}|${b.from}|${b.to}|${b.amt}`);
  let chain;
  const rand = () => { const f = Math.floor(Math.random() * 3); return { from: who[f], to: who[(f + 1 + Math.floor(Math.random() * 2)) % 3], amt: 5 + Math.floor(Math.random() * 90) }; };
  const add = () => { const prev = chain.length ? chain[chain.length - 1].hash : "00000000", b = rand(); b.hash = hash(b, prev); chain.push(b); };
  const reset = () => { chain = []; add(); add(); add(); render(); };
  function render() {
    let prev = "00000000", broken = -1;
    out.innerHTML = chain.map((b, i) => {
      const good = broken < 0 && hash(b, prev) === b.hash;
      if (!good && broken < 0) broken = i;
      const row = `<span class="t">#${i + 1}</span> ${b.from}-&gt;${b.to} ${String(b.amt).padStart(4)} gold <span class="t">${b.hash}</span> ${good ? '<span class="ok">ok</span>' : '<span class="bad">bad</span>'}`;
      prev = b.hash; return `<div>${row}</div>`;
    }).slice(-5).join("");
    state.textContent = broken < 0 ? "chain valid" : `broken at #${broken + 1}`;
  }
  $("#led-add").onclick = () => { add(); render(); };
  $("#led-bad").onclick = () => { chain[Math.floor(Math.random() * chain.length)].amt += 1000; render(); };
  $("#led-reset").onclick = reset;
  reset();
}

// QueryDoctor: plan before / after
{
  const btn = $("#qd-go"), out = $("#qd-out");
  const q = `<span class="t">EXPLAIN</span> SELECT * FROM orders WHERE user_id = 42;\n`;
  const views = [
    q + `<span class="bad">Seq Scan</span> on orders\n  Filter: (user_id = 42)\n<span class="t">suggestion: CREATE INDEX CONCURRENTLY ON orders (user_id)</span>`,
    q + `<span class="ok">Index Scan</span> using idx_orders_user_id on orders\n  Index Cond: (user_id = 42)\n<span class="ok">sandbox clone verified, DDL guard passed</span>`,
  ];
  let on = false;
  const draw = () => { out.innerHTML = views[+on]; btn.setAttribute("aria-pressed", on); btn.textContent = on ? "Undo index" : "Apply suggested index"; };
  btn.onclick = () => { on = !on; draw(); };
  draw();
}

// ---- mini games ----
const best = (k, v) => { try { if (v > (+localStorage[k] || 0)) localStorage[k] = v; return +localStorage[k] || 0; } catch { return v; } };

// Block the bots
{
  const board = $("#bw-board"), stat = $("#bw-stat"), go = $("#bw-go");
  const cells = Array.from({ length: 9 }, () => {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "cell", textContent: "." });
    b.setAttribute("aria-label", "idle"); board.append(b); return b;
  });
  let score = 0, left = 0, run = false, spawn, clock;
  const draw = () => (stat.textContent = `${left}s / score ${score} / best ${best("bw", 0)}`);
  const clear = (c) => { c.className = "cell"; c.textContent = "."; c.setAttribute("aria-label", "idle"); delete c.dataset.k; };
  const end = () => { run = false; clearInterval(spawn); clearInterval(clock); cells.forEach(clear); go.textContent = "Again"; go.disabled = false; stat.textContent = `final ${score} / best ${best("bw", score)}`; };
  cells.forEach((c) => c.onclick = () => {
    if (!run || !c.dataset.k) return;
    score += c.dataset.k === "bot" ? 1 : -2; clear(c); draw();
  });
  const pop = () => {
    const free = cells.filter((c) => !c.dataset.k); if (!free.length) return;
    const c = free[Math.floor(Math.random() * free.length)], k = Math.random() < 0.7 ? "bot" : "user";
    c.dataset.k = k; c.className = `cell ${k}`; c.textContent = k; c.setAttribute("aria-label", k);
    const id = c.dataset.id = Math.random();
    setTimeout(() => { if (c.dataset.id == id && c.dataset.k === k && run) { if (k === "bot") { score--; draw(); } clear(c); } }, 1000);
  };
  go.onclick = () => {
    score = 0; left = 20; run = true; go.disabled = true; draw();
    spawn = setInterval(pop, 550);
    clock = setInterval(() => { left--; left <= 0 ? end() : draw(); }, 1000);
  };
}

// Pick the status code
{
  const pool = [
    ["The body is not valid JSON and cannot be parsed", "400", ["400", "404", "409", "500"]],
    ["The caller blew through its rate limit", "429", ["403", "408", "429", "503"]],
    ["The LLM provider behind the gateway took too long", "504", ["500", "502", "504", "408"]],
    ["A POST just created a new resource", "201", ["200", "201", "202", "204"]],
    ["Valid token, but the data belongs to another tenant", "403", ["401", "403", "404", "400"]],
    ["The token is missing or expired", "401", ["401", "403", "400", "407"]],
    ["Accepted, but a background queue will do the work", "202", ["200", "201", "202", "204"]],
    ["Delete worked and there is nothing to return", "204", ["200", "204", "404", "410"]],
  ];
  const text = $("#q-text"), opts = $("#q-opts"), stat = $("#q-stat"), go = $("#q-go");
  let qs, i, score;
  const ask = () => {
    if (i === qs.length) { text.textContent = `Done. You got ${score} of ${qs.length}.`; opts.innerHTML = ""; go.textContent = "Again"; go.disabled = false; return; }
    const [q, a, o] = qs[i]; text.textContent = q + "?";
    opts.innerHTML = "";
    o.forEach((c) => {
      const b = Object.assign(document.createElement("button"), { type: "button", className: "btn ghost sm", textContent: c });
      b.onclick = () => {
        if (opts.dataset.done) return; opts.dataset.done = 1;
        if (c === a) score++;
        [...opts.children].forEach((x) => x.classList.add(x.textContent === a ? "right" : x === b ? "wrong" : "x"));
        stat.textContent = `score ${score}/${qs.length}`;
        setTimeout(() => { i++; delete opts.dataset.done; ask(); }, 900);
      };
      opts.append(b);
    });
  };
  go.onclick = () => { qs = pool.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).slice(0, 5).map((p) => p[1]); i = 0; score = 0; go.disabled = true; stat.textContent = "score 0/5"; ask(); };
}

// Scale the service
{
  const stat = $("#sc-stat"), shop = $("#sc-shop");
  let n = 0;
  const items = [
    { name: "Worker", rps: 1, cost: 10, own: 0 },
    { name: "Redis cache", rps: 5, cost: 60, own: 0 },
    { name: "Load balancer", rps: 25, cost: 300, own: 0 },
    { name: "Autoscaler", rps: 120, cost: 1500, own: 0 },
  ];
  const rate = () => items.reduce((s, x) => s + x.rps * x.own, 0);
  const f = (v) => v >= 1e4 ? `${(v / 1e3).toFixed(1)}k` : Math.floor(v);
  const btns = items.map((x) => {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "btn ghost sm" });
    b.onclick = () => { if (n < x.cost) return; n -= x.cost; x.own++; x.cost = Math.ceil(x.cost * 1.15); paint(); };
    shop.append(b); return b;
  });
  const paint = () => {
    stat.textContent = `${f(n)} handled / ${f(rate())} per s`;
    items.forEach((x, i) => { btns[i].innerHTML = `${x.name} x${x.own}<span>${f(x.cost)} for +${x.rps}/s</span>`; btns[i].disabled = n < x.cost; });
  };
  $("#sc-hit").onclick = () => { n++; paint(); };
  setInterval(() => { if (rate()) { n += rate() / 4; paint(); } }, 250);
  paint();
}

// playground tabs
const tabs = [...document.querySelectorAll('[role=tab]')];
const tabsBox = document.querySelector(".tabs"), moreBtn = $("#more-toys");
moreBtn.onclick = () => {
  const o = tabsBox.classList.toggle("open");
  moreBtn.setAttribute("aria-expanded", o);
  moreBtn.textContent = o ? "Hide extra toys" : "Show 6 more toys";
  if (!o) { const cur = tabs.find((t) => t.getAttribute("aria-selected") === "true"); if (cur.hasAttribute("data-more")) pick(tabs[0]); }
};
function pick(t) {
  tabs.forEach((x) => {
    const on = x === t;
    x.setAttribute("aria-selected", on);
    x.tabIndex = on ? 0 : -1;
    document.getElementById(x.getAttribute("aria-controls")).hidden = !on;
  });
}
tabs.forEach((t, i) => {
  t.onclick = () => pick(t);
  t.onkeydown = (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    const vis = tabs.filter((x) => x.offsetParent), j = vis.indexOf(t), n = vis[(j + d + vis.length) % vis.length];
    pick(n); n.focus(); e.preventDefault();
  };
});

// draggable stickers
document.querySelectorAll(".sticker").forEach((s) => {
  let x0, y0, dx = 0, dy = 0;
  s.onpointerdown = (e) => { s.setPointerCapture(e.pointerId); x0 = e.clientX - dx; y0 = e.clientY - dy; s.classList.add("drag"); };
  s.onpointermove = (e) => {
    if (!s.classList.contains("drag")) return;
    dx = e.clientX - x0; dy = e.clientY - y0;
    s.style.setProperty("--dx", dx + "px"); s.style.setProperty("--dy", dy + "px");
  };
  s.onpointerup = s.onpointercancel = () => s.classList.remove("drag");
});

// scroll spy + next-stop button
const secs = [...document.querySelectorAll("main > section")];
const links = [...document.querySelectorAll("nav ul a")];
const nextBtn = $("#next");
let cur = -1;
const io = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  cur = secs.indexOf(e.target);
  links.forEach((a) => a.classList.toggle("cur-sec", a.hash === "#" + e.target.id));
  const last = cur >= secs.length - 1;
  nextBtn.textContent = last ? "Back to top" : "Next stop";
  nextBtn.classList.toggle("top", last);
}), { rootMargin: "-45% 0px -50% 0px" });
secs.forEach((s) => io.observe(s));
nextBtn.onclick = () => {
  const t = cur >= secs.length - 1 ? document.body : secs[cur + 1];
  t.scrollIntoView({ behavior: still ? "auto" : "smooth" });
};

// scroll reveal
const cards = [...document.querySelectorAll("section .card")];
if (!still) {
  const rv = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); rv.unobserve(e.target); } }), { threshold: .12 });
  cards.forEach((c) => { c.classList.add("rv"); rv.observe(c); });
}

// tech filter: click any tag
const tag = (el) => (el.firstChild.textContent || "").trim().toLowerCase();
const chipEls = [...document.querySelectorAll(".job .chips span, .grid .chips span, #skills .card:not(.coral) .chips span")];
const jobs = [...document.querySelectorAll(".job")], projs = [...document.querySelectorAll(".grid > .card")];
const fbar = $("#filter"), ftext = $("#f-text");
let active = "";
function applyFilter(t) {
  active = active === t ? "" : t;
  const has = (c) => [...c.querySelectorAll(".chips span")].some((s) => tag(s) === active);
  [...jobs, ...projs].forEach((c) => c.classList.toggle("dim", !!active && !has(c)));
  chipEls.forEach((s) => s.classList.toggle("sel", !!active && tag(s) === active));
  const j = jobs.filter(has).length, p = projs.filter(has).length;
  const none = active && !j && !p;
  fbar.hidden = !active;
  ftext.textContent = `${active ? chipEls.find((s) => tag(s) === active).firstChild.textContent : ""}: ${none ? "in my toolbox, not tied to a listed job or project" : `${j} of ${jobs.length} jobs, ${p} of ${projs.length} projects`}`;
}
chipEls.forEach((s) => {
  s.tabIndex = 0; s.setAttribute("role", "button");
  s.onclick = (e) => { e.preventDefault(); e.stopPropagation(); applyFilter(tag(s)); };
  s.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); applyFilter(tag(s)); } };
});
$("#f-clear").onclick = () => active && applyFilter(active);

// mini app: LRU cache
{
  const cap = 4, ids = [1, 2, 3, 4, 5, 6];
  let cache = [], hit = 0, miss = 0, ev = 0;
  const out = $("#cache-out"), stat = $("#cache-stat");
  const show = () => { stat.textContent = `${hit} hits, ${miss} misses, ${ev} evictions`; };
  $("#cache-btns").innerHTML = ids.map((i) => `<button class="btn sm" type="button" data-u="${i}">user:${i}</button>`).join("");
  $("#cache-btns").onclick = (e) => {
    const u = +e.target.dataset.u; if (!u) return;
    let line;
    if (cache.includes(u)) { hit++; cache = [...cache.filter((x) => x !== u), u]; line = `<span class="ok">HIT</span>  user:${u}  redis 1ms`; }
    else {
      miss++; let note = "";
      if (cache.length === cap) { note = `  evict user:${cache.shift()}`; ev++; }
      cache.push(u); line = `<span class="bad">MISS</span> user:${u}  postgres 42ms${note}`;
    }
    feed(out, line + `\n<span class="t">cache: [${cache.join(", ")}]</span>`, 6); show();
  };
  $("#cache-reset").onclick = () => { cache = []; hit = miss = ev = 0; out.innerHTML = ""; show(); };
  show();
}

// mini app: rolling deploy
{
  const out = $("#roll-out"), stat = $("#roll-stat"), go = $("#roll-go"), bad = $("#roll-bad");
  let ver = 1, busy = false;
  const wait = (ms) => new Promise((r) => setTimeout(r, still ? 0 : ms));
  const draw = (c, note = "") => { out.innerHTML = c.map((x, i) => `pod-${i + 1}  ${x.v}  ${x.s === "ok" ? '<span class="ok">healthy</span>' : x.s === "up" ? '<span class="t">starting</span>' : '<span class="bad">crash</span>'}`).join("\n") + `\n<span class="t">${note}</span>`; };
  let pods = [1, 2, 3, 4].map(() => ({ v: "v1", s: "ok" }));
  draw(pods, "serving 4/4");
  async function deploy(v, breaks) {
    if (busy) return; busy = true; go.disabled = bad.disabled = true;
    const old = pods.map((p) => ({ ...p }));
    for (let i = 0; i < 4; i++) {
      pods[i] = { v, s: "up" }; draw(pods, `replacing pod-${i + 1}, serving ${pods.filter((p) => p.s === "ok").length}/4`); stat.textContent = `rolling to ${v}`;
      await wait(700);
      if (breaks && i === 1) {
        pods[i].s = "bad"; draw(pods, "health check failed, rollout halted"); stat.textContent = "halted, rolling back";
        await wait(1100); pods = old; draw(pods, `rolled back to v${ver}, 0 requests dropped`); stat.textContent = `v${ver} x4, serving`;
        busy = false; go.disabled = bad.disabled = false; return;
      }
      pods[i].s = "ok";
    }
    ver = +v.slice(1); draw(pods, "serving 4/4, 0 requests dropped"); stat.textContent = `${v} x4, serving`;
    busy = false; go.disabled = bad.disabled = false;
  }
  go.onclick = () => deploy("v" + (ver + 1), false);
  bad.onclick = () => deploy("v" + (ver + 1), true);
}

// mini app: payments + idempotency
{
  const out = $("#pay-out"), stat = $("#pay-stat"), key = $("#pay-key");
  let on = false, charged = 0, n = 0, seen = new Set();
  key.onclick = () => { on = !on; key.setAttribute("aria-pressed", on); key.textContent = `Idempotency key: ${on ? "on" : "off"}`; };
  $("#pay-reset").onclick = () => { charged = n = 0; seen = new Set(); out.innerHTML = ""; stat.textContent = "charged 0"; };
  $("#pay-go").onclick = () => {
    const k = "order-" + (++n), L = [`POST /pay amount=50${on ? " key=" + k : ""}`];
    for (let a = 1; a <= 2; a++) {
      if (on && seen.has(k)) { L.push(`try ${a}: <span class="ok">replayed saved result, no new charge</span>`); break; }
      charged += 50; seen.add(k);
      if (a === 1 && Math.random() < .6) { L.push(`try ${a}: charged 50, <span class="bad">response timed out</span>`); continue; }
      L.push(`try ${a}: charged 50, <span class="ok">200 OK</span>`); break;
    }
    feed(out, L.join("\n"), 4);
    stat.textContent = `charged ${charged}`;
  };
}

// usage counts on every tag
{
  const use = {};
  [...jobs, ...projs].forEach((c) => new Set([...c.querySelectorAll(".chips span")].map(tag)).forEach((t) => (use[t] = (use[t] || 0) + 1)));
  document.querySelectorAll("#skills .chips span").forEach((s) => { const n = use[tag(s)]; if (n && s.closest(".card:not(.coral)")) s.insertAdjacentHTML("beforeend", `<sup title="used in ${n} job or project cards">${n}</sup>`); });
}

// settings panel
{
  const root = document.documentElement, panel = $("#tweak"), btn = $("#tweak-btn");
  const accents = { sun: "#ffc933", mint: "#5eead4", sky: "#7dd3fc", pink: "#ffb3d1", lilac: "#c4b5fd", coral: "#ff7a59" };
  const S = [
    ["theme", "Theme", ["auto", "light", "dark"]],
    ["accent", "Accent", Object.keys(accents)],
  ];
  const def = { theme: root.dataset.theme || "auto", accent: "sun", corners: "round", shadow: "hard", size: "normal", motion: still ? "off" : "on", stickers: "on" };
  let st = { ...def };
  try { Object.assign(st, JSON.parse(localStorage.settings || "{}")); } catch {}
  const apply = () => {
    if (st.theme === "auto") { delete root.dataset.theme; try { delete localStorage.theme; } catch {} } else root.dataset.theme = st.theme;
    const s = root.style;
    s.setProperty("--sun", accents[st.accent] || accents.sun);
    const r = { sharp: [4, 2], round: [20, 12], blob: [36, 22] }[st.corners] || [20, 12];
    s.setProperty("--r", r[0] + "px"); s.setProperty("--r-sm", r[1] + "px");
    s.setProperty("--shadow", st.shadow === "flat" ? "transparent" : "");
    if (st.shadow !== "flat") s.removeProperty("--shadow");
    s.setProperty("--zoom", { small: .9, normal: 1, large: 1.15 }[st.size] || 1);
    root.dataset.motion = st.motion; root.dataset.stickers = st.stickers;
    label();
    try { localStorage.settings = JSON.stringify(st); } catch {}
    panel.querySelectorAll("button[data-k]").forEach((b) => b.setAttribute("aria-pressed", st[b.dataset.k] === b.dataset.v));
  };
  panel.innerHTML = `<h3>Make it yours</h3>` + S.map(([k, n, o]) => `<div class="set"><span>${n}</span><div class="seg">${o.map((v) => k === "accent" ? `<button type="button" class="sw" data-k="${k}" data-v="${v}" style="--c:${accents[v]}" aria-label="${v}"></button>` : `<button type="button" data-k="${k}" data-v="${v}">${v}</button>`).join("")}</div></div>`).join("") + `<button type="button" class="btn sm" id="tweak-reset">Reset all</button>`;
  panel.onclick = (e) => { const b = e.target.closest("button[data-k]"); if (b) { st[b.dataset.k] = b.dataset.v; apply(); } };
  $("#tweak-reset").onclick = () => { st = { ...def, theme: "auto" }; apply(); };
  const toggle = (open) => { panel.hidden = !open; btn.setAttribute("aria-expanded", open); };
  btn.onclick = () => toggle(panel.hidden);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { toggle(false); btn.focus(); } });
  document.addEventListener("click", (e) => { if (!panel.hidden && !panel.contains(e.target) && e.target !== btn) toggle(false); });
  // nav dark/light button keeps st in sync
  themeBtn.addEventListener("click", () => { st.theme = root.dataset.theme; apply(); });
  apply();
}
