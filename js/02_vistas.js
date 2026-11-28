// Cambio entre vista 3D y Wokwi, paneles plegables y ventanas.
// Parte de simulacion3d/ (ver LEEME.md). Son scripts clásicos que comparten variables globales.

let vistaActual = "3d";

function switchMainView(view) {
  const isWokwi = view === "wokwi";
  vistaActual = isWokwi ? "wokwi" : "3d";
  document.getElementById("tab-btn-3d").className = !isWokwi ? "view-tab-btn active" : "view-tab-btn";
  document.getElementById("tab-btn-wokwi").className = isWokwi ? "view-tab-btn wokwi-tab active" : "view-tab-btn wokwi-tab";

  document.getElementById("wokwi-view-layer").className = isWokwi ? "active" : "";
  document.getElementById("dock-left-3d").style.display = isWokwi ? "none" : "flex";
  document.getElementById("dock-right-3d").style.display = isWokwi ? "none" : "flex";
  document.getElementById("btn-collapse-left").style.display = isWokwi ? "none" : "flex";
  document.getElementById("btn-collapse-right").style.display = isWokwi ? "none" : "flex";
  document.getElementById("hud-bottom-3d").style.display = isWokwi ? "none" : "flex";
  document.getElementById("nav-cameras-3d").style.display = isWokwi ? "none" : "flex";
  document.getElementById("legend-3d").style.display = isWokwi ? "none" : "flex";
  document.getElementById("labels-layer").style.display = (!isWokwi && state.mostrar_labels_3d) ? "block" : "none";
  if (isWokwi) {
    document.getElementById("ficha-tecnica-3d").classList.remove("open");
    document.getElementById("tour-bar-3d").classList.remove("open");
    document.getElementById("serial-drawer").classList.remove("open");
    flushSerialBox("wokwi-serial-box");
    actualizarInterfazDOM(true);
  } else {
    actualizarInterfazDOM(false);
    if (typeof updateMarkers2D === "function") updateMarkers2D(true);
  }
}

function syncCleanViewState() {
  const leftC = document.getElementById("dock-left-3d").classList.contains("collapsed");
  const rightC = document.getElementById("dock-right-3d").classList.contains("collapsed");
  const bothCollapsed = leftC && rightC;
  document.body.classList.toggle("clean-view-mode", bothCollapsed);
  const btnClean = document.getElementById("btn-clean-view");
  if (btnClean) btnClean.classList.toggle("active", bothCollapsed);
}

function toggleDock(side) {
  if (side === "left") {
    const d = document.getElementById("dock-left-3d");
    const b = document.getElementById("btn-collapse-left");
    const c = d.classList.toggle("collapsed");
    b.classList.toggle("collapsed", c);
    b.textContent = c ? "›" : "‹";
  } else {
    const d = document.getElementById("dock-right-3d");
    const b = document.getElementById("btn-collapse-right");
    const c = d.classList.toggle("collapsed");
    b.classList.toggle("collapsed", c);
    b.textContent = c ? "‹" : "›";
  }
  syncCleanViewState();
}

function toggleModoPresentacion() {
  const dL = document.getElementById("dock-left-3d");
  const dR = document.getElementById("dock-right-3d");
  const bL = document.getElementById("btn-collapse-left");
  const bR = document.getElementById("btn-collapse-right");
  const collapse = !(dL.classList.contains("collapsed") && dR.classList.contains("collapsed"));
  dL.classList.toggle("collapsed", collapse);
  dR.classList.toggle("collapsed", collapse);
  bL.classList.toggle("collapsed", collapse);
  bR.classList.toggle("collapsed", collapse);
  bL.textContent = collapse ? "›" : "‹";
  bR.textContent = collapse ? "‹" : "›";
  syncCleanViewState();
}

function switchLeftTab(tab) {
  const isAjustes = tab === "ajustes";
  document.getElementById("tab-left-ajustes").classList.toggle("active", isAjustes);
  document.getElementById("tab-left-escenarios").classList.toggle("active", !isAjustes);
  document.getElementById("panel-left-ajustes").classList.toggle("active", isAjustes);
  document.getElementById("panel-left-escenarios").classList.toggle("active", !isAjustes);
}

function toggleMenuVista3D(e) {
  if (e) e.stopPropagation();
  const menu = document.getElementById("view-options-dropdown");
  const open = menu.classList.toggle("open");
  document.getElementById("btn-view-menu").classList.toggle("active", open);
}

window.addEventListener("click", () => {
  const menu = document.getElementById("view-options-dropdown");
  if (menu && menu.classList.contains("open")) {
    menu.classList.remove("open");
    document.getElementById("btn-view-menu").classList.remove("active");
  }
});

function toggleDetallesTecnicos(forceVal) {
  const active = typeof forceVal === "boolean"
    ? forceVal
    : !document.body.classList.contains("show-tech-specs");
  document.body.classList.toggle("show-tech-specs", active);
  const btn = document.getElementById("btn-tech-specs");
  const lbl = document.getElementById("lbl-tech-state");
  const chk = document.getElementById("chk-tech-specs");
  if (btn) btn.classList.toggle("active", active);
  if (lbl) lbl.textContent = active ? "ON" : "OFF";
  if (chk) chk.checked = active;
}

function toggleKodularModal() {
  const open = document.getElementById("kodular-modal-backdrop").classList.toggle("open");
  if (open) actualizarInterfazDOM(true);
}

function toggleSerialDrawer() {
  const open = document.getElementById("serial-drawer").classList.toggle("open");
  if (open) flushSerialBox("serial-console");
}
