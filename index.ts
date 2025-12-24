import { createPublicClient, http, type Address, erc20Abi } from "viem";
import { mainnet } from "viem/chains";
import fs from "fs";
import { parse } from "csv-parse/sync";

export function loadTokenAddresses(path: string): Address[] {
  const file = fs.readFileSync(path, "utf8");

  const records = parse(file, {
    columns: true, // uses header row
    skip_empty_lines: true,
    trim: true,
  }) as { contract_address: string }[];

  return records.map((r) => r.contract_address as Address);
}

const publicClient = createPublicClient({
  chain: mainnet,
  transport: http(process.env.RPC_URL),
});

export async function readTotalSupplies(
  tokenAddresses: Address[],
): Promise<bigint[]> {
  // If you already know decimals, skip this and just call totalSupply.
  const contracts = tokenAddresses.map((address) => ({
    address,
    abi: erc20Abi,
    functionName: "totalSupply" as const,
  }));

  const res = await publicClient.multicall({
    contracts,
    // allowFailure true returns per-call status; handy when some addresses aren't ERC20s
    allowFailure: true,
  });

  const successes: bigint[] = [];
  const errorCounts = new Map<string, number>();

  for (const r of res) {
    if (r.status === "success") {
      // totalSupply() returns uint256 -> bigint
      successes.push(r.result);
    } else {
      // Group errors by name/message for logging
      const err = r.error as unknown;
      const key =
        err && typeof err === "object" && "name" in err
          ? String((err as any).name)
          : "UnknownError";
      errorCounts.set(key, (errorCounts.get(key) ?? 0) + 1);
    }
  }

  const total = res.length;
  const failures = total - successes.length;

  if (failures > 0) {
    const breakdown = [...errorCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${k}=${v}`)
      .join(", ");
    console.warn(
      `readTotalSupplies: ${successes.length}/${total} succeeded, ${failures} failed` +
        (breakdown ? ` (${breakdown})` : ""),
    );
  } else {
    console.info(`readTotalSupplies: ${successes.length}/${total} succeeded`);
  }

  return successes;
}

// Example
(async () => {
  // const twoTokens: Address[] = [
  //   "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", // USDC
  //   "0x6B175474E89094C44Da98b954EedeAC495271d0F", // DAI
  // ];
  // const manyTokens = Array(5000).fill(twoTokens).flat();
  const tokens = loadTokenAddresses("./tokens_50k.csv");
  const out = await readTotalSupplies(tokens.slice(0, 5000));
  console.log("Num Supplies", out.length);
})();
