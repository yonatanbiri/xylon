// Stream the XYLON mix from the GitHub release, with CORS and byte ranges so
// xylon.live can play it through Web Audio the same way the local server does.
// Any path gets the same file: the page asks for /mixV3.wav, and the release asset named
// mixV1.wav holds the current version (V3 since 2026-12-23).

const UPSTREAM = "https://github.com/yonatanbiri/xylon/releases/download/mix/mixV1.wav";
const ALLOW_HEADERS = "Range, Content-Type";
const EXPOSE_HEADERS = "Accept-Ranges, Content-Length, Content-Range, Content-Type, ETag";

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "*";
  return {
    "Access-Control-Allow-Origin": origin === "null" ? "*" : origin,
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": ALLOW_HEADERS,
    "Access-Control-Expose-Headers": EXPOSE_HEADERS,
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function audioHeaders(upstream, request) {
  const headers = new Headers(corsHeaders(request));
  headers.set("Content-Type", "audio/wav");
  headers.set("Accept-Ranges", "bytes");
  headers.set("Content-Disposition", 'inline; filename="mixV1.wav"');
  headers.set("Cache-Control", "public, max-age=3600");
  for (const name of ["Content-Length", "Content-Range", "ETag", "Last-Modified"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}

export default {
  async fetch(request) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: corsHeaders(request) });
    }

    const upstreamHeaders = new Headers({ "User-Agent": "xylon-mix" });
    const range = request.headers.get("Range");
    if (range) upstreamHeaders.set("Range", range);
    else if (request.method === "HEAD") upstreamHeaders.set("Range", "bytes=0-0");

    const upstream = await fetch(UPSTREAM, {
      method: "GET",
      headers: upstreamHeaders,
      redirect: "follow",
    });

    if (!upstream.ok && upstream.status !== 206) {
      return new Response("Mix unavailable", { status: 502, headers: corsHeaders(request) });
    }

    const headers = audioHeaders(upstream, request);
    if (request.method === "HEAD") {
      const total = upstream.headers.get("Content-Range")?.split("/")[1] || upstream.headers.get("Content-Length");
      if (total) headers.set("Content-Length", total);
      headers.delete("Content-Range");
      return new Response(null, { status: 200, headers });
    }

    return new Response(upstream.body, { status: upstream.status, headers });
  },
};
