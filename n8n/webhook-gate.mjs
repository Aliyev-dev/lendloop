// Sits between the public tunnel and n8n. Only the signed webhook gets through,
// so the n8n editor and login page are never reachable from the internet.
import http from "node:http";

const PATH = "/webhook/lendloop-request";
const MAX_BYTES = 64 * 1024;

http
  .createServer((req, res) => {
    const reply = (status) => res.writeHead(status).end();
    if (req.method !== "POST" || req.url !== PATH) return reply(404);

    const chunks = [];
    let size = 0;
    req.on("error", () => res.destroy());
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BYTES) return req.destroy();
      chunks.push(chunk);
    });
    req.on("end", () => {
      // The body is forwarded byte for byte because the signature covers it.
      const body = Buffer.concat(chunks);
      const headers = { "content-length": body.length };
      for (const name of ["content-type", "x-lendloop-timestamp", "x-lendloop-signature"]) {
        if (req.headers[name]) headers[name] = req.headers[name];
      }
      const upstream = http.request(
        { host: "127.0.0.1", port: 5678, path: PATH, method: "POST", headers },
        (answer) => {
          res.writeHead(answer.statusCode ?? 502, {
            "content-type": answer.headers["content-type"] ?? "text/plain",
          });
          answer.pipe(res);
        },
      );
      upstream.on("error", () => (res.headersSent ? res.destroy() : reply(502)));
      upstream.end(body);
    });
  })
  .listen(5679, "127.0.0.1", () => console.log("webhook gate on 127.0.0.1:5679"));
