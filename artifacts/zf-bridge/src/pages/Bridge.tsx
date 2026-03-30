import { useState, useEffect } from "react";
import {
  useAccount,
  useConnect,
  useDisconnect,
  useChainId,
  useSwitchChain,
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
  useBalance,
} from "wagmi";
import { sepolia, arbitrumSepolia } from "wagmi/chains";
import { formatUnits, parseUnits } from "viem";
import {
  OFT_ABI,
  CONTRACT_ADDRESSES,
  LZ_ENDPOINT_IDS,
  CHAIN_NAMES,
  CHAIN_COLORS,
  LZ_SCAN_URL,
  buildLZOptions,
  addressToBytes32,
} from "@/lib/contracts";

const SUPPORTED_CHAINS = [sepolia, arbitrumSepolia];
const GAS_LIMIT = 200_000n;

function truncateAddress(addr: string) {
  return addr.slice(0, 6) + "..." + addr.slice(-4);
}

function formatBalance(val: bigint | undefined, decimals = 18) {
  if (val === undefined) return "—";
  const formatted = parseFloat(formatUnits(val, decimals));
  return formatted.toLocaleString("en-US", { maximumFractionDigits: 4 });
}

function ChainBadge({ chainId }: { chainId: number }) {
  const name = CHAIN_NAMES[chainId] || "Unknown";
  const color = CHAIN_COLORS[chainId] || "#888";
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold text-white"
      style={{ background: color + "22", border: `1px solid ${color}55`, color }}
    >
      <span className="w-2 h-2 rounded-full" style={{ background: color }} />
      {name}
    </span>
  );
}

export default function Bridge() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();

  const [amount, setAmount] = useState("");
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const [feeLoading, setFeeLoading] = useState(false);
  const [quotedFee, setQuotedFee] = useState<bigint | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sepoliaAddr, setSepoliaAddr] = useState(CONTRACT_ADDRESSES[sepolia.id] || "");
  const [arbAddr, setArbAddr] = useState(CONTRACT_ADDRESSES[arbitrumSepolia.id] || "");

  const isOnSepolia = chainId === sepolia.id;
  const isOnArbSepolia = chainId === arbitrumSepolia.id;
  const isOnSupportedChain = isOnSepolia || isOnArbSepolia;

  const srcChainId = chainId;
  const dstChainId = isOnSepolia ? arbitrumSepolia.id : sepolia.id;
  const srcContractAddr = (isOnSepolia ? sepoliaAddr : arbAddr) as `0x${string}`;
  const dstContractAddr = (isOnSepolia ? arbAddr : sepoliaAddr) as `0x${string}`;

  const contractReady = srcContractAddr && srcContractAddr.startsWith("0x") && srcContractAddr.length === 42;

  // Balances
  const { data: srcBalance, refetch: refetchSrc } = useReadContract({
    address: contractReady ? srcContractAddr : undefined,
    abi: OFT_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: srcChainId,
    query: { enabled: !!address && contractReady },
  });

  const dstContractReady = dstContractAddr && dstContractAddr.startsWith("0x") && dstContractAddr.length === 42;
  const { data: dstBalance, refetch: refetchDst } = useReadContract({
    address: dstContractReady ? dstContractAddr : undefined,
    abi: OFT_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: dstChainId,
    query: { enabled: !!address && dstContractReady },
  });

  const { data: ethBalance } = useBalance({ address, chainId: srcChainId });

  // Quote fee
  const { data: feeQuote } = useReadContract({
    address: contractReady ? srcContractAddr : undefined,
    abi: OFT_ABI,
    functionName: "quoteSend",
    args: address && amount && Number(amount) > 0
      ? [
          {
            dstEid: LZ_ENDPOINT_IDS[dstChainId],
            to: addressToBytes32(address),
            amountLD: parseUnits(amount || "0", 18),
            minAmountLD: parseUnits(amount || "0", 18) * 99n / 100n,
            extraOptions: buildLZOptions(BigInt(GAS_LIMIT)),
            composeMsg: "0x",
            oftCmd: "0x",
          },
          false,
        ]
      : undefined,
    chainId: srcChainId,
    query: { enabled: !!address && contractReady && !!amount && Number(amount) > 0 },
  });

  useEffect(() => {
    if (feeQuote) {
      setQuotedFee(feeQuote.nativeFee);
    }
  }, [feeQuote]);

  // Send
  const { writeContractAsync, isPending: isSending } = useWriteContract();
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => {
    if (isConfirmed) {
      refetchSrc();
      refetchDst();
    }
  }, [isConfirmed]);

  async function handleBridge() {
    if (!address || !amount || !quotedFee || !contractReady) return;
    setSendError(null);
    try {
      const amountLD = parseUnits(amount, 18);
      const minAmountLD = amountLD * 99n / 100n;

      const hash = await writeContractAsync({
        address: srcContractAddr,
        abi: OFT_ABI,
        functionName: "send",
        args: [
          {
            dstEid: LZ_ENDPOINT_IDS[dstChainId],
            to: addressToBytes32(address),
            amountLD,
            minAmountLD,
            extraOptions: buildLZOptions(BigInt(GAS_LIMIT)),
            composeMsg: "0x",
            oftCmd: "0x",
          },
          { nativeFee: quotedFee, lzTokenFee: 0n },
          address,
        ],
        value: quotedFee,
        chainId: srcChainId,
      });
      setTxHash(hash);
      setAmount("");
      setQuotedFee(null);
    } catch (e: any) {
      setSendError(e?.shortMessage || e?.message || "Transaction failed");
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
            <span className="text-primary font-bold text-sm">ZF</span>
          </div>
          <div>
            <h1 className="font-bold text-lg leading-none">$ZF Token Bridge</h1>
            <p className="text-xs text-muted-foreground mt-0.5">Powered by LayerZero v2</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {isConnected && isOnSupportedChain && (
            <ChainBadge chainId={chainId} />
          )}
          {isConnected ? (
            <button
              onClick={() => disconnect()}
              className="text-sm px-3 py-1.5 rounded-lg border border-border hover:bg-secondary transition-colors"
            >
              {truncateAddress(address!)} · Disconnect
            </button>
          ) : (
            <button
              onClick={() => connect({ connector: connectors[0] })}
              className="text-sm px-4 py-2 rounded-lg bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              Connect Wallet
            </button>
          )}
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 py-10 space-y-6">
        {/* Title */}
        <div className="text-center space-y-1">
          <h2 className="text-2xl font-bold">Cross-Chain Bridge</h2>
          <p className="text-muted-foreground text-sm">
            Bridge $ZF tokens between Ethereum Sepolia and Arbitrum Sepolia
          </p>
        </div>

        {/* Contract Config */}
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Contract Addresses</span>
          </div>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ background: CHAIN_COLORS[sepolia.id] }} />
                Ethereum Sepolia (ZFToken)
              </label>
              <input
                value={sepoliaAddr}
                onChange={e => setSepoliaAddr(e.target.value)}
                placeholder="0x..."
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm font-mono focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ background: CHAIN_COLORS[arbitrumSepolia.id] }} />
                Arbitrum Sepolia (ZFTokenPeer)
              </label>
              <input
                value={arbAddr}
                onChange={e => setArbAddr(e.target.value)}
                placeholder="0x..."
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm font-mono focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
          </div>
        </div>

        {/* Balances */}
        {isConnected && (
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-card p-4 space-y-2">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ background: CHAIN_COLORS[sepolia.id] }} />
                <span className="text-xs text-muted-foreground font-medium">Sepolia</span>
              </div>
              <div className="text-2xl font-bold text-foreground">
                {formatBalance(srcBalance as bigint | undefined)}
              </div>
              <div className="text-xs text-muted-foreground">ZF</div>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-2">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ background: CHAIN_COLORS[arbitrumSepolia.id] }} />
                <span className="text-xs text-muted-foreground font-medium">Arb Sepolia</span>
              </div>
              <div className="text-2xl font-bold text-foreground">
                {formatBalance(dstBalance as bigint | undefined)}
              </div>
              <div className="text-xs text-muted-foreground">ZF</div>
            </div>
          </div>
        )}

        {/* Bridge Form */}
        {!isConnected ? (
          <div className="rounded-xl border border-border bg-card p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
              <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <div>
              <p className="font-semibold">Connect your wallet</p>
              <p className="text-sm text-muted-foreground mt-1">Connect MetaMask to start bridging</p>
            </div>
            <button
              onClick={() => connect({ connector: connectors[0] })}
              className="px-6 py-2.5 rounded-lg bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors"
            >
              Connect Wallet
            </button>
          </div>
        ) : !isOnSupportedChain ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-6 text-center space-y-3">
            <p className="font-semibold text-destructive">Unsupported Network</p>
            <p className="text-sm text-muted-foreground">Switch to Sepolia or Arbitrum Sepolia</p>
            <div className="flex gap-2 justify-center">
              <button
                onClick={() => switchChain({ chainId: sepolia.id })}
                className="px-4 py-2 rounded-lg bg-card border border-border text-sm font-medium hover:bg-secondary transition-colors"
              >
                Switch to Sepolia
              </button>
              <button
                onClick={() => switchChain({ chainId: arbitrumSepolia.id })}
                className="px-4 py-2 rounded-lg bg-card border border-border text-sm font-medium hover:bg-secondary transition-colors"
              >
                Switch to Arb Sepolia
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-card p-5 space-y-5">
            {/* Route indicator */}
            <div className="flex items-center justify-between text-sm">
              <ChainBadge chainId={srcChainId} />
              <div className="flex items-center gap-2 text-muted-foreground">
                <div className="h-px w-10 bg-border" />
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
                <div className="h-px w-10 bg-border" />
              </div>
              <ChainBadge chainId={dstChainId} />
            </div>

            {/* Amount input */}
            <div className="space-y-2">
              <label className="text-sm text-muted-foreground">Amount to bridge</label>
              <div className="relative">
                <input
                  type="number"
                  value={amount}
                  onChange={e => { setAmount(e.target.value); setSendError(null); }}
                  placeholder="0.00"
                  min="0"
                  className="w-full px-4 py-3 pr-16 rounded-lg border border-border bg-background text-lg font-semibold focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">ZF</span>
              </div>
              {srcBalance !== undefined && (
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Balance: {formatBalance(srcBalance as bigint)} ZF</span>
                  <button
                    onClick={() => setAmount(formatUnits(srcBalance as bigint, 18))}
                    className="text-primary hover:underline font-medium"
                  >
                    Max
                  </button>
                </div>
              )}
            </div>

            {/* Fee estimate */}
            {quotedFee !== null && amount && Number(amount) > 0 && (
              <div className="rounded-lg bg-muted/50 px-4 py-3 space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Bridge fee</span>
                  <span className="font-mono font-medium">{parseFloat(formatUnits(quotedFee, 18)).toFixed(6)} ETH</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">You receive (est.)</span>
                  <span className="font-mono font-medium">{parseFloat(amount) * 0.999} ZF</span>
                </div>
              </div>
            )}

            {/* Error */}
            {sendError && (
              <div className="rounded-lg bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive">
                {sendError}
              </div>
            )}

            {/* Bridge button */}
            <button
              onClick={handleBridge}
              disabled={!amount || Number(amount) <= 0 || isSending || isConfirming || !contractReady}
              className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-semibold text-base hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSending ? "Confirm in wallet..." : isConfirming ? "Confirming..." : "Bridge Tokens"}
            </button>

            {/* Switch direction */}
            <button
              onClick={() => switchChain({ chainId: dstChainId })}
              className="w-full py-2 rounded-lg border border-border text-sm text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              ↕ Switch direction (go to {CHAIN_NAMES[dstChainId]})
            </button>
          </div>
        )}

        {/* Transaction status */}
        {txHash && (
          <div className={`rounded-xl border p-5 space-y-3 ${isConfirmed ? "border-green-500/30 bg-green-500/10" : "border-border bg-card"}`}>
            <div className="flex items-center gap-3">
              {isConfirming ? (
                <div className="w-5 h-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              ) : isConfirmed ? (
                <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center">
                  <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              ) : null}
              <span className="font-semibold text-sm">
                {isConfirming ? "Waiting for confirmation..." : isConfirmed ? "Transaction confirmed!" : ""}
              </span>
            </div>
            {isConfirmed && (
              <p className="text-xs text-muted-foreground">
                Tokens are being bridged. They should arrive on {CHAIN_NAMES[dstChainId]} in ~1–2 minutes.
              </p>
            )}
            <div className="flex gap-2 flex-wrap">
              <a
                href={`https://sepolia.etherscan.io/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs px-3 py-1.5 rounded-lg border border-border hover:bg-secondary transition-colors"
              >
                View on Etherscan ↗
              </a>
              <a
                href={`${LZ_SCAN_URL}${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 transition-colors"
              >
                Track on LayerZero Scan ↗
              </a>
            </div>
          </div>
        )}

        {/* Chain Switch Helper */}
        {isConnected && isOnSupportedChain && (
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground mb-3 font-medium uppercase tracking-wider">Quick Switch</p>
            <div className="flex gap-2">
              {SUPPORTED_CHAINS.map(chain => (
                <button
                  key={chain.id}
                  onClick={() => switchChain({ chainId: chain.id })}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    chainId === chain.id
                      ? "bg-primary/10 border-primary/40 text-primary"
                      : "border-border hover:bg-secondary text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {CHAIN_NAMES[chain.id]}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Info footer */}
        <div className="text-center text-xs text-muted-foreground space-y-1">
          <p>$ZF · LayerZero OFT v2 · Testnet</p>
          <p>
            <a href="https://testnet.layerzeroscan.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              LayerZero Scan
            </a>
            {" · "}
            <a href="https://sepoliafaucet.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              Sepolia Faucet
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
