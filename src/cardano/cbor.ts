import { hex } from '@scure/base';

type Cbor = bigint | Uint8Array | string | boolean | null | Cbor[] | Map<Cbor, Cbor>;

const BREAK = Symbol('break');

/** Minimal CBOR reader: just what wallet balances and UTxOs use. Tags are skipped. */
export function decodeCbor(source: string): Cbor {
  const bytes = hex.decode(source.toLowerCase());
  let offset = 0;

  function take(length: number): Uint8Array {
    if (offset + length > bytes.length) throw new Error('Truncated CBOR');
    offset += length;
    return bytes.slice(offset - length, offset);
  }

  function item(): Cbor {
    const value = next();
    if (value === BREAK) throw new Error('Unexpected CBOR break');
    return value;
  }

  function next(): Cbor | typeof BREAK {
    const initial = take(1)[0]!;
    const major = initial >> 5;
    const info = initial & 0x1f;

    if (major === 7) {
      if (info === 20 || info === 21) return info === 21;
      if (info === 22 || info === 23) return null;
      if (info === 31) return BREAK;
      throw new Error('Unsupported CBOR value');
    }

    const indefinite = info === 31;
    let argument = BigInt(info);
    if (info >= 24 && !indefinite) {
      if (info > 27) throw new Error('Invalid CBOR');
      argument = take(2 ** (info - 24)).reduce((sum, byte) => (sum << 8n) | BigInt(byte), 0n);
    }
    const size = indefinite ? Infinity : Number(argument);

    function* items(count: number): Generator<Cbor> {
      for (let i = 0; i < count; i++) {
        const value = next();
        if (value === BREAK) {
          if (!indefinite) throw new Error('Unexpected CBOR break');
          return;
        }
        yield value;
      }
    }

    switch (major) {
      case 0:
        return argument;
      case 1:
        return -1n - argument;
      case 2: {
        if (!indefinite) return take(size);
        const chunks = [...items(size)] as Uint8Array[];
        return Uint8Array.from(chunks.flatMap((chunk) => [...chunk]));
      }
      case 3:
        return indefinite
          ? [...items(size)].join('')
          : new TextDecoder().decode(take(size));
      case 4:
        return [...items(size)];
      case 5: {
        const map = new Map<Cbor, Cbor>();
        for (const key of items(size)) map.set(key, item());
        return map;
      }
      default:
        return item(); // Tag: return the tagged value.
    }
  }

  return item();
}

export interface Utxo {
  txHash: string;
  index: number;
  lovelace: bigint;
  /** Number of different native assets held next to the ADA. */
  assetCount: number;
}

function decodeValue(value: Cbor | undefined): { lovelace: bigint; assetCount: number } {
  if (typeof value === 'bigint') return { lovelace: value, assetCount: 0 };
  if (Array.isArray(value) && typeof value[0] === 'bigint') {
    let assetCount = 0;
    if (value[1] instanceof Map) {
      for (const assets of value[1].values()) if (assets instanceof Map) assetCount += assets.size;
    }
    return { lovelace: value[0], assetCount };
  }
  throw new Error('Unexpected Cardano value');
}

/** Reads the lovelace amount out of a CIP-30 `getBalance` result. */
export function decodeLovelace(balanceCbor: string): bigint {
  return decodeValue(decodeCbor(balanceCbor)).lovelace;
}

/** Decodes one entry of a CIP-30 `getUtxos` result. */
export function decodeUtxo(utxoCbor: string): Utxo {
  const utxo = decodeCbor(utxoCbor);
  if (!Array.isArray(utxo) || !Array.isArray(utxo[0])) throw new Error('Unexpected UTxO');
  const [txHash, index] = utxo[0];
  if (!(txHash instanceof Uint8Array) || typeof index !== 'bigint') {
    throw new Error('Unexpected UTxO');
  }
  // Outputs are arrays before Babbage and maps after it.
  const output = utxo[1];
  const value = output instanceof Map ? output.get(1n) : Array.isArray(output) ? output[1] : undefined;
  return { txHash: hex.encode(txHash), index: Number(index), ...decodeValue(value) };
}

export function formatAda(lovelace: bigint): string {
  const fraction = (lovelace % 1_000_000n).toString().padStart(6, '0');
  return `${lovelace / 1_000_000n}.${fraction}`;
}
