
import { describe, expect, test } from 'vitest';
import { verifyEmailInput } from '../../utils/emailValidation.js'; 

describe('verifyEmailInput', () => {
  test('returns true for a valid email', () => {
    const email = 'test@example.com';
    expect(verifyEmailInput(email)).toBe(true);
  });

  test('returns false for an email missing "@"', () => {
    const email = 'testexample.com';
    expect(verifyEmailInput(email)).toBe(false);
  });

  test('returns false for an email missing the dot in the domain', () => {
    const email = 'test@examplecom';
    expect(verifyEmailInput(email)).toBe(false);
  });

  test('returns false for an email with length 256', () => {
   
    const localPart = 'a'.repeat(250);
    const email = `${localPart}@ex.co`;
    expect(email.length).toBe(256);
    expect(verifyEmailInput(email)).toBe(false); // should be false because local part is larger than 64 bytes
  });

  test('returns true for an email with length less than 254', () => {
    const domain = '@ex.co';
    const local = 'a'.repeat(64)
    const email = local + domain;
    expect(email.length).toBeLessThan(254);
    expect(verifyEmailInput(email)).toBe(true)
  });

  test('returns true for an email with length of 254 and local part less of length 64', () => {
    const local = 'a'.repeat(64);
    const domain = 'b'.repeat(63) +'.'+ 'c'.repeat(63) + '.'+ 'd'.repeat(58);
    const email = `${local}@${domain}.co`;
    expect(email.length).toBe(254);
    expect(verifyEmailInput(email)).toBe(true);
  });

  test('returns false for an email with length of 254 with local part over 64 characters', () => {
    const local = 'a'.repeat(66);
    const domain = 'b'.repeat(63) +'.'+ 'c'.repeat(63) + '.'+ 'd'.repeat(56);
    const email = `${local}@${domain}.co`;
    expect(email.length).toBe(254);
    expect(verifyEmailInput(email)).toBe(false);
  });

  test('returns false for an email with length of 254 with domain parts over 64 characters', () => {
    const local = 'a'.repeat(64);
    const domain = 'b'.repeat(186);
    const email = `${local}@${domain}.co`;
    expect(email.length).toBe(254);
    expect(verifyEmailInput(email)).toBe(false);
  });
});
