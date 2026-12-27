# piggy-bank-contract

A piggy bank as a Solidity smart contract. Anyone can put ETH in. Only the owner can take
it out, and only once a savings goal is reached. A small demo shows why the order of the
steps in a contract matters, by robbing a bank that gets it wrong.

**For learning, not real funds.** Everything runs on Hardhat's private chain in memory.
There is no testnet, no wallet and no real ETH in this project.

Project 8 of 10 in my beginner blockchain series.
Previous project: [p2p-chain-simulator](https://github.com/ijlaltauqir/p2p-chain-simulator).

## Try it

You need [Node.js](https://nodejs.org) 22.13 or newer.

```
git clone https://github.com/ijlaltauqir/piggy-bank-contract
cd piggy-bank-contract
npm ci
npm test
npm run -s demo
npm run -s attack
```

`npm ci` installs exactly the versions in `package-lock.json`, including the Solidity
compiler.

| File | What it is |
|---|---|
| `contracts/PiggyBank.sol` | the piggy bank |
| `contracts/demo/Reentrancy.sol` | a bank with a mistake, the same bank without it, and a thief |
| `contracts/testing/Owners.sol` | owners that are contracts, only for the tests |
| `scripts/demo.js` | the life of one piggy bank |
| `scripts/attack.js` | the thief attacks both banks |

The contract has these functions:

| Function | Who can call it | What it does |
|---|---|---|
| `deposit()` | anyone | puts ETH in. Just sending ETH to the address works too |
| `withdraw()` | the owner, once, after the goal | takes everything out |
| `saved()` | anyone | tells how much is inside |
| `owner()`, `goal()`, `opened()` | anyone | tell the rules and if it was opened |

## Real output

The piggy bank:

```
$ npm run -s demo
Ali makes a piggy bank with a goal of 5.0 ETH
Sara puts in 2 ETH: done, 2.0 of 5.0 ETH inside
Ali takes it out: REJECTED, GoalNotReached
Omar puts in 3.5 ETH: done, 5.5 of 5.0 ETH inside
Sara takes it out: REJECTED, NotOwner
Ali takes it out: done, 0.0 of 5.0 ETH inside
Ali takes it out again: REJECTED, AlreadyOpened
Omar puts in 1 ETH: REJECTED, AlreadyOpened
```

The thief:

```
$ npm run -s attack
UnsafeBank: Sara and Omar have 5 ETH each. The thief attacks with 1 ETH
  it worked: the bank has 0.0 ETH, the thief has 11.0 ETH
SafeBank: Sara and Omar have 5 ETH each. The thief attacks with 1 ETH
  REJECTED, everything is undone: the bank has 10.0 ETH, the thief has 0.0 ETH
```

## How it works

1. **Rules that cannot change.** `owner` and `goal` are `immutable`. They are set once, when
   the contract is made. The owner cannot lower the goal later.
2. **Deposits.** Sending ETH to a contract runs its code. The contract checks the deposit
   and writes a `Deposited` event, so anyone can see who paid in.
3. **Withdrawals.** `withdraw` checks the caller and the goal, and then sends everything to
   the owner. If something is wrong, it reverts: the whole transaction is undone, as if it
   had never happened.
4. **Opened once.** Like a real piggy bank, it is broken after that. New deposits are
   refused, because nobody could ever take them out.

### Checks, effects, interactions

When a contract sends ETH to another contract, the code of that contract runs. It can do
anything, including calling the first contract again before the first call has finished.
This is called reentrancy. In 2016 it was used to take about 3.6 million ETH from a contract
known as The DAO.

The protection is to do things in this order:

1. **Checks:** may this happen at all? Is this the owner, is the goal reached?
2. **Effects:** write down that it happened. Here that is `opened = true`.
3. **Interactions:** only now send ETH or call another contract.

The two banks in the demo are the same except for the order of two lines. The unsafe one
pays first:

```solidity
_pay(msg.sender, amount);   // the thief's code runs here and asks again
balanceOf[msg.sender] = 0;  // too late
```

Each time the thief is paid, it asks again. Its balance is still written down as 1 ETH, so
it is paid again, until the bank is empty. The safe one swaps these two lines. Now the
second request finds a balance of 0 and fails, and that undoes the whole attack.

**Does it matter in the piggy bank?** Less than in the bank, because only the owner can
withdraw, and there is nobody else to steal from. But the order still counts. If the
contract paid first, an owner contract could put ETH back in while it is being paid. After
that the piggy bank would be marked as opened, and that ETH would be locked in forever. One
of the tests checks exactly this. It is easier to always use the right order than to prove
each time that the wrong one does no harm.

## Run the tests

```
npm test
```

17 tests. They cover both ways to deposit, a goal that is missed by 1 wei, strangers, a
second withdrawal, owners that call back in, owners that cannot be paid, and the attack on
both banks.

## Can you explain it?

1. Why does `withdraw` set `opened = true` before it sends the ETH, and not after?
2. The transfer can fail. What would happen to the ETH without the last line of `withdraw`?
3. Why is it good for the people who deposit that `goal` is `immutable`?

## Limits

- If the goal is never reached, nobody can get anything back, not even the people who paid
  in. A better version would have a deadline and refunds.
- If the owner loses their key, or is a contract that cannot receive ETH, everything stays
  locked in.
- People who deposit must trust the owner. The contract only decides when the owner can take
  the ETH, not what happens with it.
- ETH can be pushed into any contract without running its code, for example when another
  contract destroys itself. Before the withdrawal it simply counts towards the goal.
  After it, that ETH is stuck.
- `npm audit` lists a problem in `zod`, a package that Hardhat uses to read its settings.
  There was no fixed version for Hardhat when I made this. It is only a tool on your own
  computer and not part of the contract.
- Nobody has audited this contract. Do not put real ETH in it.

Written with Claude as a coding partner.
