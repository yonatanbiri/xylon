// The event log on screen, for phones (no keyboard to save it): open the site with #log. Newest first;
// Copy puts the whole log on the clipboard, Save downloads it, Clear empties it.

import { h } from "./dom.js";
import { logEntries, saveLog, clearLog } from "../core/log.js";

export function createLogView() {
  let root = null;

  function line(entry) {
    const { at, s, type, ...rest } = entry;
    const time = typeof at === "string" ? at.slice(11, 19) : "";
    const details = Object.keys(rest).length ? JSON.stringify(rest) : "";
    return h("li", {}, h("span", { class: "time" }, time), h("strong", {}, type), h("span", {}, details));
  }

  function render(list) {
    list.replaceChildren(...logEntries().reverse().slice(0, 300).map(line));
  }

  function open() {
    if (root) return;
    const list = h("ol", { class: "log-list" });
    const button = (label, onclick) => h("button", { class: "label", type: "button", onclick }, label);
    root = h(
      "section",
      { class: "log-view" },
      h(
        "header",
        { class: "log-head" },
        h("strong", { class: "label" }, "Event log"),
        h(
          "span",
          { class: "log-tools" },
          button("Copy", () => navigator.clipboard && navigator.clipboard.writeText(JSON.stringify(logEntries(), null, 1))),
          button("Save", saveLog),
          button("Clear", () => {
            clearLog();
            render(list);
          }),
          button("Close", () => history.replaceState(null, "", location.pathname + location.search) || close())
        )
      ),
      list
    );
    render(list);
    document.body.append(root);
  }

  function close() {
    if (root) root.remove();
    root = null;
  }

  const sync = () => (location.hash === "#log" ? open() : close());
  window.addEventListener("hashchange", sync);
  sync();
}
