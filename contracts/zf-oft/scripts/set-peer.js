/**
 * Set Peers — Links ZFTokenAdapter (Sepolia) <-> ZFTokenOFT (Arbitrum Sepolia)
 *
 * Must be run on BOTH networks after both contracts are deployed.
 * This authorizes cross-chain message passing between the two contracts.
 *
 * Run on each network:
 *   npx hardhat run scripts/set-peer.js --network sepolia
 *   npx hardhat run scripts/set-peer.js --network arbitrum-sepolia
 *
 * Prerequisites:
 *   .env must have SEPOLIA_ADAPTER_ADDRESS and ARB_SEPOLIA_OFT_ADDRESS
 */

const { ethers } = require("hardhat");
require("dotenv").config();

const EID_SEPOLIA = 40161;
const EID_ARB_SEPOLIA = 40231;

const OFT_ABI = [
  "function setPeer(uint32 _eid, bytes32 _peer) external",
  "function peers(uint32 _eid) external view returns (bytes32)",
  "function owner() external view returns (address)",
];

function addressToBytes32(addr) {
  return ethers.zeroPadValue(addr, 32);
}

async function main() {
  const network = hre.network.name;
  const [signer] = await ethers.getSigners();

  console.log("=".repeat(60));
  console.log(`  ZF Token — Setting Peer on ${network}`);
  console.log("=".repeat(60));
  console.log(`Signer: ${signer.address}`);

  const adapterAddress = process.env.SEPOLIA_ADAPTER_ADDRESS;
  const arbOftAddress = process.env.ARB_SEPOLIA_OFT_ADDRESS;

  if (!adapterAddress || !arbOftAddress) {
    throw new Error(
      "Missing env vars! Set SEPOLIA_ADAPTER_ADDRESS and ARB_SEPOLIA_OFT_ADDRESS in .env"
    );
  }

  console.log(`Sepolia Adapter:      ${adapterAddress}`);
  console.log(`Arb Sepolia OFT:      ${arbOftAddress}`);
  console.log("");

  if (network === "sepolia") {
    console.log("Setting peer on Sepolia Adapter...");
    console.log(`  Adapter:     ${adapterAddress} (EID ${EID_SEPOLIA})`);
    console.log(`  Peer:        ${arbOftAddress} (EID ${EID_ARB_SEPOLIA})`);

    const adapter = new ethers.Contract(adapterAddress, OFT_ABI, signer);

    const owner = await adapter.owner();
    if (owner.toLowerCase() !== signer.address.toLowerCase()) {
      throw new Error(`Not the owner! Owner=${owner}, signer=${signer.address}`);
    }

    const existingPeer = await adapter.peers(EID_ARB_SEPOLIA);
    const expectedPeer = addressToBytes32(arbOftAddress);

    if (existingPeer === expectedPeer) {
      console.log("✅ Peer already set correctly on Sepolia Adapter!");
    } else {
      const tx = await adapter.setPeer(EID_ARB_SEPOLIA, expectedPeer);
      console.log(`\nTx: ${tx.hash}`);
      await tx.wait();
      console.log("✅ Peer set on Sepolia Adapter!");
      const newPeer = await adapter.peers(EID_ARB_SEPOLIA);
      console.log(`   peer[${EID_ARB_SEPOLIA}] = ${newPeer}`);
    }

  } else if (network === "arbitrum-sepolia") {
    console.log("Setting peer on Arbitrum Sepolia OFT...");
    console.log(`  OFT:         ${arbOftAddress} (EID ${EID_ARB_SEPOLIA})`);
    console.log(`  Peer:        ${adapterAddress} (EID ${EID_SEPOLIA})`);

    const oft = new ethers.Contract(arbOftAddress, OFT_ABI, signer);

    const owner = await oft.owner();
    if (owner.toLowerCase() !== signer.address.toLowerCase()) {
      throw new Error(`Not the owner! Owner=${owner}, signer=${signer.address}`);
    }

    const existingPeer = await oft.peers(EID_SEPOLIA);
    const expectedPeer = addressToBytes32(adapterAddress);

    if (existingPeer === expectedPeer) {
      console.log("✅ Peer already set correctly on Arbitrum Sepolia OFT!");
    } else {
      const tx = await oft.setPeer(EID_SEPOLIA, expectedPeer);
      console.log(`\nTx: ${tx.hash}`);
      await tx.wait();
      console.log("✅ Peer set on Arbitrum Sepolia OFT!");
      const newPeer = await oft.peers(EID_SEPOLIA);
      console.log(`   peer[${EID_SEPOLIA}] = ${newPeer}`);
    }

  } else {
    throw new Error(`Unknown network: ${network}`);
  }

  console.log("\n=".repeat(60));
  if (network === "sepolia") {
    console.log("  Now run on Arbitrum Sepolia:");
    console.log("  npx hardhat run scripts/set-peer.js --network arbitrum-sepolia");
  } else {
    console.log("  Both peers set! Bridge is ready.");
    console.log("  Test bridge: npm run bridge-test");
  }
  console.log("=".repeat(60));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Set peer failed:", error);
    process.exit(1);
  });
