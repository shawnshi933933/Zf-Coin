import { sepolia, arbitrumSepolia } from "wagmi/chains";

// =============================================
// ZF Token Contract Addresses
// Fill these in after deployment
// =============================================
export const CONTRACT_ADDRESSES: Record<number, `0x${string}`> = {
  // Ethereum Sepolia — ZFToken (SOURCE, has 100M initial supply)
  [sepolia.id]: (import.meta.env.VITE_SEPOLIA_OFT_ADDRESS || "") as `0x${string}`,
  // Arbitrum Sepolia — ZFTokenPeer (DESTINATION, mint/burn via bridge)
  [arbitrumSepolia.id]: (import.meta.env.VITE_ARB_SEPOLIA_OFT_ADDRESS || "") as `0x${string}`,
};

// LayerZero Endpoint IDs
export const LZ_ENDPOINT_IDS: Record<number, number> = {
  [sepolia.id]: 40161,
  [arbitrumSepolia.id]: 40231,
};

// Chain names for display
export const CHAIN_NAMES: Record<number, string> = {
  [sepolia.id]: "Ethereum Sepolia",
  [arbitrumSepolia.id]: "Arbitrum Sepolia",
};

// Chain colors for display
export const CHAIN_COLORS: Record<number, string> = {
  [sepolia.id]: "#627EEA",      // Ethereum blue
  [arbitrumSepolia.id]: "#28A0F0", // Arbitrum blue
};

// LayerZero scan base URL
export const LZ_SCAN_URL = "https://testnet.layerzeroscan.com/tx/";

// OFT ABI — only the functions we need
export const OFT_ABI = [
  // ERC20
  {
    inputs: [{ name: "account", type: "address" }],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "decimals",
    outputs: [{ name: "", type: "uint8" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "totalSupply",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  // OFT: quoteSend
  {
    inputs: [
      {
        components: [
          { name: "dstEid", type: "uint32" },
          { name: "to", type: "bytes32" },
          { name: "amountLD", type: "uint256" },
          { name: "minAmountLD", type: "uint256" },
          { name: "extraOptions", type: "bytes" },
          { name: "composeMsg", type: "bytes" },
          { name: "oftCmd", type: "bytes" },
        ],
        name: "sendParam",
        type: "tuple",
      },
      { name: "payInLzToken", type: "bool" },
    ],
    name: "quoteSend",
    outputs: [
      {
        components: [
          { name: "nativeFee", type: "uint256" },
          { name: "lzTokenFee", type: "uint256" },
        ],
        name: "msgFee",
        type: "tuple",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
  // OFT: send
  {
    inputs: [
      {
        components: [
          { name: "dstEid", type: "uint32" },
          { name: "to", type: "bytes32" },
          { name: "amountLD", type: "uint256" },
          { name: "minAmountLD", type: "uint256" },
          { name: "extraOptions", type: "bytes" },
          { name: "composeMsg", type: "bytes" },
          { name: "oftCmd", type: "bytes" },
        ],
        name: "sendParam",
        type: "tuple",
      },
      {
        components: [
          { name: "nativeFee", type: "uint256" },
          { name: "lzTokenFee", type: "uint256" },
        ],
        name: "fee",
        type: "tuple",
      },
      { name: "refundAddress", type: "address" },
    ],
    name: "send",
    outputs: [
      {
        components: [
          { name: "guid", type: "bytes32" },
          { name: "nonce", type: "uint64" },
          {
            components: [
              { name: "nativeFee", type: "uint256" },
              { name: "lzTokenFee", type: "uint256" },
            ],
            name: "fee",
            type: "tuple",
          },
        ],
        name: "msgReceipt",
        type: "tuple",
      },
      {
        components: [
          { name: "amountSentLD", type: "uint256" },
          { name: "amountReceivedLD", type: "uint256" },
        ],
        name: "oftReceipt",
        type: "tuple",
      },
    ],
    stateMutability: "payable",
    type: "function",
  },
] as const;

// Build LZ executor options bytes for a given gas limit
export function buildLZOptions(gasLimit: bigint): `0x${string}` {
  // TYPE_3 options header: worker ID 1, lzReceive option type 1
  const gasHex = gasLimit.toString(16).padStart(32, "0");
  const option = "01" + gasHex; // type=1 (lzReceive), gas
  const optionLen = (option.length / 2).toString(16).padStart(4, "0");
  return ("0x0003" + "01" + optionLen + option) as `0x${string}`;
}

// Convert address to bytes32
export function addressToBytes32(address: string): `0x${string}` {
  return `0x${address.replace("0x", "").padStart(64, "0")}` as `0x${string}`;
}
