// Renders \( ... \) and \[ ... \] produced by pymdownx.arithmatex (generic mode).
function guideRenderMath(root) {
  if (typeof renderMathInElement !== "function") return;
  renderMathInElement(root || document.body, {
    delimiters: [
      { left: "\\[", right: "\\]", display: true },
      { left: "\\(", right: "\\)", display: false }
    ],
    throwOnError: false
  });
}
// Material and Zensical expose document$ for instant navigation; plain page loads use DOMContentLoaded.
if (typeof document$ !== "undefined") document$.subscribe(({ body }) => guideRenderMath(body));
else document.addEventListener("DOMContentLoaded", () => guideRenderMath(document.body));
