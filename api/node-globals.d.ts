declare const process: {
  env: Record<string, string | undefined>;
};

declare const Buffer: {
  from(input: string, encoding: 'utf8' | 'base64url'): Uint8Array & {
    toString(encoding: 'utf8' | 'base64url' | 'hex'): string;
  };
};

declare module 'node:crypto' {
  export function createHmac(
    algorithm: string,
    key: string,
  ): {
    update(data: string): {
      digest(encoding: 'hex' | 'base64url'): string;
    };
  };

  export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean;

  export function randomBytes(size: number): Uint8Array & {
    toString(encoding: 'hex'): string;
  };

  export function randomUUID(): string;
}
