import { lookup } from "node:dns/promises";

// Node only: whether a host name points only at public internet addresses,
// as sUP requires of every file host an add-on lists.

function publicIPv4(address) {
  const [a, b] = address.split(".").map(Number);
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && (b === 168 || b === 0)) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  return true;
}

// Global unicast IPv6 (2000::/3) only.
function publicIPv6(address) {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  if (mapped) return publicIPv4(mapped[1]);
  const first = parseInt(address.split(":")[0] || "0", 16);
  return (first & 0xe000) === 0x2000;
}

export function publicAddress(address, family) {
  return (family ?? (address.includes(":") ? 6 : 4)) === 4 ? publicIPv4(address) : publicIPv6(address);
}

export async function isPublicHost(url, timeout = 2000) {
  try {
    const addresses = await Promise.race([
      lookup(url.hostname, { all: true }),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), timeout).unref()),
    ]);
    return addresses.length > 0 && addresses.every(({ address, family }) => publicAddress(address, family));
  } catch { return false; }
}
