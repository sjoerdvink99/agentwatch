import { unpack, type Packed } from "../compare/comparison";
import { THEN } from "../grammar/print";
import { begun, parts, runAt, type State } from "../view/page";

const one = <T extends Element>(selector: string): T => {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`the page has no ${selector}`);
  return found;
};

const compared = unpack(JSON.parse(one("#data").textContent ?? "") as Packed);
const input = one<HTMLInputElement>("#pattern");
const output = one<HTMLOutputElement>("output");
const more = one<HTMLButtonElement>("#more");
const whole = one<HTMLButtonElement>("#whole");
const dialog = one<HTMLDialogElement>("dialog");
const tip = one<HTMLElement>("#tip");
let state: State = begun(compared);
let picked: Element | null = null;

function draw(next: State): void {
  try {
    const { reading, ...drawn } = parts(compared, next);
    state = next;
    output.innerHTML = reading;
    for (const [id, content] of Object.entries(drawn)) one(`#${id}`).innerHTML = content;
    more.hidden = state.limit >= compared.tasks.length;
    whole.hidden = state.isWhole;
    input.removeAttribute("aria-invalid");
  } catch (error) {
    output.textContent = error instanceof Error ? error.message : String(error);
    input.setAttribute("aria-invalid", "true");
  }
}

function ask(pattern: string): void {
  input.value = pattern;
  draw({ ...state, pattern });
}

function choose(chosen: Element): void {
  const pattern = chosen.getAttribute("data-pattern") ?? "";
  const view = chosen.closest(".view");
  ask(pattern);
  view?.querySelector<SVGElement>(`[data-pattern="${CSS.escape(pattern)}"]`)?.focus({ preventScroll: true });
}

function open(strip: Element | null): void {
  if (!strip) return;
  dialog.innerHTML = runAt(compared, state, strip.getAttribute("data-run") ?? "");
  tip.hidden = true;
  dialog.showModal();
}

async function copy(button: Element): Promise<void> {
  await navigator.clipboard.writeText(button.getAttribute("data-copy") ?? "");
  button.textContent = "Copied";
}

function save(id: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([one(`#${id}`).innerHTML], { type: "image/svg+xml" }));
  link.download = `${id}.svg`;
  link.click();
  URL.revokeObjectURL(link.href);
}

const within = (event: Event, selector: string): Element | null => (event.target instanceof Element ? event.target.closest(selector) : null);

function between(from: Element, to: Element): Element[] {
  const cells = Array.from(from.parentElement?.querySelectorAll("[data-word]") ?? []);
  const [first, last] = [cells.indexOf(from), cells.indexOf(to)].sort((a, b) => a - b);
  return first < 0 ? [from] : cells.slice(first, last + 1);
}

const written = (cells: Element[]): string =>
  cells
    .map((cell, index) => {
      const word = cell.getAttribute("data-word") ?? "";
      if (word !== "human") return word;
      return index === 0 ? "start" : index === cells.length - 1 ? "end" : word;
    })
    .join(THEN);

function mark(cells: Element[]): void {
  for (const each of Array.from(document.querySelectorAll(".picked"))) each.classList.remove("picked");
  for (const each of cells) each.classList.add("picked");
}

function explain(event: PointerEvent): void {
  const text = within(event, "[data-tip]")?.getAttribute("data-tip");
  tip.hidden = !text;
  if (!text) return;
  tip.textContent = text;
  tip.style.top = `${event.clientY + 16}px`;
  tip.style.left = `${Math.max(8, Math.min(event.clientX + 12, innerWidth - tip.offsetWidth - 8))}px`;
}

document.addEventListener("click", (event) => {
  const chosen = within(event, "[data-pattern]");
  const saved = within(event, "[data-save]")?.getAttribute("data-save");
  if (chosen) choose(chosen);
  if (saved) save(saved);
  const copied = within(event, "[data-copy]");
  if (copied) void copy(copied);
  if (event.target === dialog || within(event, "[data-close]")) dialog.close();
});
document.addEventListener("keydown", (event) => {
  const [chosen, strip] = event.key === "Enter" || event.key === " " ? [within(event, ".mark"), within(event, ".strip")] : [null, null];
  if (chosen || strip) event.preventDefault();
  if (chosen) choose(chosen);
  open(strip);
});
document.addEventListener("pointerdown", (event) => {
  picked = within(event, "[data-word]");
  if (picked) mark([picked]);
});
document.addEventListener("pointermove", (event) => {
  explain(event);
  const cell = within(event, "[data-word]");
  if (picked && cell) mark(between(picked, cell));
});
document.addEventListener("pointerup", (event) => {
  const cell = within(event, "[data-word]");
  const isDragged = picked !== null && cell !== null && cell !== picked;
  if (picked && isDragged) ask(written(between(picked, cell)));
  else mark([]);
  if (picked && cell === picked) open(cell.closest(".strip"));
  picked = null;
});
one("form").addEventListener("submit", (event) => event.preventDefault());
input.addEventListener("input", () => draw({ ...state, pattern: input.value }));
more.addEventListener("click", () => draw({ ...state, limit: compared.tasks.length }));
whole.addEventListener("click", () => draw({ ...state, isWhole: true }));

ask(state.pattern);
