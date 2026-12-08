import { createServer } from "node:http";
import { handle } from "./app.ts";

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? "127.0.0.1";

createServer((req, res) => void handle(req, res)).listen(port, host, () => {
  console.log(`BFF escuchando en http://${host}:${port}`);
});
