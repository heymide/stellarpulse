import {
  Address,
  Contract,
  FeeBumpTransaction,
  Transaction,
  rpc,
  xdr,
} from '@stellar/stellar-sdk';
import { getNetworkConfig, StellarNetworkConfig } from './config';
import { Network } from '@stellarpulse/shared';
import { AppError, ExternalServiceError, StellarContractIdSchema } from '@stellarpulse/shared';
import { sleep } from '@stellarpulse/shared';

export interface SorobanClientOptions {
  network: Network;
  customRpcUrl?: string;
  allowHttp?: boolean;
}

export interface ContractEventFilter {
  contractId?: string;
  topics?: string[][];
  startLedger?: number;
}

export interface GetEventsOptions {
  contractId: string;
  filter?: {
    topics?: string[][];
  };
  startLedger: number;
  limit?: number;
}

export interface TransactionWithEvents {
  transaction: rpc.Api.GetTransactionResponse;
  events: rpc.Api.EventResponse[];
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

  async getLedgerEntries(keys: xdr.LedgerKey[]): Promise<rpc.Api.GetLedgerEntriesResponse> {
    try {
      return await this.rpc.getLedgerEntries(...keys);
    } catch (error) {
      throw new ExternalServiceError('Soroban RPC', 'Failed to fetch ledger entries', error as Error);
    }
  }

  async getEvents(options: GetEventsOptions): Promise<rpc.Api.GetEventsResponse> {
    try {
      StellarContractIdSchema.parse(options.contractId);

      const filter: rpc.Api.EventFilter = {
        type: rpc.Api.EventType.CONTRACT,
        contractIds: [options.contractId],
        ...(options.filter?.topics ? { topics: options.filter.topics } : {}),
      };

      return await this.rpc.getEvents({
        startLedger: options.startLedger,
        filters: [filter],
        limit: options.limit ?? 1000,
      });
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new ExternalServiceError(
        'Soroban RPC',
        `Failed to fetch events for contract ${options.contractId}`,
        error as Error
      );
    }
  }

  async getTransaction(txHash: string): Promise<rpc.Api.GetTransactionResponse> {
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

  extractEventsFromTransaction(tx: rpc.Api.GetTransactionResponse): rpc.Api.EventResponse[] {
    if (tx.status === rpc.Api.GetTransactionStatus.NOT_FOUND) {
      return [];
    }

    try {
      const events: rpc.Api.EventResponse[] = [];
      const v3Meta = tx.resultMetaXdr.v3();
      const sorobanMeta = v3Meta.sorobanMeta();

      if (!sorobanMeta) {
        return events;
      }

      sorobanMeta.events().forEach((event, index) => {
        const body = event.body().v0();
        const contractAddress = event.contractId();

        events.push({
          id: `${tx.hash}:${index}`,
          type: rpc.Api.EventType.CONTRACT,
          ledger: tx.ledger,
          ledgerClosedAt: new Date(tx.createdAt * 1000).toISOString(),
          pagingToken: `${tx.ledger}:${index}`,
          inSuccessfulContractCall: tx.status === rpc.Api.GetTransactionStatus.SUCCESS,
          txHash: tx.hash,
          ...(contractAddress
            ? { contractId: new Contract(Address.fromScAddress(contractAddress).toString()) }
            : {}),
          topic: body.topics(),
          value: body.data(),
        });
      });

      return events;
    } catch (error) {
      console.warn('Failed to extract events from transaction:', error);
      return [];
    }
  }

  async simulateTransaction(
    transaction: Transaction | FeeBumpTransaction
  ): Promise<rpc.Api.SimulateTransactionResponse> {
    try {
      return await this.rpc.simulateTransaction(transaction);
    } catch (error) {
      throw new ExternalServiceError('Soroban RPC', 'Failed to simulate transaction', error as Error);
    }
  }

  async sendTransaction(
    transaction: Transaction | FeeBumpTransaction
  ): Promise<rpc.Api.SendTransactionResponse> {
    try {
      return await this.rpc.sendTransaction(transaction);
    } catch (error) {
      throw new ExternalServiceError('Soroban RPC', 'Failed to send transaction', error as Error);
    }
  }

  async waitForTransaction(
    txHash: string,
    options?: { maxAttempts?: number; intervalMs?: number }
  ): Promise<rpc.Api.GetTransactionResponse> {
    const maxAttempts = options?.maxAttempts ?? 60;
    const intervalMs = options?.intervalMs ?? 2000;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const tx = await this.getTransaction(txHash);
      if (tx.status !== rpc.Api.GetTransactionStatus.NOT_FOUND) {
        return tx;
      }
      await sleep(intervalMs);
    }

    throw new ExternalServiceError('Soroban RPC', `Timeout waiting for transaction ${txHash}`);
  }

  async getHealthCheck(): Promise<rpc.Api.GetHealthResponse> {
    try {
      return await this.rpc.getHealth();
    } catch (error) {
      throw new ExternalServiceError('Soroban RPC', 'Health check failed', error as Error);
    }
  }

  async getNetworkPassphrase(): Promise<string> {
    try {
      const network = await this.rpc.getNetwork();
      return network.passphrase;
    } catch (error) {
      throw new ExternalServiceError('Soroban RPC', 'Failed to get network passphrase', error as Error);
    }
  }

  decodeEventTopic(topic: xdr.ScVal): string | null {
    try {
      const type = topic.switch().name;

      if (type === 'scvVec') {
        const vec = topic.vec();
        if (vec && vec.length > 0) {
          return this.decodeEventTopic(vec[0]);
        }
        return null;
      }

      if (type === 'scvSymbol') {
        return topic.sym().toString();
      }

      if (type === 'scvString') {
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
    switch (val.switch().name) {
      case 'scvVoid':
        return null;
      case 'scvBool':
        return val.b();
      case 'scvU32':
        return val.u32();
      case 'scvI32':
        return val.i32();
      case 'scvU64':
        return val.u64().toString();
      case 'scvI64':
        return val.i64().toString();
      case 'scvU128':
        return val.u128().toString();
      case 'scvI128':
        return val.i128().toString();
      case 'scvU256':
        return val.u256().toString();
      case 'scvI256':
        return val.i256().toString();
      case 'scvBytes':
        return val.bytes().toString('base64');
      case 'scvString':
        return val.str().toString();
      case 'scvSymbol':
        return val.sym().toString();
      case 'scvVec': {
        const vec = val.vec();
        return vec ? vec.map((item) => this.scValToJson(item)) : [];
      }
      case 'scvMap': {
        const entries = val.map();
        const map: Record<string, unknown> = {};
        if (entries) {
          for (const entry of entries) {
            const key = this.scValToJson(entry.key());
            map[String(key)] = this.scValToJson(entry.val());
          }
        }
        return map;
      }
      case 'scvAddress':
        return val.address().toString();
      default:
        return val.toXDR('base64');
    }
  }

  parseContractEvent(event: rpc.Api.EventResponse): {
    contractId: string;
    topic: string;
    value: unknown;
    ledger: number;
    txHash: string;
  } {
    const topic = event.topic
      .map((item) => this.decodeEventTopic(item))
      .filter((item): item is string => item !== null)
      .join(':');

    return {
      contractId: event.contractId?.contractId() ?? '',
      topic,
      value: this.decodeEventValue(event.value),
      ledger: event.ledger,
      txHash: event.txHash,
    };
  }
}

export function createSorobanClient(network: Network, customRpcUrl?: string): SorobanClient {
  return new SorobanClient({ network, customRpcUrl });
}
