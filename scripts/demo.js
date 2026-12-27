// The life of one piggy bank, on a chain in memory. Run with: npm run demo

import { network } from "hardhat";

const { ethers } = await network.create();
const [ali, sara, omar] = await ethers.getSigners();

const piggyBank = await ethers.deployContract("PiggyBank", [ethers.parseEther("5")], ali);
const goal = ethers.formatEther(await piggyBank.goal());
console.log(`Ali makes a piggy bank with a goal of ${goal} ETH`);

/** Try something, and print what the contract says. */
async function attempt(text, action) {
  try {
    await action();
  } catch (error) {
    // The contract refuses with one of its own errors. Anything else is a real bug.
    const reason = piggyBank.interface.parseError(error.data ?? "0x");
    if (reason === null) throw error;
    console.log(`${text}: REJECTED, ${reason.name}`);
    return;
  }
  const saved = ethers.formatEther(await piggyBank.saved());
  console.log(`${text}: done, ${saved} of ${goal} ETH inside`);
}

const deposit = (person, amount) =>
  piggyBank.connect(person).deposit({ value: ethers.parseEther(amount) });

await attempt("Sara puts in 2 ETH", () => deposit(sara, "2"));
await attempt("Ali takes it out", () => piggyBank.withdraw());
await attempt("Omar puts in 3.5 ETH", () => deposit(omar, "3.5"));
await attempt("Sara takes it out", () => piggyBank.connect(sara).withdraw());
await attempt("Ali takes it out", () => piggyBank.withdraw());
await attempt("Ali takes it out again", () => piggyBank.withdraw());
await attempt("Omar puts in 1 ETH", () => deposit(omar, "1"));
