import { lookup } from "node:dns";
import { request as requestHttp, type IncomingMessage } from "node:http";
import { request as requestHttps } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

const TIMEOUT_MS = 6000;
const MAX_REDIRECTS = 4;
/** The head of a page is at its start, but some have large scripts in it. */
const MAX_BYTES = 1_000_000;

/** What is not on the internet, but may be reachable from the server. */
const internal = new BlockList();
for (const [network, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const) {
  internal.addSubnet(network, bits, "ipv4");
}
const internet = new BlockList();
internet.addSubnet("2000::", 3, "ipv6");
for (const [network, bits] of [
  // Lead to an address of version 4 that is inside of them, or to none.
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["3fff::", 20],
] as const) {
  internal.addSubnet(network, bits, "ipv6");
}

/** Whether an address is on the internet, and not in the network of the server. */
export function isPublicAddress(address: string): boolean {
  switch (isIP(address)) {
    case 4:
      return !internal.check(address, "ipv4");
    case 6:
      return (
        internet.check(address, "ipv6") && !internal.check(address, "ipv6")
      );
    default:
      return false;
  }
}

/** Says where the server may connect to. */
type Guard = { allowsAddress(address: string): boolean; ports: string[] };

const PUBLIC: Guard = {
  allowsAddress: isPublicAddress,
  ports: ["", "80", "443"],
};

/** Looks a name up and refuses it right where the connection is made, so that it cannot change. */
const guardedLookup =
  ({ allowsAddress }: Guard): LookupFunction =>
  (hostname, options, callback) =>
    lookup(hostname, { ...options, all: true }, (error, addresses) => {
      if (error || addresses.length === 0) {
        callback(error ?? new Error("The name has no address."), "", 0);
      } else if (!addresses.every(({ address }) => allowsAddress(address))) {
        callback(new Error("The address is not public."), "", 0);
      } else if (options.all) {
        callback(null, addresses);
      } else {
        callback(null, addresses[0].address, addresses[0].family);
      }
    });

function open(url: URL, guard: Guard, signal: AbortSignal) {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (
    !["http:", "https:"].includes(url.protocol) ||
    !guard.ports.includes(url.port) ||
    url.username ||
    url.password ||
    // Those are not looked up.
    (isIP(host) && !guard.allowsAddress(host))
  ) {
    throw new Error("The address is not public.");
  }
  const request = url.protocol === "https:" ? requestHttps : requestHttp;
  return new Promise<IncomingMessage>((resolve, reject) => {
    request(url, {
      signal,
      agent: false,
      lookup: guardedLookup(guard),
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "Accept-Encoding": "identity",
        "Accept-Language": "en,*;q=0.5",
        "User-Agent": "Mozilla/5.0 (compatible; LinkPreview/1.0)",
      },
    })
      .on("response", resolve)
      .on("error", reject)
      .end();
  });
}

function decode(data: Buffer, contentType: string): string {
  const start = data.subarray(0, 2000).toString("latin1");
  const charset =
    /charset="?([\w-]+)/i.exec(contentType)?.[1] ??
    /<meta\b[^<>]*charset=["']?([\w-]+)/i.exec(start)?.[1];
  try {
    return new TextDecoder(charset).decode(data);
  } catch {
    return new TextDecoder().decode(data);
  }
}

/**
 * Reads the start of a page on the internet. The user chose the address, so the server
 * only connects to what anyone can reach. Null if there is no page to read.
 */
export async function readPublicPage(
  address: string,
  guard: Guard = PUBLIC,
): Promise<string | null> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = new URL(address);
  try {
    for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
      const response = await open(url, guard, signal);
      const { statusCode = 0, headers } = response;
      if (statusCode >= 300 && statusCode < 400 && headers.location) {
        response.destroy();
        url = new URL(headers.location, url);
        continue;
      }
      const type = headers["content-type"] ?? "";
      const encoding = headers["content-encoding"] ?? "identity";
      if (
        statusCode !== 200 ||
        !/^(text\/html|application\/xhtml\+xml)\b/i.test(type) ||
        encoding !== "identity"
      ) {
        response.destroy();
        return null;
      }
      const chunks: Buffer[] = [];
      let size = 0;
      // Leaving the loop also closes the connection.
      for await (const chunk of response) {
        chunks.push(chunk);
        size += chunk.length;
        if (size >= MAX_BYTES || chunk.includes("</head>")) {
          break;
        }
      }
      return decode(Buffer.concat(chunks).subarray(0, MAX_BYTES), type);
    }
  } catch {
    // It cannot be reached, answers too late or is not public.
  }
  return null;
}
