// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

/// @title A piggy bank with a savings goal
/// @notice Anyone can put ETH in. Only the owner can take it out, and only when the goal
/// is reached. Like a real piggy bank, it is opened once and then it is broken.
/// @dev For learning. Nobody has audited this contract.
contract PiggyBank {
    // Immutable: set once when the contract is made. Nobody can change the rules later,
    // not even the owner.
    address public immutable owner;
    uint256 public immutable goal;

    bool public opened;

    event Deposited(address indexed from, uint256 amount, uint256 saved);
    event Withdrawn(address indexed owner, uint256 amount);

    error ZeroGoal();
    error ZeroDeposit();
    error NotOwner(address caller);
    error GoalNotReached(uint256 saved, uint256 goal);
    error AlreadyOpened();
    error TransferFailed();

    /// @param goalInWei How much must be saved first. 1 ETH is 10**18 wei.
    constructor(uint256 goalInWei) {
        // With a goal of 0 there would be nothing to wait for.
        if (goalInWei == 0) revert ZeroGoal();
        owner = msg.sender;
        goal = goalInWei;
    }

    /// @notice Put ETH in by calling this function.
    function deposit() external payable {
        _deposit();
    }

    /// @notice Put ETH in by sending it to the address, without calling a function.
    receive() external payable {
        _deposit();
    }

    /// @notice Take everything out. Only for the owner, only once, only after the goal.
    function withdraw() external {
        // 1. Checks: may this happen at all?
        if (msg.sender != owner) revert NotOwner(msg.sender);
        if (opened) revert AlreadyOpened();
        uint256 amount = address(this).balance;
        if (amount < goal) revert GoalNotReached(amount, goal);

        // 2. Effects: write down that it happened, before any money moves.
        opened = true;
        emit Withdrawn(owner, amount);

        // 3. Interactions: only now talk to another address. If the owner is a contract,
        // its code runs here and can call this contract again. It finds a piggy bank that
        // is already opened.
        (bool sent, ) = owner.call{value: amount}("");
        // A failed call does not stop by itself. This undoes everything, also step 2.
        if (!sent) revert TransferFailed();
    }

    /// @notice How much is in the piggy bank right now, in wei.
    function saved() external view returns (uint256) {
        return address(this).balance;
    }

    function _deposit() private {
        // Nobody could ever take this money out again, so do not accept it.
        if (opened) revert AlreadyOpened();
        if (msg.value == 0) revert ZeroDeposit();
        emit Deposited(msg.sender, msg.value, address(this).balance);
    }
}
