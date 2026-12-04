import { rpc, xdr, SorobanRpc, ContractEvent, TransactionMeta } from '@stellar/stellar-sdk';
import { getNetworkConfig, StellarNetworkConfig } from './config';
import { Network, EventType } from '@stellarpulse/shared';
import { AppError, ExternalServiceError, StellarContractIdSchema } from '@stellarpulse/shared';
import { sleep } from '@stellarpulse/shared';

export interface SorobanClientOptions {
  network: Network;
  customRpcUrl?: string;
  allowHttp?: boolean;
}

export interface ContractEventFilter {
  contractId?: string;
  topics?: xdr.ScVal[];
  startLedger?: number;
  endLedger?: number;
}

export interface GetEventsOptions {
  contractId: string;
  filter?: {
    topics?: xdr.ScVal[];
  };
  startLedger: number;
  endLedger?: number;
  limit?: number;
}

export interface TransactionWithEvents {
  transaction: SorobanRpc.Api.GetTransactionResponse;
  events: ContractEvent[];
}

export class SorobanClient {
  private rpc: rpc.Server;
  private config: StellarNetworkConfig;
  private network: Network;

  constructor(options: SorobanClientOptions) {
    this.network = options.network;
    this.config = options.customRpcUrl
      ? { ...getNetworkConfig(options.network), sorobanRpcUrl: options.customRpcUrl }
      : getNetworkConfig(options.network);

    this.rpc = new rpc.Server(this.config.sorobanRpcUrl, {
      allowHttp: options.allowHttp ?? false,
    });
  }

  getNetwork(): Network {
    return this.network;
  }

  getConfig(): StellarNetworkConfig {
    return this.config;
  }

  async getLatestLedger(): Promise<number> {
    try {
      const response = await this.rpc.getLatestLedger();
      return response.sequence;
    } catch (error) {
      throw new ExternalServiceError('Soroban RPC', 'Failed to fetch latest ledger', error as Error);
    }
  }

  async getLedgerEntries(keys: xdr.LedgerKey[]): Promise<SorobanRpc.Api.GetLedgerEntriesResponse> {
    try {
      return await this.rpc.getLedgerEntries(...keys);
    } catch (error) {
      throw new ExternalServiceError('Soroban RPC', 'Failed to fetch ledger entries', error as Error);
    }
  }

  async getEvents(options: GetEventsOptions): Promise<SorobanRpc.Api.GetEventsResponse> {
    try {
      StellarContractIdSchema.parse(options.contractId);

      const filters: SorobanRpc.Api.EventFilter[] = [];
      if (options.filter?.topics) {
        filters.push({ topics: options.filter.topics });
      }

      return await this.rpc.getEvents({
        startLedger: options.startLedger,
        endLedger: options.endLedger ?? await this.getLatestLedger(),
        filters: filters.length > 0 ? filters : undefined,
        limit: options.limit ?? 1000,
      });
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new ExternalServiceError('Soroban RPC', `Failed to fetch events for contract ${options.contractId}`, error as Error);
    }
  }

  async getTransaction(txHash: string): Promise<SorobanRpc.Api.GetTransactionResponse> {
    try {
      return await this.rpc.getTransaction(txHash);
    } catch (error) {
      throw new ExternalServiceError('Soroban RPC', `Failed to fetch transaction ${txHash}`, error as Error);
    }
  }

  async getTransactionWithEvents(txHash: string): Promise<TransactionWithEvents> {
    const transaction = await this.getTransaction(txHash);
    const events = this.extractEventsFromTransaction(transaction);
    return { transaction, events };
  }

  extractEventsFromTransaction(tx: SorobanRpc.Api.GetTransactionResponse): ContractEvent[] {
    if (!tx.resultMetaXdr) return [];

    try {
      const meta = TransactionMeta.fromXDR(tx.resultMetaXdr, 'base64');
      const events: ContractEvent[] = [];

      if (meta.v3()) {
        const v3Meta = meta.v3();
        const sorobanMeta = v3Meta.sorobanMeta();
        if (sorobanMeta) {
          const eventsList = sorobanMeta.events();
          for (const event of eventsList) {
            events.push({
              contractId: event.contractId.toString(),
              type: 'contract',
              topic: event.topic,
              value: event.value,
              inSuccessfulContractCall: true,
              ledger: tx.ledger ?? 0,
              txHash: tx.hash,
            });
          }
        }
      }

      return events;
    } catch (error) {
      console.warn('Failed to extract events from transaction:', error);
      return [];
    }
  }

  async simulateTransaction(
    transaction: xdr.Transaction,
    opts?: { restorePreamble?: number }
  ): Promise<SorobanRpc.Api.SimulateTransactionResponse> {
    try {
      return await this.rpc.simulateTransaction(transaction, opts);
    } catch (error) {
      throw new ExternalServiceError('Soroban RPC', 'Failed to simulate transaction', error as Error);
    }
  }

  async sendTransaction(
    transaction: xdr.Transaction
  ): Promise<SorobanRpc.Api.SendTransactionResponse> {
    try {
      return await this.rpc.sendTransaction(transaction);
    } catch (error) {
      throw new ExternalServiceError('Soroban RPC', 'Failed to send transaction', error as Error);
    }
  }

  async waitForTransaction(
    txHash: string,
    options?: { maxAttempts?: number; intervalMs?: number }
  ): Promise<SorobanRpc.Api.GetTransactionResponse> {
    const maxAttempts = options?.maxAttempts ?? 60;
    const intervalMs = options?.intervalMs ?? 2000;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const tx = await this.getTransaction(txHash);
      if (tx.status !== 'NOT_FOUND') {
        return tx;
      }
      await sleep(intervalMs);
    }

    throw new ExternalServiceError('Soroban RPC', `Timeout waiting for transaction ${txHash}`);
  }

  async getHealthCheck(): Promise<SorobanRpc.Api.GetHealthResponse> {
    try {
      return await this.rpc.getHealth();
    } catch (error) {
      throw new ExternalServiceError('Soroban RPC', 'Health check failed', error as Error);
    }
  }

  async getNetworkPassphrase(): Promise<string> {
    try {
      return await this.rpc.getNetwork();
    } catch (error) {
      throw new ExternalServiceError('Soroban RPC', 'Failed to get network passphrase', error as Error);
    }
  }

  decodeEventTopic(topic: xdr.ScVal): string | null {
    try {
      if (topic instanceof xdr.ScVal.scvVec) {
        const vec = topic.vec();
        if (vec.length > 0) {
          const first = vec[0];
          if (first instanceof xdr.ScVal.scvSymbol) {
            return first.sym().toString();
          }
          if (first instanceof xdr.ScVal.scvString) {
            return first.str().toString();
          }
        }
      }
      if (topic instanceof xdr.ScVal.scvSymbol) {
        return topic.sym().toString();
      }
      if (topic instanceof xdr.ScVal.scvString) {
        return topic.str().toString();
      }
      return topic.toXDR('base64');
    } catch {
      return null;
    }
  }

  decodeEventValue(value: xdr.ScVal): unknown {
    try {
      return this.scValToJson(value);
    } catch {
      return value.toXDR('base64');
    }
  }

  private scValToJson(val: xdr.ScVal): unknown {
    switch (val.switch()) {
      case xdr.ScValType.scvVoid:
        return null;
      case xdr.ScValType.scvBool:
        return val.b();
      case xdr.ScValType.scvU32:
        return val.u32();
      case xdr.ScValType.scvI32:
        return val.i32();
      case xdr.ScValType.scvU64:
        return val.u64().toString();
      case xdr.ScValType.scvI64:
        return val.i64().toString();
      case xdr.ScValType.scvU128:
        return val.u128().toString();
      case xdr.ScValType.scvI128:
        return val.i128().toString();
      case xdr.ScValType.scvU256:
        return val.u256().toString();
      case xdr.ScValType.scvI256:
        return val.i256().toString();
      case xdr.ScValType.scvBytes:
        return val.bytes().toString('base64');
      case xdr.ScValType.scvString:
        return val.str().toString();
      case xdr.ScValType.scvSymbol:
        return val.sym().toString();
      case xdr.ScValType.scvVec:
        return val.vec().map(v => this.scValToJson(v));
      case xdr.ScValType.scvMap:
        const map: Record<string, unknown> = {};
        for (const entry of val.map()) {
          const key = this.scValToJson(entry.key());
          map[String(key)] = this.scValToJson(entry.val());
        }
        return map;
      case xdr.ScValType.scvAddress:
        return val.address().toString();
      default:
        return val.toXDR('base64');
    }
  }

  parseContractEvent(event: ContractEvent): {
    contractId: string;
    topic: string;
    value: unknown;
    ledger: number;
    txHash: string;
  } {
    return {
      contractId: event.contractId,
      topic: this.decodeEventTopic(event.topic),
      value: this.decodeEventValue(event.value),
      ledger: event.ledger,
      txHash: event.txHash,
    };
  }
}

export function createSorobanClient(network: Network, customRpcUrl?: string): SorobanClient {
  return new SorobanClient({ network, customRpcUrl });
}