// Every check reads the page and returns plain findings. None of them changes the page.
const XrayChecks = (() => {
  const SECTION_PREFIX = "shopify-section-";

  function themeOf(doc) {
    for (const script of doc.scripts) {
      const match = script.textContent.match(/Shopify\.theme\s*=\s*(\{[^;]*?\});/);
      if (match) {
        try {
          const theme = JSON.parse(match[1]);
          return { name: theme.name, version: theme.schema_version || "" };
        } catch {
          return null;
        }
      }
    }
    return null;
  }

  // Shopify adds a random 6-character tail when a section is used twice, as in "image_banner_wnUtEQ".
  function withoutRandomSuffix(key) {
    return key.replace(/_(?=[A-Za-z0-9]{6}$)(?=.*[A-Z0-9])[A-Za-z0-9]{6}$/, "");
  }

  function sectionOf(el) {
    const section = el.closest(`[id^="${SECTION_PREFIX}"]`);
    if (!section) return null;
    // Ids look like "shopify-section-template--123__featured_collection"; the part after "__" names the section.
    const key = withoutRandomSuffix(section.id.slice(SECTION_PREFIX.length).split("__").pop());
    const area = section.id.includes("sections--") ? "header or footer group" : "page template";
    return { element: section, key, area, likelyFile: `sections/${key.replace(/_/g, "-")}.liquid` };
  }

  function sectionsIn(doc) {
    return [...doc.querySelectorAll(`[id^="${SECTION_PREFIX}"]`)].map((section) => sectionOf(section));
  }

  function appOf(el) {
    const block = el.closest(".shopify-app-block");
    if (!block) return null;
    // Ids look like "shopify-block-<app id>__<block name>"; some apps use a number instead of a name.
    const name = withoutRandomSuffix(block.id.split("__").pop() || "");
    return { element: block, name: /[a-z]/i.test(name) ? name.replace(/_/g, " ") : "an app (its block has no readable name)" };
  }

  // Groups every script by where it comes from, so each app's weight can be shown on its own line.
  function scriptSources(doc, perf) {
    const sources = new Map();
    for (const script of doc.querySelectorAll("script[src]")) {
      const url = new URL(script.src, doc.baseURI);
      // App scripts live under /extensions/<app id>/<version>/assets/<file>; the first file name hints at the app.
      const extension = url.pathname.match(/^\/extensions\/([^/]+)\/[^/]+\/assets\/([^/]+)/);
      // blob: and data: scripts are made by the page itself and have no host name to show.
      const source = extension ? `app ${extension[1].slice(0, 8)}` : url.hostname || (url.protocol === "file:" ? "local file" : "made by the page");
      const entry = perf?.(url.href);
      const current = sources.get(source) || { source, hint: extension?.[2] || "", scripts: 0, bytes: 0 };
      current.scripts += 1;
      current.bytes += entry?.encodedBodySize || 0;
      sources.set(source, current);
    }
    return [...sources.values()].sort((a, b) => b.bytes - a.bytes || b.scripts - a.scripts);
  }

  function imageProblems(img, entry) {
    const problems = [];
    if (!img.hasAttribute("alt")) problems.push({ kind: "access", text: "Image has no alt text, so screen readers skip it or read the file name." });
    const shown = img.getBoundingClientRect().width;
    if (shown > 0 && img.naturalWidth > shown * 2 * (globalThis.devicePixelRatio || 1)) {
      const size = entry?.encodedBodySize ? `, ${Math.round(entry.encodedBodySize / 1024)} KB` : "";
      problems.push({ kind: "speed", text: `Image file is ${img.naturalWidth}px wide${size} but shows at ${Math.round(shown)}px. A smaller size loads faster.` });
    }
    return problems;
  }

  function accessibleName(el) {
    const labelledBy = el.getAttribute("aria-labelledby");
    const fromIds = labelledBy ? labelledBy.split(/\s+/).map((id) => el.ownerDocument.getElementById(id)?.textContent || "").join(" ") : "";
    const fromLabel = el.labels ? [...el.labels].map((label) => label.textContent).join(" ") : "";
    const fromImages = [...el.querySelectorAll("img[alt]")].map((img) => img.alt).join(" ");
    return [el.getAttribute("aria-label"), fromIds, fromLabel, el.textContent, fromImages, el.getAttribute("title"), el.getAttribute("placeholder")]
      .map((part) => (part || "").trim())
      .find(Boolean) || "";
  }

  function controlProblems(el) {
    const isControl = el.matches("a[href], button, input:not([type=hidden]), select, textarea, [role=button]");
    if (!isControl || accessibleName(el)) return [];
    return [{ kind: "access", text: `This ${el.tagName.toLowerCase()} has no name, so a screen reader announces it as just "${el.tagName === "A" ? "link" : "button"}".` }];
  }

  function parseColor(value) {
    const parts = value.match(/[\d.]+/g)?.map(Number);
    if (!parts || parts.length < 3) return null;
    return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
  }

  function luminance({ r, g, b }) {
    const channel = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  }

  function contrastRatio(foreground, background) {
    const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
    return (light + 0.05) / (dark + 0.05);
  }

  const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

  // shortcut: gives no answer when the text sits on a picture, since only a pixel check could judge it.
  function backgroundOf(el) {
    const box = el.getBoundingClientRect();
    for (let node = el; node && node.nodeType === 1; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.backgroundImage !== "none") return null;
      const media = node === el ? [] : node.querySelectorAll("img, picture, video, canvas");
      if ([...media].some((m) => !el.contains(m) && overlaps(m.getBoundingClientRect(), box))) return null;
      const color = parseColor(style.backgroundColor);
      if (color && color.a === 1) return color;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  }

  function contrastProblems(el) {
    const hasOwnText = [...el.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim());
    if (!hasOwnText) return [];
    const style = getComputedStyle(el);
    const foreground = parseColor(style.color);
    const background = backgroundOf(el);
    if (!foreground || !background) return [];
    const ratio = contrastRatio(foreground, background);
    const large = parseFloat(style.fontSize) >= 24 || (parseFloat(style.fontSize) >= 18.66 && Number(style.fontWeight) >= 700);
    const needed = large ? 3 : 4.5;
    return ratio < needed
      ? [{ kind: "access", text: `Text contrast is ${ratio.toFixed(1)}:1; it needs ${needed}:1 to be easy to read.` }]
      : [];
  }

  function problemsOf(el, perf) {
    const fromImage = el.tagName === "IMG" ? imageProblems(el, perf?.(el.currentSrc || el.src)) : [];
    return [...fromImage, ...controlProblems(el), ...contrastProblems(el)];
  }

  function storeProblems(doc, perf) {
    const found = [];
    for (const el of doc.querySelectorAll("img, a[href], button, input, select, textarea, [role=button], p, span, h1, h2, h3, li, label")) {
      if (el.closest("#shopify-xray") || !el.getClientRects().length) continue;
      for (const problem of problemsOf(el, perf)) found.push({ ...problem, element: el });
    }
    return found;
  }

  return { themeOf, sectionOf, sectionsIn, appOf, scriptSources, problemsOf, storeProblems, contrastRatio, parseColor, accessibleName };
})();
