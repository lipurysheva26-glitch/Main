import http from "node:http";
import { readFile } from "node:fs/promises";
import handler from "./api/analyze.js";
http
  .createServer(async (req, res) => {
    try {
      if (req.url === "/api/analyze") {
        let body = "";
        for await (let b of req) body += b;
        req.body = JSON.parse(body || "{}");
        res.status = (n) => {
          res.statusCode = n;
          return res;
        };
        res.json = (o) => {
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify(o));
        };
        return await handler(req, res);
      }
      let file = req.url === "/" ? "index.html" : req.url.slice(1);
      if (!/^[\w.-]+$/.test(file)) throw Error();
      let buf = await readFile("dist/" + file);
      res.setHeader(
        "content-type",
        {
          js: "text/javascript",
          css: "text/css",
          html: "text/html",
          woff2: "font/woff2",
        }[file.split(".").pop()] || "application/octet-stream",
      );
      res.end(buf);
    } catch {
      res.writeHead(404);
      res.end();
    }
  })
  .listen(4173, "127.0.0.1");
