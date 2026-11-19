import * as ExpoCrypto from "expo-crypto";
import { installSha256SubtlePolyfill } from "@/lib/supabase/crypto-polyfill";

jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  digest: jest.fn(),
}));

describe("Supabase crypto polyfill", () => {
  it("bridges SHA-256 digests to Expo Crypto", async () => {
    const target: { subtle?: { digest?: SubtleCrypto["digest"] } } = {};
    const input = new Uint8Array([1, 2, 3]);
    const expected = new Uint8Array([9, 8, 7]).buffer;
    jest.mocked(ExpoCrypto.digest).mockResolvedValue(expected);

    installSha256SubtlePolyfill(target);
    const digest = target.subtle?.digest;
    if (!digest) throw new Error("The SHA-256 digest polyfill was not installed.");

    await expect(digest("SHA-256", input)).resolves.toBe(expected);
    expect(ExpoCrypto.digest).toHaveBeenCalledWith(ExpoCrypto.CryptoDigestAlgorithm.SHA256, input);
  });

  it("rejects unsupported digest algorithms", async () => {
    const target: { subtle?: { digest?: SubtleCrypto["digest"] } } = {};
    installSha256SubtlePolyfill(target);
    const digest = target.subtle?.digest;
    if (!digest) throw new Error("The SHA-256 digest polyfill was not installed.");

    await expect(digest("SHA-512", new Uint8Array([1]))).rejects.toThrow("supports SHA-256 digests only");
  });
});