// Servidor de sincronización de Yeyu Bank (simple, sin dependencias).
// Uso: node server.js   (puerto $PORT o 8787)
// En la app: Perfil → URL del servidor + el mismo código de pareja en ambos celulares.
// Conflictos: gana el estado con updatedAt más nuevo; si el cliente manda algo más
// viejo, el servidor responde con el estado guardado para que el cliente lo adopte.
// Guarda en memoria y en state.json (junto a este archivo). Para uso real en
// internet ponlo detrás de HTTPS y usa un código de pareja largo y secreto.
const http = require("http");
const fs = require("fs");
const path = require("path");
const FILE = path.join(__dirname, "state.json");
let store = {};
try { store = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch (e) {}
function persist() {
  try { fs.writeFileSync(FILE, JSON.stringify(store)); } catch (e) {}
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  const code = url.searchParams.get("code") || "";
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  if (url.pathname === "/") { // salud: para probar que el servidor vive
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end('{"ok":true,"app":"yeyu-bank-sync"}');
  }
  if (url.pathname !== "/state" || !code) { res.writeHead(404); return res.end("{}"); }
  if (req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(store[code] || {}));
  }
  if (req.method === "POST") {
    let body = "";
    req.on("data", c => { body += c; if (body.length > 5e6) req.destroy(); });
    req.on("end", () => {
      let incoming = null;
      try { incoming = JSON.parse(body); } catch (e) {}
      const current = store[code];
      if (incoming && incoming.movements &&
          (!current || (incoming.updatedAt || 0) >= (current.updatedAt || 0))) {
        store[code] = incoming;
        persist();
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end('{"ok":true}');
      }
      // El servidor tiene algo más nuevo: devuélvelo para que el cliente lo adopte.
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, state: current || {} }));
    });
    return;
  }
  res.writeHead(405); res.end("{}");
});
server.listen(process.env.PORT || 8787, () =>
  console.log("Yeyu Bank sync en puerto " + (process.env.PORT || 8787)));
