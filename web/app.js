"use strict";
import { selectedPromise,artifactUrl } from './revision.mjs';
const selectedVersion = await selectedPromise;
const isCurrent = selectedVersion.id === 'current';
const data = window.releaseData;
const text = (tag, value) => Object.assign(document.createElement(tag), { textContent: value });
// The parts list and order readiness live in manufacture.mjs.
if (document.getElementById("mechanical-status")) {
if (isCurrent) {
for (const assumption of data.mechanical.assumptions) document.getElementById("mechanical-assumptions").append(text("li", assumption));
document.getElementById("mechanical-status").textContent = data.mechanical.referenceReviewedForCurrentBoard ? "Reference assumptions match this board checksum; physical dimensions remain provisional." : "The board changed since the mechanical reference was reviewed. Recheck the origin, display stack and case interface.";
} else {
  document.getElementById('mechanical-intro').textContent='Historical package: populated and bare-board STEP models re-exported from this selected snapshot. Coordinates use the KiCad default origin; read the included guide.';
  document.getElementById('mechanical-status').textContent='No historical fit approval or component-origin report is available. Do not use current-build enclosure assumptions for this snapshot.';
  document.querySelector('[data-artifact="mechanical"] span').textContent='Populated and bare-board STEP · origin guide';
}
}
// Explore: two views. The interactive schematic + PCB is the main one and
// loads with the page; 3D loads when first opened. Static copper drawings are
// on the Gerber page (the factory files); the schematic PDF is linked here.
const tabs = [...document.querySelectorAll("[data-view]")];
const status = message => { const node = document.getElementById("viewer-status"); if (node) node.textContent = message; };
let designViewerStarted = false;
async function startDesignViewer() {
  if (designViewerStarted) return;
  designViewerStarted = true;
  try {
    const { mountDesignViewer } = await import("./design-viewer.mjs");
    await mountDesignViewer(selectedVersion);
  } catch (error) {
    const note = document.getElementById("dv-status"), pdf = document.querySelector(".dv-pdf")?.getAttribute("href");
    note.replaceChildren(`The interactive viewer could not load: ${error.message}. `);
    if (pdf) { const link = Object.assign(document.createElement("a"), { href: pdf, textContent: "Open the schematic PDF" }); note.append(link, " or see the copper on "); }
    else note.append("See the copper on ");
    note.append(Object.assign(document.createElement("a"), { href: "gerbers.html", textContent: "Gerber inspection" }), ".");
  }
}
function activateTab(tab) {
  for (const other of tabs) {
    const active = other === tab;
    other.setAttribute("aria-selected", String(active));
    other.tabIndex = active ? 0 : -1;
    document.getElementById(`view-${other.dataset.view}`).hidden = !active;
  }
  const view = tab.dataset.view;
  if (view === "design") startDesignViewer();
  if (view === "model") {
    const model = document.querySelector("#view-model model-viewer");
    if (!model.hasAttribute("src")) model.setAttribute("src", model.dataset.src);
    import("./vendor/model-viewer-4.4.0.min.js").catch(() => status("3D unavailable. Download the STEP files from Enclosure & mechanics."));
  }
}
tabs.forEach((tab, index) => {
  tab.tabIndex = index ? -1 : 0;
  tab.addEventListener("click", () => activateTab(tab));
  tab.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    tabs[next].focus(); activateTab(tabs[next]);
  });
});
function resetView() {
  const panel = document.querySelector("#inspect [role=tabpanel]:not([hidden])");
  if (!panel) return;
  if (panel.id === "view-design") { document.getElementById("dv-fit")?.click(); return; }
  const model = panel.querySelector("model-viewer");
  if (model) { model.cameraOrbit = "45deg 54.7356deg auto"; model.fieldOfView = "auto"; }
}
for (const button of document.querySelectorAll("[data-reset-view]")) button.addEventListener("click", resetView);
if (tabs.length) document.addEventListener("keydown", event => {
  if (event.metaKey || event.ctrlKey || event.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName)) return;
  if (event.key.toLowerCase() === "f") resetView();
});
const model = document.querySelector("model-viewer");
model?.addEventListener("error", () => status("3D could not load. The STEP files remain available under Enclosure & mechanics."));
model?.addEventListener("load", async () => { const {initializeColors}=await import("./model-colors.mjs");await initializeColors(model); });
// The interactive view is the default; links such as explore.html?net=HX_DOUT
// select their net or part once it has loaded (design-viewer.mjs).
if (tabs.length) activateTab(tabs[0]);
