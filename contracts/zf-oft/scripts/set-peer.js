/**
 * Set Peers — Links ZFToken (Sepolia) <-> ZFTokenPeer (Arbitrum Sepolia)
 *
 * This script must be run on BOTH networks after both contracts are deployed.
 * It calls setPeer() to authorize cross-chain communication between the two OFTs.
 *
 * Run: npm run set-peer
 * Or individually:
 *   npx hardhat run scripts/set-peer.js --network sepolia
 *   npx hardhat run scripts/set-peer.js --network arbitrum-sepolia
 *
 * Prerequisites:
 *   - .env file with SEPOLIA_OFT_ADDRESS and ARB_SEPOLIA_OFT_ADDRESS filled in
 */

const { ethers } = require("hardhat");
require("dotenv").config();

// LayerZero Endpoint IDs
const EID_SEPOLIA = 40161;
const EID_ARB_SEPOLIA = 40231;

// Minimal ABI for setPeer and peers
const OFT_ABI = [
  "function setPeer(uint32 _eid, bytes32 _peer) external",
  "function peers(uint32 _eid) external view returns (bytes32)",
  "function owner() external view returns (address)",
];

function addressToBytes32(address) {
  return ethers.zeroPadValue(address, 32);
}

async function main() {
  const network = hre.network.name;
  const [signer] = await ethers.getSigners();

  console.log("=".repeat(60));
  console.log(`  ZF Token — Setting Peer on ${network}`);
  console.log("=".repeat(60));
  console.log(`Signer: ${signer.address}`);

  const sepoliaAddress = process.env.SEPOLIA_OFT_ADDRESS;
  const arbSepoliaAddress = process.env.ARB_SEPOLIA_OFT_ADDRESS;

  if (!sepoliaAddress || !arbSepoliaAddress) {
    throw new Error(
      "Missing env vars! Please set SEPOLIA_OFT_ADDRESS and ARB_SEPOLIA_OFT_ADDRESS in your .env file."
    );
  }

  console.log(`Sepolia ZFToken:        ${sepoliaAddress}`);
  console.log(`Arb Sepolia ZFTokenPeer: ${arbSepoliaAddress}`);
  console.log("");

  if (network === "sepolia") {
    // On Sepolia: set peer to Arbitrum Sepolia contract
    console.log("Setting peer on Sepolia...");
    console.log(`  This contract:     ${sepoliaAddress} (ZFToken, EID ${EID_SEPOLIA})`);
    console.log(`  Peer contract:     ${arbSepoliaAddress} (ZFTokenPeer, EID ${EID_ARB_SEPOLIA})`);

    const zfToken = new ethers.Contract(sepoliaAddress, OFT_ABI, signer);

    // Check ownership
    const owner = await zfToken.owner();
    if (owner.toLowerCase() !== signer.address.toLowerCase()) {
      throw new Error(`You are not the owner! Owner is ${owner}, signer is ${signer.address}`);
    }

    // Check if peer is already set
    const existingPeer = await zfToken.peers(EID_ARB_SEPOLIA);
    const expectedPeer = addressToBytes32(arbSepoliaAddress);

    if (existingPeer === expectedPeer) {
      console.log("✅ Peer is already set correctly on Sepolia!");
    } else {
      const tx = await zfToken.setPeer(EID_ARB_SEPOLIA, expectedPeer);
      console.log(`\nTx sent: ${tx.hash}`);
      await tx.wait();
      console.log("✅ Peer set successfully on Sepolia!");

      // Verify
      const newPeer = await zfToken.peers(EID_ARB_SEPOLIA);
      console.log(`   Verified peer[${EID_ARB_SEPOLIA}]: ${newPeer}`);
    }
  } else if (network === "arbitrum-sepolia") {
    // On Arbitrum Sepolia: set peer to Sepolia contract
    console.log("Setting peer on Arbitrum Sepolia...");
    console.log(`  This contract:     ${arbSepoliaAddress} (ZFTokenPeer, EID ${EID_ARB_SEPOLIA})`);
    console.log(`  Peer contract:     ${sepoliaAddress} (ZFToken, EID ${EID_SEPOLIA})`);

    const zfTokenPeer = new ethers.Contract(arbSepoliaAddress, OFT_ABI, signer);

    // Check ownership
    const owner = await zfTokenPeer.owner();
    if (owner.toLowerCase() !== signer.address.toLowerCase()) {
      throw new Error(`You are not the owner! Owner is ${owner}, signer is ${signer.address}`);
    }

    // Check if peer is already set
    const existingPeer = await zfTokenPeer.peers(EID_SEPOLIA);
    const expectedPeer = addressToBytes32(sepoliaAddress);

    if (existingPeer === expectedPeer) {
      console.log("✅ Peer is already set correctly on Arbitrum Sepolia!");
    } else {
      const tx = await zfTokenPeer.setPeer(EID_SEPOLIA, expectedPeer);
      console.log(`\nTx sent: ${tx.hash}`);
      await tx.wait();
      console.log("✅ Peer set successfully on Arbitrum Sepolia!");

      // Verify
      const newPeer = await zfTokenPeer.peers(EID_SEPOLIA);
      console.log(`   Verified peer[${EID_SEPOLIA}]: ${newPeer}`);
    }
  } else {
    throw new Error(`Unknown network: ${network}. Use --network sepolia or --network arbitrum-sepolia`);
  }

  console.log("\n=".repeat(60));
  console.log("  DONE!");
  console.log("=".repeat(60));

  if (network === "sepolia") {
    console.log("Now run on Arbitrum Sepolia:");
    console.log("  npx hardhat run scripts/set-peer.js --network arbitrum-sepolia");
  } else {
    console.log("Both peers are set! Cross-chain bridging is now enabled.");
    console.log("");
    console.log("To bridge tokens, use the send() function or run:");
    console.log("  npx hardhat run scripts/bridge-test.js --network sepolia");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Set peer failed:", error);
    process.exit(1);
  });
