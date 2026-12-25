/** Moves a `.ui-glide` highlight over `target`. The first placement after being
 * hidden is instant, so the highlight never flies in from an old position. */
export function placeGlide(pill: HTMLElement, target: HTMLElement, instant = false) {
  const box = pill.offsetParent?.getBoundingClientRect();
  if (!box) return;
  const rect = target.getBoundingClientRect();
  if (instant || !pill.hasAttribute("data-on")) {
    pill.setAttribute("data-instant", "");
    pill.getBoundingClientRect();
  }
  pill.style.transform = `translate(${rect.left - box.left}px, ${rect.top - box.top}px)`;
  pill.style.width = `${rect.width}px`;
  pill.style.height = `${rect.height}px`;
  pill.getBoundingClientRect();
  pill.removeAttribute("data-instant");
  pill.setAttribute("data-on", "");
}
