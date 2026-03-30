/**
 * Deploy ZFTokenAdapter on Ethereum Sepolia (SOURCE chain)
 *
 * This wraps the already-deployed ZF Token ERC20 with OFTAdapter
 * to enable cross-chain bridging via LayerZero v2.
 *
 * IMPORTANT: Users must call approve(adapterAddress, amount) on the ZF Token
 * ERC20 BEFORE calling send() on the adapter.
 *
 * Run: npm run deploy:sepolia
 * Or:  npx hardhat run scripts/deploy-sepolia.js --network sepolia
 */

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

// Already-deployed ZF Token ERC20 on Sepolia
const ZF_TOKEN_ADDRESS = "0x50260c1C071a6451bc80FDaBf1e8c950c4EabF42";

// LayerZero v2 Endpoint on Ethereum Sepolia
// https://docs.layerzero.network/v2/deployments/testnet
const LZ_ENDPOINT_SEPOLIA = "0x6EDCE65403992e310A62460808c4b910D972f10f";

// LayerZero Endpoint ID for Ethereum Sepolia
const EID_SEPOLIA = 40161;

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("=".repeat(60));
  console.log("  ZF Token — Deploying OFTAdapter on Sepolia");
  console.log("=".repeat(60));
  console.log(`Deployer:         ${deployer.address}`);
  console.log(`ZF Token ERC20:   ${ZF_TOKEN_ADDRESS}`);
  console.log(`LZ Endpoint:      ${LZ_ENDPOINT_SEPOLIA}`);
  console.log(`LZ Endpoint ID:   ${EID_SEPOLIA}`);
  console.log("");

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Deployer balance: ${ethers.formatEther(balance)} ETH`);

  if (balance === 0n) {
    throw new Error("Deployer has no ETH! Fund this wallet with Sepolia ETH first.");
  }

  console.log("\nDeploying ZFTokenAdapter...");

  const ZFTokenAdapter = await ethers.getContractFactory("ZFTokenAdapter");
  const adapter = await ZFTokenAdapter.deploy(
    ZF_TOKEN_ADDRESS,     // existing ZF ERC20
    LZ_ENDPOINT_SEPOLIA,  // LayerZero endpoint
    deployer.address      // delegate (owner)
  );

  await adapter.waitForDeployment();
  const adapterAddress = await adapter.getAddress();

  console.log(`\n✅ ZFTokenAdapter deployed to: ${adapterAddress}`);
  console.log(`   Network:        Ethereum Sepolia (chainId: 11155111)`);
  console.log(`   LZ EID:         ${EID_SEPOLIA}`);
  console.log(`   Wraps token:    ${ZF_TOKEN_ADDRESS}`);
  console.log(`   Tx hash:        ${adapter.deploymentTransaction().hash}`);

  // Verify wrapped token
  const token = await adapter.token();
  console.log(`\n   Wrapped token confirmed: ${token}`);

  // Save deployment info
  const deploymentInfo = {
    network: "sepolia",
    chainId: 11155111,
    lzEndpointId: EID_SEPOLIA,
    lzEndpoint: LZ_ENDPOINT_SEPOLIA,
    contractName: "ZFTokenAdapter",
    adapterAddress: adapterAddress,
    wrappedToken: ZF_TOKEN_ADDRESS,
    deployer: deployer.address,
    txHash: adapter.deploymentTransaction().hash,
    deployedAt: new Date().toISOString(),
  };

  const deploymentsDir = path.join(__dirname, "../deployments");
  if (!fs.existsSync(deploymentsDir)) fs.mkdirSync(deploymentsDir, { recursive: true });

  fs.writeFileSync(
    path.join(deploymentsDir, "sepolia.json"),
    JSON.stringify(deploymentInfo, null, 2)
  );

  console.log("\n📄 Saved to: deployments/sepolia.json");

  console.log("\n=".repeat(60));
  console.log("  NEXT STEPS:");
  console.log("=".repeat(60));
  console.log("1. Fill in .env:");
  console.log(`   SEPOLIA_ADAPTER_ADDRESS=${adapterAddress}`);
  console.log("");
  console.log("2. Deploy OFT on Arbitrum Sepolia:");
  console.log("   npm run deploy:arb-sepolia");
  console.log("");
  console.log("3. After both deploys, set peers:");
  console.log("   npm run set-peer");
  console.log("");
  console.log("4. (Optional) Verify on Etherscan:");
  console.log(`   npx hardhat verify --network sepolia ${adapterAddress} \\`);
  console.log(`     "${ZF_TOKEN_ADDRESS}" "${LZ_ENDPOINT_SEPOLIA}" "${deployer.address}"`);
  console.log("=".repeat(60));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Deployment failed:", error);
    process.exit(1);
  });
