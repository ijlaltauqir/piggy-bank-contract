// A thief robs a bank that pays first and updates later. Run with: npm run attack
// Everything happens on a chain in memory, with contracts made for this demo.

import { network } from "hardhat";

const { ethers } = await network.create();
const [sara, omar, attacker] = await ethers.getSigners();

for (const name of ["UnsafeBank", "SafeBank"]) {
  const bank = await ethers.deployContract(name);
  for (const person of [sara, omar]) {
    await bank.connect(person).deposit({ value: ethers.parseEther("5") });
  }
  const thief = await ethers.deployContract("Thief", [bank], attacker);
  console.log(`${name}: Sara and Omar have 5 ETH each. The thief attacks with 1 ETH`);

  let result = "it worked";
  try {
    await thief.attack({ value: ethers.parseEther("1") });
  } catch (error) {
    const reason = bank.interface.parseError(error.data ?? "0x");
    if (reason === null) throw error;
    result = "REJECTED, everything is undone";
  }
  const left = ethers.formatEther(await ethers.provider.getBalance(bank));
  const loot = ethers.formatEther(await ethers.provider.getBalance(thief));
  console.log(`  ${result}: the bank has ${left} ETH, the thief has ${loot} ETH`);
}
