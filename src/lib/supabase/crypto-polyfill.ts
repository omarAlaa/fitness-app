import * as ExpoCrypto from "expo-crypto";
import { Platform } from "react-native";

type CryptoRandomArray = Int8Array | Int16Array | Int32Array | Uint8Array | Uint8ClampedArray | Uint16Array | Uint32Array;

type CryptoRuntime = {
  getRandomValues?: <T extends CryptoRandomArray>(array: T) => T;
  randomUUID?: () => string;
  subtle?: { digest?: SubtleCrypto["digest"] };
};

// Hermes provides secure random values but may not expose crypto.subtle.digest, which Supabase uses for PKCE S256.
async function digestSha256(algorithm: AlgorithmIdentifier, data: BufferSource): Promise<ArrayBuffer> {
  const name = typeof algorithm === "string" ? algorithm : algorithm.name;
  if (name.toUpperCase().replace(/-/g, "") !== "SHA256") {
    throw new Error("The Expo crypto bridge supports SHA-256 digests only.");
  }
  return ExpoCrypto.digest(ExpoCrypto.CryptoDigestAlgorithm.SHA256, data);
}

export function installSha256SubtlePolyfill(target: object): void {
  const current = target as CryptoRuntime;
  if (current.subtle?.digest) return;
  Object.defineProperty(target, "subtle", {
    configurable: true,
    value: { ...current.subtle, digest: digestSha256 },
  });
}

export function installSupabaseCryptoPolyfill(): void {
  if (Platform.OS === "web") return;
  const current = globalThis.crypto as CryptoRuntime | undefined;
  if (current?.subtle?.digest) return;
  if (current) {
    installSha256SubtlePolyfill(current);
    return;
  }

  const fallback: CryptoRuntime = {
    getRandomValues: <T extends CryptoRandomArray>(array: T) => ExpoCrypto.getRandomValues(array),
    randomUUID: () => ExpoCrypto.randomUUID(),
  };
  installSha256SubtlePolyfill(fallback);
  Object.defineProperty(globalThis, "crypto", { configurable: true, value: fallback });
}

installSupabaseCryptoPolyfill();