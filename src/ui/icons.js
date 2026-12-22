// Icon set (16 px grid, filled). Buttons ask for icons with data-icon="name" or "a|b" for a two-state
// button (the second shows while the button has .is-alt).

const PATHS = {
  play: '<path d="M4.6 2.8v10.4L13.2 8 4.6 2.8z"/>',
  pause: '<path d="M4 3h2.6v10H4zm5.4 0H12v10H9.4z"/>',
  prev: '<path d="M3.4 3.2h1.5v9.6H3.4zm8.9.3L6.2 8l6.1 4.5V3.5z"/>',
  next: '<path d="M11.1 3.2h1.5v9.6h-1.5zM3.7 3.5 9.8 8 3.7 12.5V3.5z"/>',
  list: '<path d="M2.4 3.4h1.6v1.6H2.4zm3.1.2h8.1v1.2H5.5zM2.4 7.2h1.6v1.6H2.4zm3.1.2h8.1v1.2H5.5zM2.4 11h1.6v1.6H2.4zm3.1.2h8.1v1.2H5.5z"/>',
  visuals: '<path d="M2.2 4.1h11.6v1.2H2.2zm0 3.3h11.6v1.2H2.2zm0 3.3h11.6v1.2H2.2z"/><circle cx="5.2" cy="4.7" r="1.35"/><circle cx="10.6" cy="8" r="1.35"/><circle cx="7.1" cy="11.3" r="1.35"/>',
  full: '<path d="M2.4 6.1V2.4h3.7v1.3H3.7v2.4H2.4zm7.5-3.7h3.7v3.7h-1.3V3.7H9.9V2.4zM2.4 9.9h1.3v2.4h2.4v1.3H2.4V9.9zm10 0h1.3v3.7H9.9v-1.3h2.5V9.9z"/>',
  unfull: '<path d="M6.1 2.4v3.7H2.4V4.8h2.4V2.4h1.3zm3.7 0h1.3v2.4h2.4v1.3H9.8V2.4zM2.4 9.8h3.7v3.7H4.8v-2.4H2.4V9.8zm8.7 0h1.3v2.4h-2.4v1.3h3.7V9.8z"/>',
  close: '<path d="M4.2 3.1 8 6.9l3.8-3.8 1.1 1.1L9.1 8l3.8 3.8-1.1 1.1L8 9.1l-3.8 3.8-1.1-1.1L6.9 8 3.1 4.2z"/>',
  volume: '<path d="M1.7 6.1h2.2L7.2 3.4v9.2L3.9 9.9H1.7z"/><path d="M9.1 5.6c1.1.8 1.1 4 0 4.8v-1.3c.45-.4.45-1.8 0-2.2z"/><path d="M10.8 4.2c1.8 1.3 1.8 6.3 0 7.6v-1.3c1-.9 1-4.1 0-5z"/>',
  link: '<path d="M9.2 2.4h4.4v4.4h-1.3V4.6L7.5 9.4l-.9-.9 4.8-4.8H9.2z"/><path d="M3.6 4.2h3.8v1.3H3.9v6.6h6.6V8.6h1.3v3.8c0 .5-.4.9-.9.9H3.6c-.5 0-.9-.4-.9-.9V5.1c0-.5.4-.9.9-.9z"/>',
  mute: '<path d="M1.7 6.1h2.2L7.2 3.4v9.2L3.9 9.9H1.7z"/><path d="M9.2 5.3 10.3 6.4 11.4 5.3 12.2 6.1 11.1 7.2 12.2 8.3 11.4 9.1 10.3 8 9.2 9.1 8.4 8.3 9.5 7.2 8.4 6.1z"/>',
};

const svg = (name, cls) => `<svg class="${cls}" viewBox="0 0 16 16" aria-hidden="true">${PATHS[name]}</svg>`;

export function hydrateIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach((el) => {
    const [a, b] = el.dataset.icon.split("|");
    el.innerHTML = b ? svg(a, "icon icon-a") + svg(b, "icon icon-b") : svg(a, "icon");
    el.removeAttribute("data-icon");
  });
}
