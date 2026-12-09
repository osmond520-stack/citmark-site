import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".md": "text/markdown; charset=utf-8"
};

export function safeJoin(root, rel) {
  const cleaned = String(rel || "").replace(/^\/+/, "");
  const full = path.resolve(root, cleaned);
  const base = path.resolve(root);
  if (full !== base && !full.startsWith(base + path.sep)) return null;
  return full;
}

export function resolveSiteFile(root, urlPath) {
  let pathname = urlPath;
  try {
    pathname = decodeURIComponent(urlPath.split("?")[0].split("#")[0]);
  } catch {
    return null;
  }
  if (pathname.includes("\0")) return null;
  const rel = pathname.replace(/^\/+/, "");
  if (pathname === "/r" || (pathname.startsWith("/r/") && pathname !== "/r/index.html")) {
    const direct = safeJoin(root, rel);
    if (direct && isFile(direct)) return direct;
    return safeJoin(root, "r/index.html");
  }
  const candidates = [];
  if (!rel) candidates.push("index.html");
  else {
    candidates.push(rel);
    if (!path.extname(rel)) {
      candidates.push(`${rel}.html`);
      candidates.push(path.join(rel, "index.html"));
    }
  }
  for (const candidate of candidates) {
    const full = safeJoin(root, candidate);
    if (full && isFile(full)) return full;
  }
  return null;
}

function isFile(full) {
  try {
    return fs.statSync(full).isFile();
  } catch {
    return false;
  }
}

function sendFile(req, res, file) {
  const stat = fs.statSync(file);
  const type = TYPES[path.extname(file).toLowerCase()] || "application/octet-stream";
  const range = req.headers.range;
  if (range && /^bytes=/.test(range)) {
    const [startRaw, endRaw] = range.replace(/bytes=/, "").split("-");
    let start = Number(startRaw);
    let end = endRaw ? Number(endRaw) : stat.size - 1;
    if (!Number.isFinite(start)) start = 0;
    if (!Number.isFinite(end) || end >= stat.size) end = stat.size - 1;
    if (start > end || start < 0) {
      res.writeHead(416, { "Content-Range": `bytes */${stat.size}` });
      res.end();
      return;
    }
    res.writeHead(206, {
      "Content-Type": type,
      "Content-Length": end - start + 1,
      "Content-Range": `bytes ${start}-${end}/${stat.size}`,
      "Accept-Ranges": "bytes"
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, {
    "Content-Type": type,
    "Content-Length": stat.size,
    "Accept-Ranges": "bytes"
  });
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  fs.createReadStream(file).pipe(res);
}

export function startServer(root, port = 0) {
  const server = http.createServer((req, res) => {
    const host = req.headers.host || "127.0.0.1";
    let pathname = "/";
    try {
      pathname = new URL(req.url || "/", `http://${host}`).pathname;
    } catch {
      res.writeHead(400);
      res.end("bad request");
      return;
    }
    const file = resolveSiteFile(root, pathname);
    if (!file) {
      const missing = safeJoin(root, "404.html");
      if (missing && isFile(missing)) {
        const body = fs.readFileSync(missing);
        res.writeHead(404, {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Length": body.length
        });
        res.end(req.method === "HEAD" ? undefined : body);
        return;
      }
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("not found");
      return;
    }
    try {
      sendFile(req, res, file);
    } catch {
      res.writeHead(500);
      res.end("error");
    }
  });
  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => {
      const address = server.address();
      resolve({
        server,
        port: address.port,
        url: `http://127.0.0.1:${address.port}`,
        close: () => new Promise((done) => server.close(() => done()))
      });
    });
  });
}
