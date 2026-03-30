/**
 * Bridge Test — Send ZF tokens from Sepolia to Arbitrum Sepolia
 *
 * This script demonstrates how to bridge ZF tokens cross-chain using LayerZero.
 * Run AFTER deploying both contracts and setting peers.
 *
 * Run: npx hardhat run scripts/bridge-test.js --network sepolia
 *
 * Prerequisites:
 *   - Both contracts deployed and peers set
 *   - Sender wallet has ZF tokens on Sepolia
 *   - Sender wallet has ETH on Sepolia to pay for the bridge fee
 */

const { ethers } = require("hardhat");
require("dotenv").config();

// LayerZero Endpoint ID for Arbitrum Sepolia (destination)
const EID_ARB_SEPOLIA = 40231;

// Minimal OFT ABI for bridging
const OFT_ABI = [
  "function balanceOf(address account) external view returns (uint256)",
  "function decimals() external view returns (uint8)",
  "function quoteSend((uint32 dstEid, bytes32 to, uint256 amountLD, uint256 minAmountLD, bytes extraOptions, bytes composeMsg, bytes oftCmd) sendParam, bool payInLzToken) external view returns ((uint256 nativeFee, uint256 lzTokenFee) msgFee)",
  "function send((uint32 dstEid, bytes32 to, uint256 amountLD, uint256 minAmountLD, bytes extraOptions, bytes composeMsg, bytes oftCmd) sendParam, (uint256 nativeFee, uint256 lzTokenFee) fee, address refundAddress) external payable returns ((bytes32 guid, uint64 nonce, (uint256 nativeFee, uint256 lzTokenFee) fee) msgReceipt, (uint256 amountSentLD, uint256 amountReceivedLD) oftReceipt)",
];

// Options builder helper (type 1 executor option: gas limit only)
function buildOptions(gasLimit) {
  // ExecutorLzReceiveOption: type=1, gas=gasLimit
  // Encoding: 0x0003 (type 3 = executor options) + 0x0001 (worker ID 1) + option bytes
  // Option: type=1 (lzReceive), gas limit
  const TYPE_3 = "0x0003";
  const WORKER_ID = "01";
  // lzReceive option: type 1 = 0x01, gas as uint128 (16 bytes)
  const optionType = "01";
  const gasHex = gasLimit.toString(16).padStart(32, "0");
  const option = optionType + gasHex;
  const optionLength = (option.length / 2).toString(16).padStart(4, "0");
  return TYPE_3 + WORKER_ID + optionLength + option;
}

function addressToBytes32(address) {
  return ethers.zeroPadValue(address, 32);
}

async function main() {
  const [signer] = await ethers.getSigners();

  const sepoliaAddress = process.env.SEPOLIA_OFT_ADDRESS;
  const arbSepoliaAddress = process.env.ARB_SEPOLIA_OFT_ADDRESS;

  if (!sepoliaAddress || !arbSepoliaAddress) {
    throw new Error("Missing env vars! Set SEPOLIA_OFT_ADDRESS and ARB_SEPOLIA_OFT_ADDRESS");
  }

  console.log("=".repeat(60));
  console.log("  ZF Token — Cross-chain Bridge Test");
  console.log("  Sepolia → Arbitrum Sepolia");
  console.log("=".repeat(60));
  console.log(`Sender:            ${signer.address}`);
  console.log(`Sepolia OFT:       ${sepoliaAddress}`);
  console.log(`Arb Sepolia OFT:   ${arbSepoliaAddress}`);
  console.log("");

  const zfToken = new ethers.Contract(sepoliaAddress, OFT_ABI, signer);
  const decimals = 18;

  // Amount to bridge: 1000 ZF tokens
  const amountToBridge = ethers.parseUnits("1000", decimals);
  const minAmount = ethers.parseUnits("999", decimals); // 0.1% slippage tolerance

  // Check balance
  const balance = await zfToken.balanceOf(signer.address);
  console.log(`ZF balance on Sepolia: ${ethers.formatUnits(balance, decimals)} ZF`);

  if (balance < amountToBridge) {
    throw new Error(`Insufficient ZF balance! Have ${ethers.formatUnits(balance, decimals)}, need 1000 ZF`);
  }

  // Build send parameters
  const sendParam = {
    dstEid: EID_ARB_SEPOLIA,
    to: addressToBytes32(signer.address), // Send to same address on destination chain
    amountLD: amountToBridge,
    minAmountLD: minAmount,
    extraOptions: buildOptions(200000), // 200k gas for destination tx
    composeMsg: "0x",
    oftCmd: "0x",
  };

  console.log(`\nBridging ${ethers.formatUnits(amountToBridge, decimals)} ZF tokens...`);
  console.log(`Destination EID: ${EID_ARB_SEPOLIA} (Arbitrum Sepolia)`);
  console.log(`Recipient: ${signer.address}`);

  // Get fee quote
  console.log("\nGetting fee quote...");
  const feeQuote = await zfToken.quoteSend(sendParam, false);
  console.log(`Bridge fee: ${ethers.formatEther(feeQuote.nativeFee)} ETH`);

  // Send tokens cross-chain
  console.log("\nSending cross-chain transaction...");
  const tx = await zfToken.send(
    sendParam,
    { nativeFee: feeQuote.nativeFee, lzTokenFee: 0n },
    signer.address, // refund address for excess fees
    { value: feeQuote.nativeFee }
  );

  console.log(`\nTx sent: ${tx.hash}`);
  console.log("Waiting for confirmation...");
  const receipt = await tx.wait();
  console.log(`✅ Transaction confirmed! Block: ${receipt.blockNumber}`);

  console.log("\n=".repeat(60));
  console.log("  SUCCESS! Tokens are being bridged.");
  console.log("=".repeat(60));
  console.log("");
  console.log("Track your cross-chain message on LayerZero Scan:");
  console.log(`  https://testnet.layerzeroscan.com/tx/${tx.hash}`);
  console.log("");
  console.log("The tokens should arrive on Arbitrum Sepolia within ~1-2 minutes.");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Bridge test failed:", error);
    process.exit(1);
  });
