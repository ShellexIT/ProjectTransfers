import { hash, verify } from "@node-rs/argon2";
import { createHash } from "crypto";

export async function hashPassword(password: string): Promise<string> {
  return await hash(password, {
    memoryCost: 19456,
    timeCost: 2,
    outputLen: 32,
    parallelism: 1
  });
}

export async function verifyPassword(hashStr: string, password: string): Promise<boolean> {
  return await verify(hashStr, password);
}

export async function verifyPasswordNotPwned(password: string): Promise<boolean> {
  if (password.length < 8 || password.length > 255) {
    return false;
  }
  
  // Use Node.js built-in crypto instead of @oslojs/crypto
  const hashVal = createHash('sha1').update(password).digest('hex').toLowerCase();
  const hashPrefix = hashVal.slice(0, 5);
  
  const response = await fetch(`https://api.pwnedpasswords.com/range/${hashPrefix}`);
  const data = await response.text();
  const items = data.split("\n");
  
  for (const item of items) {
    const hashSuffix = item.slice(0, 35).toLowerCase();
    if (hashVal === hashPrefix + hashSuffix) {
      return false;
    }
  }
  
  return true;
}