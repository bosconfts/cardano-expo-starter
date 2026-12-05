import { toStakeAddress } from './address';
import type { CardanoNetwork } from './types';

const KOIOS_HOSTS: Record<CardanoNetwork, string> = {
  mainnet: 'https://api.koios.rest',
  preprod: 'https://preprod.koios.rest',
  preview: 'https://preview.koios.rest',
};

export interface Utxo {
  txHash: string;
  index: number;
  lovelace: bigint;
  /** Number of different native assets held next to the ADA. */
  assetCount: number;
}

export interface Funds {
  lovelace: bigint;
  utxos: Utxo[];
}

interface KoiosUtxo {
  tx_hash: string;
  tx_index: number;
  value: string;
  asset_list: unknown[] | null;
}

/**
 * Reads the wallet's funds from the chain, through the public Koios API.
 * Asking the wallet instead would only work while its app is open.
 */
export async function fetchFunds(address: string, network: CardanoNetwork): Promise<Funds> {
  // The stake address covers every address of the wallet, not only this one.
  const stakeAddress = toStakeAddress(address);
  const [endpoint, body] = stakeAddress
    ? ['account_utxos', { _stake_addresses: [stakeAddress], _extended: true }]
    : ['address_utxos', { _addresses: [address], _extended: true }];

  const response = await fetch(`${KOIOS_HOSTS[network]}/api/v1/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Could not read the balance (Koios ${response.status})`);

  const utxos = ((await response.json()) as KoiosUtxo[]).map((utxo) => ({
    txHash: utxo.tx_hash,
    index: utxo.tx_index,
    lovelace: BigInt(utxo.value),
    assetCount: utxo.asset_list?.length ?? 0,
  }));
  return { lovelace: utxos.reduce((sum, utxo) => sum + utxo.lovelace, 0n), utxos };
}

export function formatAda(lovelace: bigint): string {
  const fraction = (lovelace % 1_000_000n).toString().padStart(6, '0');
  return `${lovelace / 1_000_000n}.${fraction}`;
}
