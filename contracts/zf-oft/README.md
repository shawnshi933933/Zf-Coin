# ZF Token — OFT Cross-chain Token

代币代号：**$ZF**
总供应量：**100,000,000 ZF**（1亿）
标准：**LayerZero OFT v2**（Omnichain Fungible Token）

## 合约说明

| 合约 | 网络 | 说明 |
|------|------|------|
| `ZFToken.sol` | Ethereum Sepolia | 主合约，部署时铸造1亿 ZF 到指定地址 |
| `ZFTokenPeer.sol` | Arbitrum Sepolia | 跨链对等合约，无初始铸造 |

## LayerZero 端点信息

| 网络 | Chain ID | LZ Endpoint ID | LZ Endpoint Address |
|------|----------|----------------|---------------------|
| Ethereum Sepolia | 11155111 | 40161 | `0x6EDCE65403992e310A62460808c4b910D972f10f` |
| Arbitrum Sepolia | 421614 | 40231 | `0x6EDCE65403992e310A62460808c4b910D972f10f` |

## 部署步骤

### 第一步：安装依赖

```bash
cd contracts/zf-oft
npm install
```

### 第二步：配置环境变量

```bash
cp .env.example .env
```

编辑 `.env` 文件，填入：
- `PRIVATE_KEY`：部署者钱包私钥（需要在两条链上都有测试 ETH）
- `SEPOLIA_RPC_URL`：Sepolia RPC（可用 Infura/Alchemy）
- `ARB_SEPOLIA_RPC_URL`：Arbitrum Sepolia RPC

> **获取测试 ETH：**
> - Sepolia ETH: https://sepoliafaucet.com 或 https://www.alchemy.com/faucets/ethereum-sepolia
> - Arbitrum Sepolia ETH: https://www.alchemy.com/faucets/arbitrum-sepolia

### 第三步：编译合约

```bash
npm run compile
```

### 第四步：在 Sepolia 部署主合约（铸造1亿 ZF）

```bash
npm run deploy:sepolia
```

部署成功后：
1. 复制输出的合约地址
2. 在 `.env` 中设置 `SEPOLIA_OFT_ADDRESS=<合约地址>`

### 第五步：在 Arbitrum Sepolia 部署对等合约

```bash
npm run deploy:arb-sepolia
```

部署成功后：
1. 复制输出的合约地址
2. 在 `.env` 中设置 `ARB_SEPOLIA_OFT_ADDRESS=<合约地址>`

### 第六步：设置跨链 Peer（双向绑定）

```bash
npx hardhat run scripts/set-peer.js --network sepolia
npx hardhat run scripts/set-peer.js --network arbitrum-sepolia
```

### 第七步：测试跨链桥接

```bash
# 发送 1000 ZF 从 Sepolia 到 Arbitrum Sepolia
npx hardhat run scripts/bridge-test.js --network sepolia
```

在 LayerZero 浏览器查看跨链消息状态：
https://testnet.layerzeroscan.com

## 验证合约（可选）

获取 API Key：
- Etherscan: https://etherscan.io/myapikey
- Arbiscan: https://arbiscan.io/myapikey

在 `.env` 中设置 `ETHERSCAN_API_KEY` 和 `ARBISCAN_API_KEY`，然后：

```bash
# 验证 Sepolia 上的 ZFToken
npx hardhat verify --network sepolia <SEPOLIA_OFT_ADDRESS> \
  "0x6EDCE65403992e310A62460808c4b910D972f10f" \
  "<DEPLOYER_ADDRESS>" \
  "0xc56f7063fd6d199ccc443dbbf4283be602d46343"

# 验证 Arbitrum Sepolia 上的 ZFTokenPeer
npx hardhat verify --network arbitrum-sepolia <ARB_SEPOLIA_OFT_ADDRESS> \
  "0x6EDCE65403992e310A62460808c4b910D972f10f" \
  "<DEPLOYER_ADDRESS>"
```

## 跨链机制说明

```
用户在 Sepolia 有 ZF tokens
            │
            │ 调用 send() + 支付 LZ fee
            ▼
   ZFToken (Sepolia)
   ─ 锁定/销毁用户的 ZF tokens
   ─ 发送 LayerZero 消息
            │
            │ LayerZero 跨链消息
            ▼
   ZFTokenPeer (Arbitrum Sepolia)
   ─ 铸造等量的 ZF tokens 给用户
```

## 文件结构

```
contracts/zf-oft/
├── contracts/
│   ├── ZFToken.sol         # 主链合约（Sepolia，含初始铸造）
│   └── ZFTokenPeer.sol     # 对等合约（Arbitrum Sepolia，无初始铸造）
├── scripts/
│   ├── deploy-sepolia.js   # 部署主合约
│   ├── deploy-arb-sepolia.js  # 部署对等合约
│   ├── set-peer.js         # 设置跨链 Peer 关系
│   └── bridge-test.js      # 跨链测试脚本
├── deployments/            # 部署记录（自动生成）
├── hardhat.config.js       # Hardhat 配置
├── .env.example            # 环境变量模板
└── README.md               # 本文件
```
