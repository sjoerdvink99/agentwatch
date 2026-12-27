import { SANS, color } from "./theme";

type Attributes = Record<string, string | number | null>;

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export const escaped = (text: string): string => text.replace(/[&<>"']/g, (each) => ESCAPES[each]);

const rounded = (value: string | number): string => (typeof value === "number" ? String(Math.round(value * 100) / 100) : escaped(value));

export function element(name: string, attributes: Attributes, ...children: string[]): string {
  const written = Object.entries(attributes).flatMap(([key, value]) => (value === null ? [] : [` ${key}="${rounded(value)}"`]));
  return `<${name}${written.join("")}>${children.join("")}</${name}>`;
}

export const label = (x: number, y: number, text: string, attributes: Attributes = {}): string =>
  element("text", { x, y, "font-family": SANS, "font-size": 12, fill: color("ink"), ...attributes }, escaped(text));

export const drawing = (width: number, height: number, title: string, ...children: string[]): string =>
  element(
    "svg",
    { xmlns: "http://www.w3.org/2000/svg", width, height, viewBox: `0 0 ${Math.round(width)} ${Math.round(height)}`, role: "group", "aria-label": title },
    ...children,
  );

export const shortened = (text: string, longest: number): string => (text.length > longest ? `${text.slice(0, longest - 1)}…` : text);
