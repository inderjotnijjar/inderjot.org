/* Light and dark mode. Every page starts dark; the sun and moon button in the top bar switches it, and the choice is kept for the other pages.
   Runs in the head, before anything is drawn, so a page never flashes the wrong mode. */
{
const root = document.documentElement;
const saved = () => { try { return localStorage.getItem("theme"); } catch (e) { return root.dataset.theme; } }; /* storage can be blocked */
const show = mode => {
  root.dataset.theme = mode === "light" ? "light" : "dark";
  document.querySelectorAll(".mode").forEach(b => b.setAttribute("aria-label", `Switch to ${root.dataset.theme === "light" ? "dark" : "light"} mode`));
};
show(saved());
document.addEventListener("DOMContentLoaded", () => show(root.dataset.theme));
document.addEventListener("click", e => {
  if (!e.target.closest(".mode")) return;
  show(root.dataset.theme === "light" ? "dark" : "light");
  try { localStorage.setItem("theme", root.dataset.theme); } catch (e) { /* the switch still works on this page */ }
});
/* a page brought back with the Back button, or open in another tab, catches up */
addEventListener("pageshow", e => { if (e.persisted) show(saved()); });
addEventListener("storage", e => { if (e.key === "theme") show(e.newValue); });
}
