import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";

const require = createRequire(
  new URL("../../../packages/database/package.json", import.meta.url),
);
const { Client } = require("pg");
const url = new URL(process.env.DATABASE_URL ?? "");
assert.equal(url.host, "127.0.0.1:55819");
assert.equal(url.pathname, "/fury_phase_one_browser");
const [portFile] = process.argv.slice(2);
assert.match(portFile, /\/fury-phase-one-browser\.[^/]+\/lock-port$/u);

const observer = new Client({ connectionString: url.href });
await observer.connect();
let holder;
let holderPid;

async function release() {
  const locked = holder;
  holder = undefined;
  holderPid = undefined;
  if (locked) {
    try {
      await locked.query("ROLLBACK");
    } finally {
      await locked.end();
    }
  }
}

const server = createServer(async (request, response) => {
  try {
    if (
      request.headers.origin !== undefined ||
      request.headers["sec-fetch-site"] !== undefined
    ) {
      response.writeHead(403).end();
      return;
    }
    if (
      request.method === "POST" &&
      request.url === "/hold" &&
      holder === undefined
    ) {
      holder = new Client({ connectionString: url.href });
      await holder.connect();
      await holder.query("BEGIN");
      await holder.query(
        "SET LOCAL idle_in_transaction_session_timeout = '14s'",
      );
      const { rows } = await holder.query(`
        SELECT pg_backend_pid() AS pid FROM users
        WHERE email = 'admin@p08.example.test' AND role = 'ADMIN' FOR UPDATE
      `);
      assert.equal(rows.length, 1);
      holderPid = rows[0].pid;
      response.writeHead(204).end();
    } else if (
      request.method === "GET" &&
      request.url === "/waiting" &&
      holderPid !== undefined
    ) {
      const { rows } = await observer.query(
        `
        WITH confirmations AS (
          SELECT pid FROM pg_stat_activity
          WHERE $1::int = ANY(pg_blocking_pids(pid)) AND query LIKE '%FOR SHARE%'
        )
        SELECT EXISTS (SELECT 1 FROM confirmations) AS confirmation,
          EXISTS (
            SELECT 1 FROM pg_stat_activity AS receipt JOIN confirmations AS confirmation
              ON confirmation.pid = ANY(pg_blocking_pids(receipt.pid))
            WHERE receipt.query LIKE '%pg_advisory_xact_lock%'
          ) AS receipt
      `,
        [holderPid],
      );
      response
        .writeHead(200, { "Content-Type": "application/json" })
        .end(JSON.stringify(rows[0]));
    } else if (request.method === "POST" && request.url === "/release") {
      await release();
      response.writeHead(204).end();
    } else response.writeHead(404).end();
  } catch {
    response.writeHead(500).end();
  }
});

for (const signal of ["SIGTERM", "SIGINT"]) {
  process.once(signal, () => {
    server.close(async () => {
      await release();
      await observer.end();
    });
  });
}
await new Promise((done) => server.listen(0, "127.0.0.1", done));
await writeFile(portFile, String(server.address().port));
