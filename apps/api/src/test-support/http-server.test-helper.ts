import { once } from "node:events";
import { createServer, request as sendHttp, type Server } from "node:http";
import { promisify } from "node:util";

import type { Application } from "express";

export const listenOnTestLoopback = async (
  app: Application,
): Promise<Server> => {
  // Supertest constructs IPv4 loopback URLs even when given an IPv6 listener.
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server;
};

export const closeTestServers = async (servers: Server[]): Promise<void> => {
  await Promise.all(
    servers.splice(0).map((server) => promisify(server.close.bind(server))()),
  );
};

export const portOf = (listener: Server): number => {
  const address = listener.address();
  if (typeof address !== "object" || address === null)
    throw new Error("Missing fixture server TCP address.");
  return address.port;
};

export const startReplyDropProxy = async (server: Server): Promise<Server> => {
  const proxy = createServer((incoming, outgoing) => {
    const upstream = sendHttp(
      {
        hostname: "127.0.0.1",
        port: portOf(server),
        method: incoming.method,
        path: incoming.url,
        headers: incoming.headers,
      },
      (reply) => {
        reply.resume();
        reply.on("end", () => outgoing.destroy());
      },
    );
    upstream.on("error", () => outgoing.destroy());
    incoming.pipe(upstream);
  });
  proxy.listen(0, "127.0.0.1");
  await once(proxy, "listening");
  return proxy;
};
