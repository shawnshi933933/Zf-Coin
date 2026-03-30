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
} from "wagmi";
import { sepolia, arbitrumSepolia } from "wagmi/chains";
import { formatUnits, parseUnits, maxUint256 } from "viem";
import {
  ERC20_ABI,
  OFT_ADAPTER_ABI,
  OFT_ABI,
  ZF_TOKEN_ADDRESS,
  LZ_ENDPOINT_IDS,
  CHAIN_NAMES,
  CHAIN_COLORS,
  LZ_SCAN_URL,
  buildLZOptions,
  addressToBytes32,
  isValidAddress,
} from "@/lib/contracts";

const GAS_LIMIT = 200_000n;

function truncate(addr: string) {
  return addr.slice(0, 6) + "..." + addr.slice(-4);
}

function fmt(val: bigint | undefined, decimals = 18) {
  if (val === undefined) return "—";
  const n = parseFloat(formatUnits(val, decimals));
  return n.toLocaleString("en-US", { maximumFractionDigits: 4 });
}

function ChainBadge({ chainId }: { chainId: number }) {
  const color = CHAIN_COLORS[chainId] || "#888";
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold"
      style={{ background: color + "22", border: `1px solid ${color}44`, color }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
      {CHAIN_NAMES[chainId] || "Unknown"}
    </span>
  );
}

function StepBadge({ step, current }: { step: number; current: number }) {
  const done = current > step;
  const active = current === step;
  return (
    <div
      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all ${
        done
          ? "bg-green-500 border-green-500 text-white"
          : active
          ? "bg-primary border-primary text-primary-foreground"
          : "bg-transparent border-border text-muted-foreground"
      }`}
    >
      {done ? "✓" : step}
    </div>
  );
}

export default function Bridge() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { connect, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();

  // Contract addresses — pre-filled with deployed addresses
  const [adapterAddr, setAdapterAddr] = useState("0xc346eBc398a0455CB8731120C7c0D29fD7b6C6C7");
  const [arbOftAddr, setArbOftAddr] = useState("0xc346eBc398a0455CB8731120C7c0D29fD7b6C6C7");

  const [amount, setAmount] = useState("");
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const [approveTxHash, setApproveTxHash] = useState<`0x${string}` | undefined>();
  const [sendError, setSendError] = useState<string | null>(null);

  const isOnSepolia = chainId === sepolia.id;
  const isOnArbSepolia = chainId === arbitrumSepolia.id;
  const isOnSupportedChain = isOnSepolia || isOnArbSepolia;

  const adapterValid = isValidAddress(adapterAddr);
  const arbOftValid = isValidAddress(arbOftAddr);

  // ── ZF Token balance on Sepolia (ERC20) ──────────────────────
  const { data: sepoliaBalance, refetch: refetchSepolia } = useReadContract({
    address: ZF_TOKEN_ADDRESS,
    abi: ERC20_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: sepolia.id,
    query: { enabled: !!address },
  });

  // ── ZFTokenOFT balance on Arb Sepolia ─────────────────────────
  const { data: arbBalance, refetch: refetchArb } = useReadContract({
    address: arbOftValid ? (arbOftAddr as `0x${string}`) : undefined,
    abi: OFT_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: arbitrumSepolia.id,
    query: { enabled: !!address && arbOftValid },
  });

  // ── Allowance (Sepolia only) ───────────────────────────────────
  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: ZF_TOKEN_ADDRESS,
    abi: ERC20_ABI,
    functionName: "allowance",
    args: address && adapterValid ? [address, adapterAddr as `0x${string}`] : undefined,
    chainId: sepolia.id,
    query: { enabled: !!address && adapterValid && isOnSepolia },
  });

  const amountLD = amount && Number(amount) > 0 ? parseUnits(amount, 18) : 0n;
  const needsApprove = isOnSepolia && adapterValid && (allowance ?? 0n) < amountLD && amountLD > 0n;

  // ── Fee quote (Sepolia → Arb) ──────────────────────────────────
  const sendParam = address && adapterValid && amountLD > 0n
    ? {
        dstEid: LZ_ENDPOINT_IDS[arbitrumSepolia.id],
        to: addressToBytes32(address),
        amountLD,
        minAmountLD: amountLD * 99n / 100n,
        extraOptions: buildLZOptions(GAS_LIMIT),
        composeMsg: "0x" as `0x${string}`,
        oftCmd: "0x" as `0x${string}`,
      }
    : undefined;

  const { data: feeQuote } = useReadContract({
    address: adapterValid ? (adapterAddr as `0x${string}`) : undefined,
    abi: OFT_ADAPTER_ABI,
    functionName: "quoteSend",
    args: sendParam ? [sendParam, false] : undefined,
    chainId: sepolia.id,
    query: { enabled: !!sendParam && isOnSepolia },
  });

  // ── Arb Sepolia → Sepolia fee quote ──────────────────────────
  const arbSendParam = address && arbOftValid && amountLD > 0n
    ? {
        dstEid: LZ_ENDPOINT_IDS[sepolia.id],
        to: addressToBytes32(address),
        amountLD,
        minAmountLD: amountLD * 99n / 100n,
        extraOptions: buildLZOptions(GAS_LIMIT),
        composeMsg: "0x" as `0x${string}`,
        oftCmd: "0x" as `0x${string}`,
      }
    : undefined;

  const { data: arbFeeQuote, isLoading: isArbFeeLoading, error: arbFeeError } = useReadContract({
    address: arbOftValid ? (arbOftAddr as `0x${string}`) : undefined,
    abi: OFT_ABI,
    functionName: "quoteSend",
    args: arbSendParam ? [arbSendParam, false] : undefined,
    chainId: arbitrumSepolia.id,
    query: { enabled: !!arbSendParam && arbOftValid },
  });

  const quotedFee = isOnSepolia ? feeQuote?.nativeFee : arbFeeQuote?.nativeFee;
  const isFeeLoading = isOnArbSepolia && isArbFeeLoading;
  const feeQueryError = isOnArbSepolia && arbFeeError ? (arbFeeError as any)?.shortMessage || "Fee quote failed — check your RPC or try again" : null;
  const srcBalance = isOnSepolia ? (sepoliaBalance as bigint | undefined) : (arbBalance as bigint | undefined);

  // ── Write contract ────────────────────────────────────────────
  const { writeContractAsync, isPending: isSending } = useWriteContract();

  // ── Approve tx ────────────────────────────────────────────────
  const { isLoading: isApproving, isSuccess: isApproved } = useWaitForTransactionReceipt({
    hash: approveTxHash,
  });
  useEffect(() => {
    if (isApproved) refetchAllowance();
  }, [isApproved]);

  // ── Send tx ───────────────────────────────────────────────────
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash: txHash,
  });
  useEffect(() => {
    if (isConfirmed) {
      refetchSepolia();
      refetchArb();
    }
  }, [isConfirmed]);

  // Determine current step (Sepolia side needs approve first)
  // Step 1 = approve, Step 2 = bridge, Step 3 = done
  const currentStep = isOnArbSepolia
    ? 2 // no approve needed on Arb side
    : !needsApprove
    ? 2
    : 1;

  async function handleApprove() {
    if (!address || !adapterValid) return;
    setSendError(null);
    try {
      const hash = await writeContractAsync({
        address: ZF_TOKEN_ADDRESS,
        abi: ERC20_ABI,
        functionName: "approve",
        args: [adapterAddr as `0x${string}`, maxUint256],
        chainId: sepolia.id,
      });
      setApproveTxHash(hash);
    } catch (e: any) {
      setSendError(e?.shortMessage || e?.message || "Approval failed");
    }
  }

  async function handleBridge() {
    if (!address || !amountLD || !quotedFee) return;
    setSendError(null);
    try {
      let hash: `0x${string}`;

      if (isOnSepolia) {
        // Use OFTAdapter
        if (!adapterValid || !sendParam) throw new Error("Adapter address not set");
        hash = await writeContractAsync({
          address: adapterAddr as `0x${string}`,
          abi: OFT_ADAPTER_ABI,
          functionName: "send",
          args: [
            sendParam,
            { nativeFee: quotedFee, lzTokenFee: 0n },
            address,
          ],
          value: quotedFee,
          chainId: sepolia.id,
        });
      } else {
        // Use OFT on Arb Sepolia
        if (!arbOftValid || !arbSendParam) throw new Error("OFT address not set");
        hash = await writeContractAsync({
          address: arbOftAddr as `0x${string}`,
          abi: OFT_ABI,
          functionName: "send",
          args: [
            arbSendParam,
            { nativeFee: quotedFee, lzTokenFee: 0n },
            address,
          ],
          value: quotedFee,
          chainId: arbitrumSepolia.id,
        });
      }

      setTxHash(hash);
      setAmount("");
    } catch (e: any) {
      setSendError(e?.shortMessage || e?.message || "Transaction failed");
    }
  }

  const dstChainId = isOnSepolia ? arbitrumSepolia.id : sepolia.id;
  const canBridge = !!amountLD && amountLD > 0n && quotedFee !== undefined && !isSending && !isConfirming && !isApproving && !isFeeLoading;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center font-bold text-primary text-sm">ZF</div>
          <div>
            <h1 className="font-bold text-base leading-none">$ZF Token Bridge</h1>
            <p className="text-xs text-muted-foreground mt-0.5">OFTAdapter · LayerZero v2</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isConnected && isOnSupportedChain && <ChainBadge chainId={chainId} />}
          {isConnected ? (
            <button
              onClick={() => disconnect()}
              className="text-sm px-3 py-1.5 rounded-lg border border-border hover:bg-secondary transition-colors"
            >
              {truncate(address!)} · Disconnect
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

      <main className="max-w-lg mx-auto px-4 py-8 space-y-5">
        <div className="text-center space-y-1">
          <h2 className="text-2xl font-bold">Cross-Chain Bridge</h2>
          <p className="text-sm text-muted-foreground">Sepolia ↔ Arbitrum Sepolia via LayerZero OFTAdapter</p>
        </div>

        {/* Architecture info */}
        <div className="rounded-xl border border-border bg-card/50 px-5 py-4 text-xs text-muted-foreground space-y-2">
          <p className="font-semibold text-foreground text-sm">Architecture (OFTAdapter)</p>
          <div className="space-y-1">
            <div className="flex items-start gap-2">
              <span className="w-2 h-2 rounded-full mt-0.5 flex-shrink-0" style={{ background: CHAIN_COLORS[sepolia.id] }} />
              <span><strong className="text-foreground">Sepolia:</strong> ZF Token ERC20 ({ZF_TOKEN_ADDRESS.slice(0,10)}…) wrapped by OFTAdapter — locks tokens on bridge-out</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="w-2 h-2 rounded-full mt-0.5 flex-shrink-0" style={{ background: CHAIN_COLORS[arbitrumSepolia.id] }} />
              <span><strong className="text-foreground">Arb Sepolia:</strong> ZFTokenOFT — mints on arrival, burns on bridge-back</span>
            </div>
          </div>
        </div>

        {/* Contract config */}
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Contract Addresses</p>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: CHAIN_COLORS[sepolia.id] }} />
                Sepolia — ZFTokenAdapter address
              </label>
              <input
                value={adapterAddr}
                onChange={e => setAdapterAddr(e.target.value.trim())}
                placeholder="0xc346eBc398a0455CB8731120C7c0D29fD7b6C6C7"
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm font-mono focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: CHAIN_COLORS[arbitrumSepolia.id] }} />
                Arb Sepolia — ZFTokenOFT address
              </label>
              <input
                value={arbOftAddr}
                onChange={e => setArbOftAddr(e.target.value.trim())}
                placeholder="0xc346eBc398a0455CB8731120C7c0D29fD7b6C6C7"
                className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm font-mono focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>
          </div>
        </div>

        {/* Balances */}
        {isConnected && (
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-card p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: CHAIN_COLORS[sepolia.id] }} />
                Sepolia (ERC20)
              </div>
              <div className="text-xl font-bold">{fmt(sepoliaBalance as bigint | undefined)}</div>
              <div className="text-xs text-muted-foreground">ZF</div>
            </div>
            <div className="rounded-xl border border-border bg-card p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: CHAIN_COLORS[arbitrumSepolia.id] }} />
                Arb Sepolia (OFT)
              </div>
              <div className="text-xl font-bold">{fmt(arbBalance as bigint | undefined)}</div>
              <div className="text-xs text-muted-foreground">ZF</div>
            </div>
          </div>
        )}

        {/* Main bridge card */}
        {!isConnected ? (
          <div className="rounded-xl border border-border bg-card p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
              <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <div>
              <p className="font-semibold">Connect your wallet to start</p>
              <p className="text-sm text-muted-foreground mt-1">Supports MetaMask and other injected wallets</p>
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
            <p className="font-semibold text-destructive">Wrong Network</p>
            <p className="text-sm text-muted-foreground">Please switch to Sepolia or Arbitrum Sepolia</p>
            <div className="flex gap-2 justify-center flex-wrap">
              <button onClick={() => switchChain({ chainId: sepolia.id })} className="px-4 py-2 rounded-lg bg-card border border-border text-sm font-medium hover:bg-secondary transition-colors">Ethereum Sepolia</button>
              <button onClick={() => switchChain({ chainId: arbitrumSepolia.id })} className="px-4 py-2 rounded-lg bg-card border border-border text-sm font-medium hover:bg-secondary transition-colors">Arbitrum Sepolia</button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-card p-5 space-y-5">
            {/* Route */}
            <div className="flex items-center justify-between">
              <ChainBadge chainId={chainId} />
              <div className="flex items-center gap-2 text-muted-foreground text-xs">
                <div className="h-px w-8 bg-border" />
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
                <div className="h-px w-8 bg-border" />
              </div>
              <ChainBadge chainId={dstChainId} />
            </div>

            {/* Steps indicator (only on Sepolia, where approve is needed) */}
            {isOnSepolia && amountLD > 0n && (
              <div className="flex items-center gap-3">
                <StepBadge step={1} current={currentStep} />
                <div className={`flex-1 h-px ${currentStep > 1 ? "bg-green-500" : "bg-border"}`} />
                <StepBadge step={2} current={currentStep} />
                <div className={`flex-1 h-px ${currentStep > 2 ? "bg-green-500" : "bg-border"}`} />
                <StepBadge step={3} current={isConfirmed ? 3 : currentStep} />
                <div className="text-xs text-muted-foreground ml-1">
                  {currentStep === 1 ? "Approve" : currentStep === 2 ? "Bridge" : "Done"}
                </div>
              </div>
            )}

            {/* Amount input */}
            <div className="space-y-2">
              <label className="text-sm text-muted-foreground">Amount</label>
              <div className="relative">
                <input
                  type="number"
                  value={amount}
                  onChange={e => { setAmount(e.target.value); setSendError(null); setTxHash(undefined); }}
                  placeholder="0.00"
                  min="0"
                  className="w-full px-4 py-3 pr-14 rounded-lg border border-border bg-background text-lg font-bold focus:outline-none focus:ring-1 focus:ring-ring"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">ZF</span>
              </div>
              {srcBalance !== undefined && (
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Balance: {fmt(srcBalance)} ZF</span>
                  <button
                    onClick={() => setAmount(formatUnits(srcBalance, 18))}
                    className="text-primary hover:underline font-medium"
                  >
                    Max
                  </button>
                </div>
              )}
            </div>

            {/* Fee info — loading */}
            {isFeeLoading && amountLD > 0n && (
              <div className="rounded-lg bg-muted/40 px-4 py-3 text-sm text-muted-foreground flex items-center gap-2">
                <div className="w-3.5 h-3.5 rounded-full border-2 border-muted-foreground border-t-transparent animate-spin flex-shrink-0" />
                Fetching LayerZero fee…
              </div>
            )}

            {/* Fee info — loaded */}
            {!isFeeLoading && quotedFee !== undefined && amountLD > 0n && (
              <div className="rounded-lg bg-muted/40 px-4 py-3 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">LayerZero fee</span>
                  <span className="font-mono">{parseFloat(formatUnits(quotedFee, 18)).toFixed(6)} ETH</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">You receive (est.)</span>
                  <span className="font-mono">{(parseFloat(amount) * 0.999).toFixed(4)} ZF</span>
                </div>
              </div>
            )}

            {/* Fee query error */}
            {!isFeeLoading && feeQueryError && amountLD > 0n && (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 px-4 py-3 text-sm text-amber-400">
                ⚠ {feeQueryError}
              </div>
            )}

            {/* Send error */}
            {sendError && (
              <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-4 py-3 text-sm text-destructive">
                {sendError}
              </div>
            )}

            {/* Action buttons */}
            <div className="space-y-2">
              {/* Step 1: Approve (only on Sepolia when needed) */}
              {isOnSepolia && needsApprove && (
                <button
                  onClick={handleApprove}
                  disabled={!adapterValid || isSending || isApproving}
                  className="w-full py-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-400 font-semibold text-sm hover:bg-amber-500/20 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isApproving ? (
                    <span className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
                      Approving…
                    </span>
                  ) : (
                    "Step 1 — Approve ZF Token Adapter"
                  )}
                </button>
              )}

              {/* Step 2: Bridge */}
              <button
                onClick={handleBridge}
                disabled={!canBridge || (isOnSepolia && needsApprove) || (isOnSepolia && !adapterValid) || (isOnArbSepolia && !arbOftValid)}
                className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-semibold text-base hover:bg-primary/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isSending ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    Confirm in wallet…
                  </span>
                ) : isConfirming ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    Confirming…
                  </span>
                ) : isFeeLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    Fetching fee…
                  </span>
                ) : isOnSepolia && needsApprove ? (
                  "Step 2 — Bridge (approve first)"
                ) : (
                  "Bridge Tokens →"
                )}
              </button>

              {/* Switch direction */}
              <button
                onClick={() => switchChain({ chainId: dstChainId })}
                className="w-full py-2 rounded-lg border border-border text-sm text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
              >
                ↕ Switch to {CHAIN_NAMES[dstChainId]}
              </button>
            </div>
          </div>
        )}

        {/* Transaction status */}
        {(approveTxHash || txHash) && (
          <div className={`rounded-xl border p-5 space-y-3 ${isConfirmed ? "border-green-500/30 bg-green-500/10" : "border-border bg-card"}`}>
            <div className="flex items-center gap-3">
              {(isApproving || isConfirming) ? (
                <div className="w-5 h-5 rounded-full border-2 border-primary border-t-transparent animate-spin flex-shrink-0" />
              ) : isApproved && !txHash ? (
                <div className="w-5 h-5 rounded-full bg-amber-500 flex items-center justify-center flex-shrink-0">
                  <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                </div>
              ) : isConfirmed ? (
                <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0">
                  <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                </div>
              ) : null}
              <div>
                <p className="font-semibold text-sm">
                  {isApproving ? "Approving…" : isApproved && !txHash ? "Approved! Now bridge your tokens." : isConfirming ? "Bridge tx confirming…" : isConfirmed ? "Tokens bridged!" : ""}
                </p>
                {isConfirmed && <p className="text-xs text-muted-foreground mt-0.5">Tokens arriving on {CHAIN_NAMES[dstChainId]} in ~1–2 min</p>}
              </div>
            </div>
            <div className="flex gap-2 flex-wrap">
              {approveTxHash && (
                <a href={`https://sepolia.etherscan.io/tx/${approveTxHash}`} target="_blank" rel="noopener noreferrer"
                  className="text-xs px-3 py-1.5 rounded-lg border border-border hover:bg-secondary transition-colors">
                  Approve tx ↗
                </a>
              )}
              {txHash && (
                <>
                  <a href={isOnSepolia ? `https://sepolia.etherscan.io/tx/${txHash}` : `https://sepolia.arbiscan.io/tx/${txHash}`}
                    target="_blank" rel="noopener noreferrer"
                    className="text-xs px-3 py-1.5 rounded-lg border border-border hover:bg-secondary transition-colors">
                    Etherscan ↗
                  </a>
                  <a href={`${LZ_SCAN_URL}${txHash}`} target="_blank" rel="noopener noreferrer"
                    className="text-xs px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 transition-colors">
                    LayerZero Scan ↗
                  </a>
                </>
              )}
            </div>
          </div>
        )}

        {/* Quick chain switch */}
        {isConnected && isOnSupportedChain && (
          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground mb-2 font-medium">Quick switch network</p>
            <div className="flex gap-2">
              {[sepolia, arbitrumSepolia].map(chain => (
                <button
                  key={chain.id}
                  onClick={() => switchChain({ chainId: chain.id })}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                    chainId === chain.id ? "bg-primary/10 border-primary/40 text-primary" : "border-border hover:bg-secondary text-muted-foreground"
                  }`}
                >
                  {CHAIN_NAMES[chain.id]}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="text-center text-xs text-muted-foreground space-y-1 pb-4">
          <p>$ZF Token · OFTAdapter · LayerZero v2 Testnet</p>
          <p>
            <a href="https://testnet.layerzeroscan.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">LayerZero Scan</a>
            {" · "}
            <a href="https://sepoliafaucet.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Sepolia ETH Faucet</a>
          </p>
        </div>
      </main>
    </div>
  );
}
