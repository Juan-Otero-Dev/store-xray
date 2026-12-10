// Clicking the toolbar button turns the lens on, and clicking it again turns it off.
(() => {
  if (globalThis.shopifyXrayStop) {
    globalThis.shopifyXrayStop();
    return;
  }

  const { themeOf, sectionOf, sectionsIn, appOf, scriptSources, problemsOf, storeProblems } = XrayChecks;
  const perf = (url) => performance.getEntriesByName(url)[0];

  // Builds an element with text only; page content never goes through innerHTML.
  const make = (tag, props = {}, children = []) => {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children);
    return el;
  };
  const facts = (pairs) => make("dl", {}, pairs.flatMap(([term, value]) => [make("dt", { textContent: term }), make("dd", { textContent: value })]));
  const problemList = (problems) => make("ul", {}, problems.map((p) => make("li", { className: `is-${p.kind}`, textContent: p.text })));

  const root = make("div", { id: "shopify-xray" });
  const lens = make("div", { className: "xray-lens" });
  const boxes = { element: make("div", { className: "xray-box" }), section: make("div", { className: "xray-box is-section" }), app: make("div", { className: "xray-box is-app" }) };
  const card = make("section", { className: "xray-card", ariaLive: "polite" });
  root.append(lens, ...Object.values(boxes), card, buildSummary());
  document.documentElement.append(root);

  function buildSummary() {
    const theme = themeOf(document);
    const sections = sectionsIn(document);
    const isStore = theme || sections.length;
    const close = make("button", { type: "button", textContent: "Close (Esc)" });
    close.addEventListener("click", () => globalThis.shopifyXrayStop());
    const header = make("header", {}, [make("h2", { textContent: "Store X-ray" }), close]);
    if (!isStore) return make("section", { className: "xray-summary", ariaLabel: "Store X-ray summary" }, [header, make("p", { textContent: "This page doesn't look like a Shopify store." })]);

    const apps = [...new Set([...document.querySelectorAll(".shopify-app-block")].map((block) => appOf(block).name))];
    const scripts = scriptSources(document, perf).slice(0, 6);
    const problems = storeProblems(document, perf);
    const count = (kind) => problems.filter((p) => p.kind === kind).length;

    const worst = make("ul", {}, problems.slice(0, 5).map((problem) => {
      const show = make("button", { type: "button", textContent: "Show" });
      show.addEventListener("click", () => {
        problem.element.scrollIntoView({ block: "center" });
        const box = problem.element.getBoundingClientRect();
        pointAt(box.left + box.width / 2, box.top + box.height / 2);
      });
      return make("li", { className: `is-${problem.kind}` }, [`${problem.text} `, show]);
    }));

    return make("section", { className: "xray-summary", ariaLabel: "Store X-ray summary" }, [
      header,
      facts([
        ["Theme", theme ? `${theme.name} ${theme.version}`.trim() : "unknown"],
        ["Sections", `${sections.length} on this page`],
        ["App blocks", apps.length ? apps.join(", ") : "none on this page"],
        ["Scripts", scripts.map((s) => `${s.source}${s.hint ? ` (${s.hint})` : ""}: ${s.scripts} file${s.scripts > 1 ? "s" : ""}${s.bytes ? `, ${Math.round(s.bytes / 1024)} KB` : ""}`).join(" · ") || "none"],
        ["Problems", `${count("speed")} speed, ${count("access")} accessibility`],
      ]),
      worst,
    ]);
  }

  function place(box, el) {
    if (!el) {
      box.hidden = true;
      return;
    }
    const r = el.getBoundingClientRect();
    Object.assign(box.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    box.hidden = false;
  }

  function pointAt(x, y) {
    root.style.setProperty("--x", `${x}px`);
    root.style.setProperty("--y", `${y}px`);
    card.classList.toggle("is-flipped", x > innerWidth * 0.6);
    const el = document.elementFromPoint(x, y);
    if (!el || root.contains(el)) return;
    const section = sectionOf(el);
    const app = appOf(el);
    place(boxes.element, el);
    place(boxes.section, section?.element);
    place(boxes.app, app?.element);
    const r = el.getBoundingClientRect();
    const problems = problemsOf(el, perf);
    card.replaceChildren(
      make("h2", { textContent: `<${el.tagName.toLowerCase()}> ${Math.round(r.width)}×${Math.round(r.height)}` }),
      facts([
        ["Section", section ? `${section.key} (${section.area})` : "outside any section"],
        ["Liquid", section ? `${section.likelyFile} (likely)` : "theme layout"],
        ["App", app ? app.name : "none"],
      ]),
      problems.length ? problemList(problems) : make("p", { textContent: "No problems found here." }),
    );
  }

  let frame = 0;
  const onMove = (event) => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => pointAt(event.clientX, event.clientY));
  };
  const onKey = (event) => event.key === "Escape" && globalThis.shopifyXrayStop();
  addEventListener("pointermove", onMove);
  addEventListener("keydown", onKey);
  pointAt(innerWidth / 2, innerHeight / 2);

  globalThis.shopifyXrayStop = () => {
    removeEventListener("pointermove", onMove);
    removeEventListener("keydown", onKey);
    root.remove();
    delete globalThis.shopifyXrayStop;
  };
})();
