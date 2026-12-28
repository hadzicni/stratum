import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";

import { isPublicAddress, readPublicPage } from "./public-page";

describe("isPublicAddress", () => {
  it("takes addresses on the internet", () => {
    for (const address of ["93.184.215.14", "8.8.8.8", "2606:4700::1111"]) {
      expect(isPublicAddress(address), address).toBe(true);
    }
  });

  it("refuses everything else", () => {
    for (const address of [
      "127.0.0.1",
      "10.1.2.3",
      "172.17.0.2",
      "192.168.1.1",
      "169.254.169.254",
      "100.100.0.1",
      "0.0.0.0",
      "224.0.0.1",
      "255.255.255.255",
      "::",
      "::1",
      "::ffff:127.0.0.1",
      "::ffff:8.8.8.8",
      "64:ff9b::7f00:1",
      "fd00::1",
      "fe80::1",
      "2002:7f00:1::",
      "2001:db8::1",
      "localhost",
    ]) {
      expect(isPublicAddress(address), address).toBe(false);
    }
  });
});

describe("readPublicPage", () => {
  const closing: (() => void)[] = [];
  afterEach(() => closing.splice(0).forEach((close) => close()));

  /** Starts a site on this computer, and returns its address. */
  async function serve(listener: RequestListener, host = "127.0.0.1") {
    const seen = vi.fn(listener);
    const server = createServer(seen).listen(0, host);
    closing.push(() => {
      server.closeAllConnections();
      server.close();
    });
    await new Promise((resolve) => server.once("listening", resolve));
    const port = `${(server.address() as AddressInfo).port}`;
    return { port, url: `http://localhost:${port}`, seen };
  }
  const guardOf = (...ports: string[]) => ({
    allowsAddress: () => true,
    ports,
  });

  it("never connects to this computer", async () => {
    const { port, url, seen } = await serve((_, response) => {
      response.setHeader("Content-Type", "text/html").end("Secret");
    });
    const guard = { allowsAddress: isPublicAddress, ports: [port] };
    for (const address of [
      url,
      `http://127.0.0.1:${port}`,
      `http://2130706433:${port}`,
      `http://[::ffff:127.0.0.1]:${port}`,
    ]) {
      expect(await readPublicPage(address, guard), address).toBeNull();
    }
    // Any other port than the usual ones is refused as well.
    expect(await readPublicPage(url)).toBeNull();
    expect(seen).not.toHaveBeenCalled();
  });

  it("does not follow a site to where it may not go", async () => {
    const inside = await serve((_, response) => response.end("Secret"));
    const outside = await serve((_, response) =>
      response.writeHead(302, { Location: inside.url }).end(),
    );
    expect(await readPublicPage(outside.url, guardOf(outside.port))).toBeNull();
    expect(outside.seen).toHaveBeenCalledOnce();
    expect(inside.seen).not.toHaveBeenCalled();
  });

  it("reads the head of a page in its own characters", async () => {
    const { port, url } = await serve(({ url }, response) => {
      if (url === "/") {
        response.writeHead(301, { Location: "/page" }).end();
        return;
      }
      response.setHeader("Content-Type", "text/html; charset=iso-8859-1");
      response.write(Buffer.from("<title>Bücher</title></head>", "latin1"));
      // Never ends, which nobody waits for.
    });
    expect(await readPublicPage(url, guardOf(port))).toContain("Bücher");
  });

  it("gives up with anything that is not a page", async () => {
    const { port, url } = await serve(({ url }, response) => {
      if (url === "/loop") {
        response.writeHead(302, { Location: "/loop" }).end();
      } else if (url === "/missing") {
        response.writeHead(404, { "Content-Type": "text/html" }).end("No");
      } else {
        response.setHeader("Content-Type", "application/pdf").end("PDF");
      }
    });
    for (const path of ["/loop", "/missing", "/file"]) {
      expect(await readPublicPage(url + path, guardOf(port)), path).toBeNull();
    }
    expect(await readPublicPage("ftp://example.com")).toBeNull();
    expect(await readPublicPage("http://a:b@example.com")).toBeNull();
  });

  it("ends with a page that has no end", async () => {
    const { port, url } = await serve((_, response) => {
      response.setHeader("Content-Type", "text/html");
      const more = () => {
        while (response.write("x".repeat(100_000))) {
          // As fast as it can.
        }
      };
      response.on("drain", more);
      more();
    });
    expect((await readPublicPage(url, guardOf(port)))?.length).toBe(1_000_000);
  });
});
