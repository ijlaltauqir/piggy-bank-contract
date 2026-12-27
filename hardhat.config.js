import hardhatEthers from "@nomicfoundation/hardhat-ethers";
import hardhatEthersChaiMatchers from "@nomicfoundation/hardhat-ethers-chai-matchers";
import hardhatNodeTestRunner from "@nomicfoundation/hardhat-node-test-runner";
import { defineConfig } from "hardhat/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [hardhatEthers, hardhatEthersChaiMatchers, hardhatNodeTestRunner],
  solidity: {
    version: "0.8.39",
    // Use the compiler that npm installed. Its exact version and checksum are in
    // package-lock.json, so everyone compiles with the same one.
    path: fileURLToPath(import.meta.resolve("solc/soljson.js")),
  },
  // There is no "networks" section on purpose. Without one, Hardhat uses a private chain
  // in memory that starts empty and is gone afterwards: no testnet, no keys, no real ETH.
});
