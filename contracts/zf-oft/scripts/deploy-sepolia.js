/**
 * Deploy ZFToken on Ethereum Sepolia (SOURCE chain)
 *
 * This script deploys the main ZFToken contract which:
 * - Mints 100,000,000 ZF tokens to the specified receiver address
 * - Connects to LayerZero endpoint on Sepolia
 *
 * Run: npm run deploy:sepolia
 * Or:  npx hardhat run scripts/deploy-sepolia.js --network sepolia
 */

const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

// LayerZero v2 Endpoint address on Ethereum Sepolia
// Source: https://docs.layerzero.network/v2/deployments/testnet
const LZ_ENDPOINT_SEPOLIA = "0x6EDCE65403992e310A62460808c4b910D972f10f";

// LayerZero Endpoint ID for Ethereum Sepolia
const EID_SEPOLIA = 40161;

// Receiver of the initial 100 million ZF tokens
const TOKEN_RECEIVER = "0xc56f7063fd6d199ccc443dbbf4283be602d46343";

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("=".repeat(60));
  console.log("  ZF Token — Deploying on Ethereum Sepolia");
  console.log("=".repeat(60));
  console.log(`Deployer:         ${deployer.address}`);
  console.log(`Token receiver:   ${TOKEN_RECEIVER}`);
  console.log(`LZ Endpoint:      ${LZ_ENDPOINT_SEPOLIA}`);
  console.log(`LZ Endpoint ID:   ${EID_SEPOLIA}`);
  console.log("");

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Deployer balance: ${ethers.formatEther(balance)} ETH`);

  if (balance === 0n) {
    throw new Error("Deployer has no ETH! Please fund the deployer wallet with Sepolia ETH.");
  }

  console.log("\nDeploying ZFToken...");

  const ZFToken = await ethers.getContractFactory("ZFToken");
  const zfToken = await ZFToken.deploy(
    LZ_ENDPOINT_SEPOLIA,  // LayerZero endpoint
    deployer.address,     // delegate (owner / admin)
    TOKEN_RECEIVER        // initial token receiver (100M ZF)
  );

  await zfToken.waitForDeployment();
  const contractAddress = await zfToken.getAddress();

  console.log(`\n✅ ZFToken deployed to: ${contractAddress}`);
  console.log(`   Network:      Ethereum Sepolia (chainId: 11155111)`);
  console.log(`   LZ EID:       ${EID_SEPOLIA}`);
  console.log(`   Tx hash:      ${zfToken.deploymentTransaction().hash}`);

  // Verify token details
  const name = await zfToken.name();
  const symbol = await zfToken.symbol();
  const decimals = await zfToken.decimals();
  const totalSupply = await zfToken.totalSupply();
  const receiverBalance = await zfToken.balanceOf(TOKEN_RECEIVER);

  console.log("\n--- Token Details ---");
  console.log(`   Name:         ${name}`);
  console.log(`   Symbol:       ${symbol}`);
  console.log(`   Decimals:     ${decimals}`);
  console.log(`   Total Supply: ${ethers.formatUnits(totalSupply, decimals)} ${symbol}`);
  console.log(`   Receiver bal: ${ethers.formatUnits(receiverBalance, decimals)} ${symbol}`);

  // Save deployment info
  const deploymentInfo = {
    network: "sepolia",
    chainId: 11155111,
    lzEndpointId: EID_SEPOLIA,
    lzEndpoint: LZ_ENDPOINT_SEPOLIA,
    contractName: "ZFToken",
    contractAddress: contractAddress,
    deployer: deployer.address,
    tokenReceiver: TOKEN_RECEIVER,
    txHash: zfToken.deploymentTransaction().hash,
    deployedAt: new Date().toISOString(),
  };

  const deploymentsDir = path.join(__dirname, "../deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  fs.writeFileSync(
    path.join(deploymentsDir, "sepolia.json"),
    JSON.stringify(deploymentInfo, null, 2)
  );

  console.log("\n📄 Deployment info saved to: deployments/sepolia.json");

  console.log("\n=".repeat(60));
  console.log("  NEXT STEPS:");
  console.log("=".repeat(60));
  console.log("1. Update .env file:");
  console.log(`   SEPOLIA_OFT_ADDRESS=${contractAddress}`);
  console.log("");
  console.log("2. Deploy on Arbitrum Sepolia:");
  console.log("   npm run deploy:arb-sepolia");
  console.log("");
  console.log("3. After both deployments, set peers:");
  console.log("   npm run set-peer");
  console.log("");
  console.log("4. (Optional) Verify contract on Etherscan:");
  console.log(`   npx hardhat verify --network sepolia ${contractAddress} \\`);
  console.log(`     "${LZ_ENDPOINT_SEPOLIA}" "${deployer.address}" "${TOKEN_RECEIVER}"`);
  console.log("=".repeat(60));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ Deployment failed:", error);
    process.exit(1);
  });
