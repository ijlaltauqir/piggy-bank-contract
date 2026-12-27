// Tests for the demo that shows why checks-effects-interactions matters.

import { expect } from "chai";
import { network } from "hardhat";
import { describe, it } from "node:test";

const { ethers } = await network.create();
const eth = ethers.parseEther;
const [sara, omar, attacker] = await ethers.getSigners();

/** Make a bank where Sara and Omar have 5 ETH each, and a thief that aims at it. */
async function makeBankAndThief(name) {
  const bank = await ethers.deployContract(name);
  await bank.connect(sara).deposit({ value: eth("5") });
  await bank.connect(omar).deposit({ value: eth("5") });
  const thief = await ethers.deployContract("Thief", [bank], attacker);
  return { bank, thief };
}

describe("Reentrancy demo", () => {
  for (const name of ["UnsafeBank", "SafeBank"]) {
    it(`${name} works for honest people`, async () => {
      const { bank } = await makeBankAndThief(name);
      await expect(bank.connect(sara).withdraw()).to.changeEtherBalance(ethers, sara, eth("5"));
      expect(await bank.balanceOf(sara)).to.equal(0n);
      expect(await bank.balanceOf(omar)).to.equal(eth("5"));
      await expect(bank.connect(sara).withdraw()).to.be.revertedWithCustomError(
        bank,
        "NothingToWithdraw",
      );
    });
  }

  it("UnsafeBank loses everyone's ETH to a thief who puts in 1", async () => {
    const { bank, thief } = await makeBankAndThief("UnsafeBank");
    await thief.attack({ value: eth("1") });
    expect(await ethers.provider.getBalance(bank)).to.equal(0n);
    expect(await ethers.provider.getBalance(thief)).to.equal(eth("11"));
    // The bank still says that Sara has 5 ETH, but it cannot pay her any more.
    expect(await bank.balanceOf(sara)).to.equal(eth("5"));
    await expect(bank.connect(sara).withdraw()).to.be.revertedWithCustomError(
      bank,
      "TransferFailed",
    );
  });

  it("SafeBank undoes the whole attack", async () => {
    const { bank, thief } = await makeBankAndThief("SafeBank");
    await expect(thief.attack({ value: eth("1") })).to.be.revertedWithCustomError(
      bank,
      "TransferFailed",
    );
    expect(await ethers.provider.getBalance(bank)).to.equal(eth("10"));
    expect(await ethers.provider.getBalance(thief)).to.equal(0n);
  });
});
