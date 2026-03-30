// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import { OFT } from "@layerzerolabs/oft-evm/contracts/OFT.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ZFTokenPeer
 * @notice ZF Token - Peer OFT deployed on destination chains (e.g., Arbitrum Sepolia)
 *
 * This contract is deployed on DESTINATION chains.
 * No initial mint — tokens are minted/burned by the LayerZero OFT bridge mechanism
 * when tokens are bridged from the source chain.
 *
 * Cross-chain flow:
 *   Source chain (Sepolia): ZFToken — holds the initial 100M supply
 *   Destination chain (Arbitrum Sepolia): ZFTokenPeer — mints/burns on bridge
 *
 * After deployment, call setPeer() to link this contract with the source chain contract.
 */
contract ZFTokenPeer is OFT {
    constructor(
        address _lzEndpoint,
        address _delegate
    ) OFT("ZF Token", "ZF", _lzEndpoint, _delegate) Ownable(_delegate) {
        // No initial mint — tokens arrive via LayerZero bridge
    }
}
