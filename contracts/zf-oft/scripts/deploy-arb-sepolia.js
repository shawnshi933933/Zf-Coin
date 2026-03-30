/**
 * Deploy ZFTokenOFT on Arbitrum Sepolia (DESTINATION chain)
 *
 * This is a standard OFT that mints ZF tokens when they arrive from Sepolia
 * (via ZFTokenAdapter) and burns them when bridged back.
 *
 * Run: npm run deploy:arb-sepolia
 * Or:  npx hardhat run scripts/deploy-arb-sepolia.js --network arbitrum-sepolia
 */

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

// LayerZero v2 Endpoint on Arbitrum Sepolia
// https://docs.layerzero.network/v2/deployments/testnet
const LZ_ENDPOINT_ARB_SEPOLIA = "0x6EDCE65403992e310A62460808c4b910D972f10f";

// LayerZero Endpoint ID for Arbitrum Sepolia
const EID_ARB_SEPOLIA = 40231;

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("=".repeat(60));
  console.log("  ZF Token — Deploying OFT on Arbitrum Sepolia");
  console.log("=".repeat(60));
  console.log(`Deployer:         ${deployer.address}`);
  console.log(`LZ Endpoint:      ${LZ_ENDPOINT_ARB_SEPOLIA}`);
  console.log(`LZ Endpoint ID:   ${EID_ARB_SEPOLIA}`);
  console.log("");

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Deployer balance: ${ethers.formatEther(balance)} ETH`);

  if (balance === 0n) {
    throw new Error("Deployer has no ETH! Fund this wallet with Arbitrum Sepolia ETH first.");
  }

  console.log("\nDeploying ZFTokenOFT...");

  const ZFTokenOFT = await ethers.getContractFactory("ZFTokenOFT");
  const zfOFT = await ZFTokenOFT.deploy(
    LZ_ENDPOINT_ARB_SEPOLIA, // LayerZero endpoint
    deployer.address          // delegate (owner)
  );

  await zfOFT.waitForDeployment();
  const contractAddress = await zfOFT.getAddress();

  console.log(`\n✅ ZFTokenOFT deployed to: ${contractAddress}`);
  console.log(`   Network:      Arbitrum Sepolia (chainId: 421614)`);
  console.log(`   LZ EID:       ${EID_ARB_SEPOLIA}`);
  console.log(`   Tx hash:      ${zfOFT.deploymentTransaction().hash}`);

  const name = await zfOFT.name();
  const symbol = await zfOFT.symbol();
  const decimals = await zfOFT.decimals();

  console.log(`\n   Token name:   ${name}`);
  console.log(`   Symbol:       ${symbol}`);
  console.log(`   Decimals:     ${decimals}`);
  console.log(`   Total Supply: 0 (tokens arrive via bridge)`);

  // Save deployment info
  const deploymentInfo = {
    network: "arbitrum-sepolia",
    chainId: 421614,
    lzEndpointId: EID_ARB_SEPOLIA,
    lzEndpoint: LZ_ENDPOINT_ARB_SEPOLIA,
    contractName: "ZFTokenOFT",
    contractAddress: contractAddress,
    deployer: deployer.address,
    txHash: zfOFT.deploymentTransaction().hash,
    deployedAt: new Date().toISOString(),
  };

  const deploymentsDir = path.join(__dirname, "../deployments");
  if (!fs.existsSync(deploymentsDir)) fs.mkdirSync(deploymentsDir, { recursive: true });

  fs.writeFileSync(
    path.join(deploymentsDir, "arb-sepolia.json"),
    JSON.stringify(deploymentInfo, null, 2)
  );

  console.log("\n📄 Saved to: deployments/arb-sepolia.json");

  console.log("\n=".repeat(60));
  console.log("  NEXT STEPS:");
  console.log("=".repeat(60));
  console.log("1. Fill in .env:");
  console.log(`   ARB_SEPOLIA_OFT_ADDRESS=${contractAddress}`);
  console.log("");
  console.log("2. Set peers on both chains:");
  console.log("   npm run set-peer");
  console.log("");
  console.log("3. (Optional) Verify on Arbiscan:");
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
