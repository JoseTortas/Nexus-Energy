const stages = [...document.querySelectorAll(".controls > section")];
const switcher = document.querySelector(".step-switch");
const stageNames = ["Consumo", "Generación", "Baterías", "Presupuesto"];
function showStage(selected) {
  stages.forEach((section, index) => {
    section.hidden = index !== selected;
    switcher.children[index].setAttribute("aria-pressed", String(index === selected));
  });
  positionLens(switcher, switcher.children[selected]);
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
const navLinks = [...navBar.querySelectorAll("nav a")];
const destinations = navLinks.map(link => document.querySelector(link.hash));
const glassNav = navBar.querySelector("nav");
function positionLens(bar, link) {
  if (!link) {
    bar.style.setProperty("--lens-opacity", "0");
    return;
  }
  bar.style.setProperty("--lens-y", link.offsetTop + "px");
  bar.style.setProperty("--lens-height", link.offsetHeight + "px");
  bar.style.setProperty("--lens-x", link.offsetLeft + "px");
  bar.style.setProperty("--lens-width", link.offsetWidth + "px");
  bar.style.setProperty("--lens-opacity", "1");
}
let pendingScroll = false;
function paintProgress() {
  const travel = document.documentElement.scrollHeight - innerHeight;
  navBar.style.setProperty("--progress", travel > 0 ? Math.min(1, scrollY / travel) : 0);
  const boundary = navBar.getBoundingClientRect().bottom + 60;
  let active = destinations.findLastIndex(section => section.getBoundingClientRect().top <= boundary);
  if (travel > 0 && scrollY >= travel - 2) active = destinations.length - 1;
  navLinks.forEach((link,index) => {
    if (index === active) link.setAttribute("aria-current","location");
    else link.removeAttribute("aria-current");
  });
  positionLens(glassNav, navLinks[active]);
  pendingScroll = false;
}
function queueProgress() {
  if (!pendingScroll) requestAnimationFrame(paintProgress);
  pendingScroll = true;
}
addEventListener("scroll", queueProgress, {passive:true});
new ResizeObserver(queueProgress).observe(document.body);
const resizeSwitcher = new ResizeObserver(() => positionLens(switcher, switcher.querySelector('[aria-pressed="true"]')));
resizeSwitcher.observe(switcher);
for (const button of switcher.children) resizeSwitcher.observe(button);
const finePointer = matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
document.addEventListener("pointermove", event => {
  if (!finePointer.matches) return;
  const tile = event.target.closest(".product, .results>.card, .nav-inner, .welcome .roof-caption");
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
