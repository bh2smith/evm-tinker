import { createPublicClient, http, type Address, formatUnits, erc20Abi } from "viem";
import { mainnet } from "viem/chains";

const publicClient = createPublicClient({
  chain: mainnet,
  transport: http(process.env.RPC_URL),
});

export async function readTotalSupplies(tokenAddresses: Address[]) {
  // If you already know decimals, skip this and just call totalSupply.
  const contracts = tokenAddresses.flatMap((address) => ([
    { address, abi: erc20Abi, functionName: "totalSupply" as const },
  ]));

  return publicClient.multicall({
    contracts,
    // allowFailure true returns per-call status; handy when some addresses aren't ERC20s
    allowFailure: true,
  });
}

// Example
(async () => {
  const twoTokens: Address[] = [
    "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", // USDC
    "0x6B175474E89094C44Da98b954EedeAC495271d0F", // DAI
  ];

  const manyTokens = Array(5000).fill(twoTokens).flat();
  const out = await readTotalSupplies(manyTokens);
  console.log(out);
})();