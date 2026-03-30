// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import { OFT } from "@layerzerolabs/oft-evm/contracts/OFT.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ZFToken
 * @notice ZF Token - OFT (Omnichain Fungible Token) powered by LayerZero v2
 *
 * This contract deploys on the SOURCE chain (e.g., Ethereum Sepolia).
 * The total supply of 100,000,000 ZF tokens is minted to the specified address on deployment.
 *
 * To deploy on DESTINATION chains (e.g., Arbitrum Sepolia), use ZFTokenAdapter or
 * deploy another ZFToken without initial mint and set up peers.
 *
 * Cross-chain flow:
 *   1. Deploy ZFToken on Sepolia (this contract, mints 100M tokens)
 *   2. Deploy ZFTokenPeer on Arbitrum Sepolia (no initial mint)
 *   3. Call setPeer() on both contracts to link them
 *   4. Users can then bridge tokens cross-chain using the send() function
 */
contract ZFToken is OFT {
    uint256 public constant INITIAL_SUPPLY = 100_000_000 * 10 ** 18; // 100 million tokens

    constructor(
        address _lzEndpoint,
        address _delegate,
        address _receiver
    ) OFT("ZF Token", "ZF", _lzEndpoint, _delegate) Ownable(_delegate) {
        // Mint 100 million ZF tokens to the specified receiver address
        _mint(_receiver, INITIAL_SUPPLY);
    }
}
