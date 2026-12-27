// Tests for the piggy bank. Run with: npm test

import { expect } from "chai";
import { network } from "hardhat";
import { describe, it } from "node:test";

// Each test file gets its own chain in memory, with accounts that hold play ETH.
const { ethers } = await network.create();
const eth = ethers.parseEther;
const [ali, sara, omar] = await ethers.getSigners();

const GOAL = eth("5");

/** Make a piggy bank that belongs to Ali. */
async function makePiggyBank(goal = GOAL) {
  return await ethers.deployContract("PiggyBank", [goal], ali);
}

/** Make one that has reached its goal, with 2 ETH from Sara and 3 from Omar. */
async function makeFullPiggyBank() {
  const piggyBank = await makePiggyBank();
  await piggyBank.connect(sara).deposit({ value: eth("2") });
  await piggyBank.connect(omar).deposit({ value: eth("3") });
  return piggyBank;
}

describe("Making a piggy bank", () => {
  it("belongs to whoever makes it, and starts empty and closed", async () => {
    const piggyBank = await makePiggyBank();
    expect(await piggyBank.owner()).to.equal(ali.address);
    expect(await piggyBank.goal()).to.equal(GOAL);
    expect(await piggyBank.saved()).to.equal(0n);
    expect(await piggyBank.opened()).to.equal(false);
  });

  it("needs a goal", async () => {
    const factory = await ethers.getContractFactory("PiggyBank");
    await expect(makePiggyBank(0)).to.be.revertedWithCustomError(factory, "ZeroGoal");
  });
});

describe("Putting ETH in", () => {
  it("works for anyone, and adds up", async () => {
    const piggyBank = await makePiggyBank();
    await expect(piggyBank.connect(sara).deposit({ value: eth("2") }))
      .to.emit(piggyBank, "Deposited")
      .withArgs(sara.address, eth("2"), eth("2"));
    await expect(piggyBank.connect(omar).deposit({ value: 1 }))
      .to.emit(piggyBank, "Deposited")
      .withArgs(omar.address, 1, eth("2") + 1n);
    expect(await piggyBank.saved()).to.equal(eth("2") + 1n);
  });

  it("works by just sending ETH to the address", async () => {
    const piggyBank = await makePiggyBank();
    await expect(sara.sendTransaction({ to: piggyBank, value: eth("1") }))
      .to.emit(piggyBank, "Deposited")
      .withArgs(sara.address, eth("1"), eth("1"));
  });

  it("refuses an empty deposit", async () => {
    const piggyBank = await makePiggyBank();
    await expect(piggyBank.deposit()).to.be.revertedWithCustomError(piggyBank, "ZeroDeposit");
    await expect(sara.sendTransaction({ to: piggyBank })).to.be.revertedWithCustomError(
      piggyBank,
      "ZeroDeposit",
    );
  });

  it("refuses ETH that comes with a call to an unknown function", async () => {
    const piggyBank = await makePiggyBank();
    await expect(
      sara.sendTransaction({ to: piggyBank, value: 1, data: "0x12345678" }),
    ).to.be.revertedWithoutReason(ethers);
    expect(await piggyBank.saved()).to.equal(0n);
  });
});

describe("Taking ETH out", () => {
  it("gives the owner everything once the goal is reached", async () => {
    const piggyBank = await makeFullPiggyBank();
    const withdrawal = piggyBank.withdraw();
    await expect(withdrawal).to.changeEtherBalances(
      ethers,
      [piggyBank, ali, sara],
      [-eth("5"), eth("5"), 0],
    );
    await expect(withdrawal).to.emit(piggyBank, "Withdrawn").withArgs(ali.address, eth("5"));
    expect(await piggyBank.opened()).to.equal(true);
  });

  it("is refused while even 1 wei is missing", async () => {
    const piggyBank = await makePiggyBank();
    await piggyBank.connect(sara).deposit({ value: GOAL - 1n });
    await expect(piggyBank.withdraw())
      .to.be.revertedWithCustomError(piggyBank, "GoalNotReached")
      .withArgs(GOAL - 1n, GOAL);
    await piggyBank.connect(sara).deposit({ value: 1 });
    await piggyBank.withdraw();
    expect(await piggyBank.saved()).to.equal(0n);
  });

  it("also pays out what is above the goal", async () => {
    const piggyBank = await makeFullPiggyBank();
    await piggyBank.connect(sara).deposit({ value: eth("4") });
    await expect(piggyBank.withdraw()).to.changeEtherBalance(ethers, ali, eth("9"));
  });

  it("is refused for everyone else, also for people who paid in", async () => {
    const piggyBank = await makeFullPiggyBank();
    await expect(piggyBank.connect(sara).withdraw())
      .to.be.revertedWithCustomError(piggyBank, "NotOwner")
      .withArgs(sara.address);
    expect(await piggyBank.saved()).to.equal(eth("5"));
  });

  it("works only once, and later deposits are refused", async () => {
    const piggyBank = await makeFullPiggyBank();
    await piggyBank.withdraw();
    await expect(piggyBank.withdraw()).to.be.revertedWithCustomError(piggyBank, "AlreadyOpened");
    await expect(
      piggyBank.connect(sara).deposit({ value: eth("5") }),
    ).to.be.revertedWithCustomError(piggyBank, "AlreadyOpened");
    await expect(
      sara.sendTransaction({ to: piggyBank, value: eth("5") }),
    ).to.be.revertedWithCustomError(piggyBank, "AlreadyOpened");
  });
});

describe("Owners that are contracts", () => {
  /** Make an owner contract, and fill its piggy bank. */
  async function makeOwner(name) {
    const owner = await ethers.deployContract(name, [GOAL]);
    const piggyBank = await ethers.getContractAt("PiggyBank", await owner.piggyBank());
    await piggyBank.connect(sara).deposit({ value: GOAL });
    return { owner, piggyBank };
  }

  it("cannot call back in while they are being paid", async () => {
    const { owner, piggyBank } = await makeOwner("GreedyOwner");
    await expect(owner.withdraw()).to.changeEtherBalances(
      ethers,
      [piggyBank, owner],
      [-GOAL, GOAL],
    );
    // Both calls found a piggy bank that was already opened. With the wrong order, the
    // deposit would have been accepted, and nobody could ever have taken it out.
    const alreadyOpened = piggyBank.interface.getError("AlreadyOpened").selector;
    expect(await owner.withdrawError()).to.equal(alreadyOpened);
    expect(await owner.depositError()).to.equal(alreadyOpened);
    expect(await piggyBank.saved()).to.equal(0n);
  });

  it("get nothing if they cannot be paid, and the piggy bank stays closed", async () => {
    const { owner, piggyBank } = await makeOwner("OwnerThatCannotBePaid");
    await expect(owner.withdraw()).to.be.revertedWithCustomError(piggyBank, "TransferFailed");
    expect(await piggyBank.opened()).to.equal(false);
    expect(await piggyBank.saved()).to.equal(GOAL);
  });
});
