const stages = [...document.querySelectorAll(".controls > section")];
const switcher = document.querySelector(".step-switch");
const stageNames = ["Consumo", "Generación", "Baterías", "Presupuesto"];
function showStage(selected) {
  stages.forEach((section, index) => {
    section.hidden = index !== selected;
    switcher.children[index].setAttribute("aria-pressed", String(index === selected));
  });
}
stages.forEach((section, index) => {
  const button = document.createElement("button");
  section.id ||= "etapa-" + index;
  button.type = "button";
  button.textContent = stageNames[index];
  button.setAttribute("aria-controls", section.id);
  button.addEventListener("click", () => showStage(index));
  switcher.append(button);
});
showStage(0);
const navBar = document.querySelector(".nav");
let pendingScroll = false;
function paintProgress() {
  const travel = document.documentElement.scrollHeight - innerHeight;
  navBar.style.setProperty("--progress", travel > 0 ? Math.min(1, scrollY / travel) : 0);
  pendingScroll = false;
}
function queueProgress() {
  if (!pendingScroll) requestAnimationFrame(paintProgress);
  pendingScroll = true;
}
addEventListener("scroll", queueProgress, {passive:true});
new ResizeObserver(queueProgress).observe(document.body);
const finePointer = matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
document.addEventListener("pointermove", event => {
  if (!finePointer.matches) return;
  const tile = event.target.closest(".product, .results>.card");
  if (!tile) return;
  const bounds = tile.getBoundingClientRect();
  tile.style.setProperty("--px", (event.clientX - bounds.left) + "px");
  tile.style.setProperty("--py", (event.clientY - bounds.top) + "px");
});
if ("IntersectionObserver" in window) {
  const entryObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("entered-view");
      entryObserver.unobserve(entry.target);
    }
  });
  document.querySelectorAll(".lab-title, .section-head, .project-strip, .results > section, .catalog-grid, .report-cta").forEach(element => entryObserver.observe(element));
}
