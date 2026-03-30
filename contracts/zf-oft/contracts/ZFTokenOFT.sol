// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import { OFT } from "@layerzerolabs/oft-evm/contracts/OFT.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ZFTokenOFT
 * @notice Standard OFT deployed on destination chains (e.g., Arbitrum Sepolia).
 *
 * No initial mint — tokens are minted when bridged FROM Sepolia (via ZFTokenAdapter),
 * and burned when bridged BACK to Sepolia.
 *
 * After deployment:
 *   1. Call setPeer() on this contract to link with ZFTokenAdapter on Sepolia
 *   2. Call setPeer() on ZFTokenAdapter on Sepolia to link back
 *   3. Users can now bridge ZF tokens bidirectionally
 */
contract ZFTokenOFT is OFT {
    constructor(
        address _lzEndpoint, // LayerZero endpoint on destination chain
        address _delegate    // Owner / admin
    ) OFT("ZF Token", "ZF", _lzEndpoint, _delegate) Ownable(_delegate) {
        // No initial mint — tokens arrive via the LayerZero bridge
    }
}
