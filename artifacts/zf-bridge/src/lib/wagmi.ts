import { createConfig, http } from "wagmi";
import { sepolia, arbitrumSepolia } from "wagmi/chains";
import { injected, metaMask } from "wagmi/connectors";

export const config = createConfig({
  chains: [sepolia, arbitrumSepolia],
  connectors: [
    injected(),
    metaMask(),
  ],
  transports: {
    [sepolia.id]: http("https://ethereum-sepolia.publicnode.com"),
    [arbitrumSepolia.id]: http("https://sepolia-rollup.arbitrum.io/rpc"),
  },
});

declare module "wagmi" {
  interface Register {
    config: typeof config;
  }
}
