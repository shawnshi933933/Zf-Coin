import { sepolia, arbitrumSepolia } from "wagmi/chains";

// =============================================
// Already-deployed ZF Token ERC20 on Sepolia
// =============================================
export const ZF_TOKEN_ADDRESS = "0x50260c1C071a6451bc80FDaBf1e8c950c4EabF42" as `0x${string}`;

// =============================================
// LayerZero configuration
// =============================================
export const LZ_ENDPOINT_IDS: Record<number, number> = {
  [sepolia.id]: 40161,
  [arbitrumSepolia.id]: 40231,
};

export const CHAIN_NAMES: Record<number, string> = {
  [sepolia.id]: "Ethereum Sepolia",
  [arbitrumSepolia.id]: "Arbitrum Sepolia",
};

export const CHAIN_COLORS: Record<number, string> = {
  [sepolia.id]: "#627EEA",
  [arbitrumSepolia.id]: "#28A0F0",
};

export const LZ_SCAN_URL = "https://testnet.layerzeroscan.com/tx/";

// =============================================
// ERC20 ABI (for ZF Token on Sepolia)
// =============================================
export const ERC20_ABI = [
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
  {
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    name: "approve",
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    name: "allowance",
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

// =============================================
// OFTAdapter ABI (for ZFTokenAdapter on Sepolia)
// =============================================
export const OFT_ADAPTER_ABI = [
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
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
] as const;

// =============================================
// OFT ABI (for ZFTokenOFT on Arbitrum Sepolia)
// =============================================
export const OFT_ABI = [
  {
    inputs: [{ name: "account", type: "address" }],
    name: "balanceOf",
    outputs: [{ name: "", type: "uint256" }],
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
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
] as const;

// =============================================
// Helper functions
// =============================================

export function buildLZOptions(gasLimit: bigint): `0x${string}` {
  const gasHex = gasLimit.toString(16).padStart(32, "0");
  const option = "01" + gasHex;
  const optionLen = (option.length / 2).toString(16).padStart(4, "0");
  return ("0x0003" + "01" + optionLen + option) as `0x${string}`;
}

export function addressToBytes32(address: string): `0x${string}` {
  return `0x${address.replace("0x", "").padStart(64, "0")}` as `0x${string}`;
}

export function isValidAddress(addr: string): addr is `0x${string}` {
  return /^0x[0-9a-fA-F]{40}$/.test(addr);
}
