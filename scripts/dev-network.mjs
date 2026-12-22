import { networkInterfaces } from "node:os";
import { isIPv4 } from "node:net";

export function lanAddress(explicit, interfaces = networkInterfaces()) {
  const addresses = Object.values(interfaces).flatMap(entries => (entries ?? [])
    .filter(entry => entry.family === "IPv4" && !entry.internal)
    .map(entry => entry.address));
  const privateAddress = address => {
    const [a, b] = address.split(".").map(Number);
    return isIPv4(address) && (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168));
  };
  if (explicit) {
    if (!privateAddress(explicit) || !addresses.includes(explicit)) {
      throw new Error("LAN address must be a private IPv4 assigned to this Mac or host. Choose one from your network settings.");
    }
    return explicit;
  }
  const candidates = [...new Set(addresses.filter(privateAddress))];
  if (candidates.length !== 1) {
    throw new Error("LAN address is missing or ambiguous. Specify it explicitly: `pnpm dev --lan <local-ipv4>`.");
  }
  return candidates[0];
}
