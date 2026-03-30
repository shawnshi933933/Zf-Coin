/**
 * Bridge Test — Send ZF tokens from Sepolia to Arbitrum Sepolia via OFTAdapter
 *
 * Flow:
 *   1. approve() ZFTokenAdapter to spend your ZF tokens from the ERC20 contract
 *   2. send() on ZFTokenAdapter — locks tokens on Sepolia
 *   3. LayerZero delivers message to Arbitrum Sepolia
 *   4. ZFTokenOFT mints equivalent ZF tokens on Arbitrum Sepolia
 *
 * Run: npm run bridge-test
 * Or:  npx hardhat run scripts/bridge-test.js --network sepolia
 */

const { ethers } = require("hardhat");
require("dotenv").config();

// Existing ZF Token ERC20 on Sepolia
const ZF_TOKEN_ADDRESS = "0x50260c1C071a6451bc80FDaBf1e8c950c4EabF42";

const EID_ARB_SEPOLIA = 40231;

// Amount to bridge (edit as needed)
const AMOUNT_TO_BRIDGE = ethers.parseUnits("100", 18); // 100 ZF

const ERC20_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)",
  "function balanceOf(address account) external view returns (uint256)",
];

const ADAPTER_ABI = [
  "function quoteSend((uint32 dstEid, bytes32 to, uint256 amountLD, uint256 minAmountLD, bytes extraOptions, bytes composeMsg, bytes oftCmd) sendParam, bool payInLzToken) external view returns ((uint256 nativeFee, uint256 lzTokenFee) msgFee)",
  "function send((uint32 dstEid, bytes32 to, uint256 amountLD, uint256 minAmountLD, bytes extraOptions, bytes composeMsg, bytes oftCmd) sendParam, (uint256 nativeFee, uint256 lzTokenFee) fee, address refundAddress) external payable",
];

function addressToBytes32(address) {
  return ethers.zeroPadValue(address, 32);
}

function buildOptions(gasLimit) {
  const gasHex = gasLimit.toString(16).padStart(32, "0");
  const option = "01" + gasHex;
  const optionLen = (option.length / 2).toString(16).padStart(4, "0");
  return "0x0003" + "01" + optionLen + option;
}

async function main() {
  const [signer] = await ethers.getSigners();

  const adapterAddress = process.env.SEPOLIA_ADAPTER_ADDRESS;
  const arbOftAddress = process.env.ARB_SEPOLIA_OFT_ADDRESS;

  if (!adapterAddress || !arbOftAddress) {
    throw new Error("Set SEPOLIA_ADAPTER_ADDRESS and ARB_SEPOLIA_OFT_ADDRESS in .env");
  }

  console.log("=".repeat(60));
  console.log("  ZF Token Bridge Test — Sepolia → Arbitrum Sepolia");
  console.log("=".repeat(60));
  console.log(`Signer:       ${signer.address}`);
  console.log(`ZF Token:     ${ZF_TOKEN_ADDRESS}`);
  console.log(`Adapter:      ${adapterAddress}`);
  console.log(`Dest OFT:     ${arbOftAddress}`);
  console.log(`Amount:       ${ethers.formatUnits(AMOUNT_TO_BRIDGE, 18)} ZF`);
  console.log("");

  const zfToken = new ethers.Contract(ZF_TOKEN_ADDRESS, ERC20_ABI, signer);
  const adapter = new ethers.Contract(adapterAddress, ADAPTER_ABI, signer);

  // Check balance
  const balance = await zfToken.balanceOf(signer.address);
  console.log(`ZF balance: ${ethers.formatUnits(balance, 18)} ZF`);

  if (balance < AMOUNT_TO_BRIDGE) {
    throw new Error(`Insufficient ZF balance. Have ${ethers.formatUnits(balance, 18)}, need ${ethers.formatUnits(AMOUNT_TO_BRIDGE, 18)}`);
  }

  // Step 1: Approve
  const allowance = await zfToken.allowance(signer.address, adapterAddress);
  if (allowance < AMOUNT_TO_BRIDGE) {
    console.log("\nStep 1: Approving adapter to spend ZF tokens...");
    const approveTx = await zfToken.approve(adapterAddress, AMOUNT_TO_BRIDGE);
    console.log(`  Tx: ${approveTx.hash}`);
    await approveTx.wait();
    console.log("  ✅ Approved!");
  } else {
    console.log("\nStep 1: ✅ Already approved.");
  }

  // Step 2: Build send params
  const sendParam = {
    dstEid: EID_ARB_SEPOLIA,
    to: addressToBytes32(signer.address),
    amountLD: AMOUNT_TO_BRIDGE,
    minAmountLD: AMOUNT_TO_BRIDGE * 99n / 100n,
    extraOptions: buildOptions(200000n),
    composeMsg: "0x",
    oftCmd: "0x",
  };

  // Step 3: Quote fee
  console.log("\nStep 2: Getting bridge fee quote...");
  const feeQuote = await adapter.quoteSend(sendParam, false);
  console.log(`  Bridge fee: ${ethers.formatEther(feeQuote.nativeFee)} ETH`);

  // Step 4: Send
  console.log("\nStep 3: Sending cross-chain transaction...");
  const tx = await adapter.send(
    sendParam,
    { nativeFee: feeQuote.nativeFee, lzTokenFee: 0n },
    signer.address,
    { value: feeQuote.nativeFee }
  );
  console.log(`  Tx: ${tx.hash}`);
  await tx.wait();
  console.log("  ✅ Transaction confirmed!");

  console.log("\n=".repeat(60));
  console.log("  SUCCESS! Tokens are being bridged.");
  console.log("=".repeat(60));
  console.log(`\nTrack on LayerZero Scan:`);
  console.log(`  https://testnet.layerzeroscan.com/tx/${tx.hash}`);
  console.log("\nTokens should arrive on Arbitrum Sepolia within ~1-2 minutes.");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Bridge test failed:", error);
    process.exit(1);
  });
