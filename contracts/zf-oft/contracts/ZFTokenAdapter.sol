// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import { OFTAdapter } from "@layerzerolabs/oft-evm/contracts/OFTAdapter.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ZFTokenAdapter
 * @notice OFTAdapter for the already-deployed ZF Token on Ethereum Sepolia.
 *
 * The ZF Token ERC20 is already deployed at a fixed address.
 * This adapter wraps it to enable cross-chain bridging via LayerZero v2.
 *
 * Cross-chain flow (SOURCE → DESTINATION):
 *   User calls approve(adapter, amount) on ZFToken ERC20
 *   User calls adapter.send() — adapter locks tokens via transferFrom
 *   LayerZero delivers the message to destination chain
 *   ZFTokenOFT mints equivalent tokens on destination chain
 *
 * Cross-chain flow (DESTINATION → SOURCE):
 *   User calls ZFTokenOFT.send() — burns tokens on destination
 *   LayerZero delivers the message back to Sepolia
 *   Adapter unlocks (transfers) tokens back to recipient on Sepolia
 */
contract ZFTokenAdapter is OFTAdapter {
    constructor(
        address _token,       // Existing ZF Token ERC20 address
        address _lzEndpoint,  // LayerZero endpoint on Sepolia
        address _delegate     // Owner / admin
    ) OFTAdapter(_token, _lzEndpoint, _delegate) Ownable(_delegate) {}
}
