// DOM helpers and the shared UI building blocks (range, switch, list), so every control looks and
// behaves the same.

import { formatTime } from "../core/util.js";

export const $ = (selector, root = document) => root.querySelector(selector);

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === "class") el.className = value;
    else if (key === "html") el.innerHTML = value;
    else if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (key in el && typeof value !== "string") el[key] = value;
    else el.setAttribute(key, value === true ? "" : value);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

export const bodyState = (name, on) => document.body.classList.toggle(name, on);

// a slider: hairline track, filled up to the value (via --p), round thumb
export function range({ min = 0, max = 100, step = 1, value = 0, label, ...rest } = {}) {
  const input = h("input", { class: "range", type: "range", min, max, step, "aria-label": label, ...rest });
  setRange(input, value);
  input.addEventListener("input", () => paint(input));
  return input;
}

function paint(input) {
  const min = Number(input.min);
  const span = Number(input.max) - min || 1;
  input.style.setProperty("--p", `${((Number(input.value) - min) / span) * 100}%`);
}

export function setRange(input, value) {
  const next = String(value);
  if (input.value !== next) input.value = next;
  paint(input);
}

// an on/off switch with its label
export function toggle(label, checked, onChange) {
  const input = h("input", { type: "checkbox", checked, onchange: () => onChange(input.checked) });
  return { el: h("label", { class: "switch" }, h("span", { class: "label" }, label), input, h("span", { class: "switch-track" })), input };
}

export const time = (seconds) => formatTime(seconds);
