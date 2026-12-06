// Sizes each embedded widget iframe to its content. The widget kit reports its height
// with postMessage, which also works when the page and widget are served from different origins.
window.addEventListener("message", (e) => {
  if (!e.data || typeof e.data.guideWidgetHeight !== "number") return;
  document.querySelectorAll("iframe.guide-widget").forEach((f) => {
    if (f.contentWindow === e.source) f.style.height = e.data.guideWidgetHeight + "px";
  });
});
