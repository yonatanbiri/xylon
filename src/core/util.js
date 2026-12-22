// Small shared helpers: math, lookup, time formatting, storage, data fetch.

import { log, describeError } from "./log.js";

export const SECTION = { none: 0, full: 1, break: 2, build: 3, groove: 4, fill: 5 };

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function smoothstep(edge0, edge1, value) {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export const follow = (current, target, rise, fall) => current + (target - current) * (target > current ? rise : fall);

export function hash01(n, salt) {
  const x = Math.sin((n + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function lastIndexAtOrBefore(sorted, t) {
  let lo = 0;
  let hi = sorted.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] <= t) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

export const store = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (error) {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      // storage unavailable: the value applies for this session only
    }
  },
};

// the same for this visit only (session storage): a look's own settings start on its defaults every visit
export const visit = {
  get(key, fallback = null) {
    try {
      const raw = sessionStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch (error) {
      return fallback;
    }
  },
  set(key, value) {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      // storage unavailable: the value applies until the page closes
    }
  },
};

// fetch a data file, retrying a few times: a dropped request on a phone must not leave the visuals
// without their music map for the whole visit
export function fetchData(url, as = "json", tries = 4) {
  return fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      return response[as]();
    })
    .catch((error) => {
      log(tries > 1 ? "data-retry" : "data-failed", { url, ...describeError(error) });
      return tries > 1 ? new Promise((resolve) => setTimeout(resolve, 1200)).then(() => fetchData(url, as, tries - 1)) : Promise.reject(error);
    });
}
