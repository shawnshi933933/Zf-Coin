/**
 * Deploy ZFTokenPeer on Arbitrum Sepolia (DESTINATION chain)
 *
 * This script deploys the peer ZFTokenPeer contract which:
 * - Has NO initial mint (tokens arrive via LayerZero bridge)
 * - Connects to LayerZero endpoint on Arbitrum Sepolia
 *
 * Run: npm run deploy:arb-sepolia
 * Or:  npx hardhat run scripts/deploy-arb-sepolia.js --network arbitrum-sepolia
 */

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

// LayerZero v2 Endpoint address on Arbitrum Sepolia
// Source: https://docs.layerzero.network/v2/deployments/testnet
const LZ_ENDPOINT_ARB_SEPOLIA = "0x6EDCE65403992e310A62460808c4b910D972f10f";

// LayerZero Endpoint ID for Arbitrum Sepolia
const EID_ARB_SEPOLIA = 40231;

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("=".repeat(60));
  console.log("  ZF Token — Deploying Peer on Arbitrum Sepolia");
  console.log("=".repeat(60));
  console.log(`Deployer:         ${deployer.address}`);
  console.log(`LZ Endpoint:      ${LZ_ENDPOINT_ARB_SEPOLIA}`);
  console.log(`LZ Endpoint ID:   ${EID_ARB_SEPOLIA}`);
  console.log("");

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Deployer balance: ${ethers.formatEther(balance)} ETH`);

  if (balance === 0n) {
    throw new Error("Deployer has no ETH! Please fund the deployer wallet with Arbitrum Sepolia ETH.");
  }

  console.log("\nDeploying ZFTokenPeer...");

  const ZFTokenPeer = await ethers.getContractFactory("ZFTokenPeer");
  const zfTokenPeer = await ZFTokenPeer.deploy(
    LZ_ENDPOINT_ARB_SEPOLIA, // LayerZero endpoint
    deployer.address          // delegate (owner / admin)
  );

  await zfTokenPeer.waitForDeployment();
  const contractAddress = await zfTokenPeer.getAddress();

  console.log(`\n✅ ZFTokenPeer deployed to: ${contractAddress}`);
  console.log(`   Network:      Arbitrum Sepolia (chainId: 421614)`);
  console.log(`   LZ EID:       ${EID_ARB_SEPOLIA}`);
  console.log(`   Tx hash:      ${zfTokenPeer.deploymentTransaction().hash}`);

  // Verify token details
  const name = await zfTokenPeer.name();
  const symbol = await zfTokenPeer.symbol();
  const decimals = await zfTokenPeer.decimals();
  const totalSupply = await zfTokenPeer.totalSupply();

  console.log("\n--- Token Details ---");
  console.log(`   Name:         ${name}`);
  console.log(`   Symbol:       ${symbol}`);
  console.log(`   Decimals:     ${decimals}`);
  console.log(`   Total Supply: ${ethers.formatUnits(totalSupply, decimals)} ${symbol} (0 — tokens arrive via bridge)`);

  // Save deployment info
  const deploymentInfo = {
    network: "arbitrum-sepolia",
    chainId: 421614,
    lzEndpointId: EID_ARB_SEPOLIA,
    lzEndpoint: LZ_ENDPOINT_ARB_SEPOLIA,
    contractName: "ZFTokenPeer",
    contractAddress: contractAddress,
    deployer: deployer.address,
    txHash: zfTokenPeer.deploymentTransaction().hash,
    deployedAt: new Date().toISOString(),
  };

  const deploymentsDir = path.join(__dirname, "../deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  fs.writeFileSync(
    path.join(deploymentsDir, "arb-sepolia.json"),
    JSON.stringify(deploymentInfo, null, 2)
  );

  console.log("\n📄 Deployment info saved to: deployments/arb-sepolia.json");

  console.log("\n=".repeat(60));
  console.log("  NEXT STEPS:");
  console.log("=".repeat(60));
  console.log("1. Update .env file:");
  console.log(`   ARB_SEPOLIA_OFT_ADDRESS=${contractAddress}`);
  console.log("");
  console.log("2. Set peers on both chains:");
  console.log("   npm run set-peer");
  console.log("");
  console.log("3. (Optional) Verify contract on Arbiscan:");
  console.log(`   npx hardhat verify --network arbitrum-sepolia ${contractAddress} \\`);
  console.log(`     "${LZ_ENDPOINT_ARB_SEPOLIA}" "${deployer.address}"`);
  console.log("=".repeat(60));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Deployment failed:", error);
    process.exit(1);
  });
