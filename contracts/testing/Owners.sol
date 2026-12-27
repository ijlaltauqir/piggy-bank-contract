// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {PiggyBank} from "../PiggyBank.sol";

// Owners that are contracts. Only the tests use them.

/// @notice While it is being paid, it tries to withdraw again and to put 1 wei back in.
contract GreedyOwner {
    PiggyBank public immutable piggyBank;
    bytes4 public withdrawError;
    bytes4 public depositError;

    constructor(uint256 goal) {
        piggyBank = new PiggyBank(goal);
    }

    function withdraw() external {
        piggyBank.withdraw();
    }

    receive() external payable {
        try piggyBank.withdraw() {} catch (bytes memory reason) {
            withdrawError = bytes4(reason);
        }
        try piggyBank.deposit{value: 1}() {} catch (bytes memory reason) {
            depositError = bytes4(reason);
        }
    }
}

/// @notice It has no receive function, so it cannot be paid.
contract OwnerThatCannotBePaid {
    PiggyBank public immutable piggyBank;

    constructor(uint256 goal) {
        piggyBank = new PiggyBank(goal);
    }

    function withdraw() external {
        piggyBank.withdraw();
    }
}
