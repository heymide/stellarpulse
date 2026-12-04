import { Server, Horizon, CallBuilder } from '@stellar/stellar-sdk';
import { getNetworkConfig, StellarNetworkConfig } from './config';
import { Network, EventType, IndexedEventData, StellarAccountSchema, StellarTransactionHashSchema } from '@stellarpulse/shared';
import { AppError, ExternalServiceError } from '@stellarpulse/shared';
import { sleep } from '@stellarpulse/shared';

export interface HorizonClientOptions {
  network: Network;
  customHorizonUrl?: string;
  allowHttp?: boolean;
}

export interface TransactionWithOperations {
  transaction: Horizon.ServerApi.TransactionRecord;
  operations: Horizon.ServerApi.OperationRecord[];
}

export interface AccountTransactionsParams {
  account: string;
  cursor?: string;
  order?: 'asc' | 'desc';
  limit?: number;
  includeFailed?: boolean;
}

export class HorizonClient {
  private server: Server;
  private config: StellarNetworkConfig;
  private network: Network;

  constructor(options: HorizonClientOptions) {
    this.network = options.network;
    this.config = options.customHorizonUrl
      ? { ...getNetworkConfig(options.network), horizonUrl: options.customHorizonUrl }
      : getNetworkConfig(options.network);

    this.server = new Server(this.config.horizonUrl, {
      allowHttp: options.allowHttp ?? false,
    });
  }

  getNetwork(): Network {
    return this.network;
  }

  getConfig(): StellarNetworkConfig {
    return this.config;
  }

  async getLatestLedger(): Promise<Horizon.ServerApi.LedgerRecord> {
    try {
      return await this.server.ledgers().order('desc').limit(1).call();
    } catch (error) {
      throw new ExternalServiceError('Horizon', 'Failed to fetch latest ledger', error as Error);
    }
  }

  async getLedger(sequence: number | string): Promise<Horizon.ServerApi.LedgerRecord> {
    try {
      return await this.server.ledgers().ledger(sequence).call();
    } catch (error) {
      throw new ExternalServiceError('Horizon', `Failed to fetch ledger ${sequence}`, error as Error);
    }
  }

  async getTransactionsForAccount(params: AccountTransactionsParams): Promise<{
    transactions: Horizon.ServerApi.TransactionRecord[];
    nextCursor?: string;
  }> {
    try {
      let builder: CallBuilder<Horizon.ServerApi.TransactionRecord> = this.server.transactions()
        .forAccount(params.account)
        .order(params.order ?? 'asc')
        .limit(params.limit ?? 200);

      if (params.cursor) {
        builder = builder.cursor(params.cursor);
      }

      if (!params.includeFailed) {
        builder = builder.includeFailed(false);
      }

      const response = await builder.call();

      return {
        transactions: response.records,
        nextCursor: response.records.length > 0
          ? response.records[response.records.length - 1].paging_token
          : undefined,
      };
    } catch (error) {
      throw new ExternalServiceError('Horizon', `Failed to fetch transactions for account ${params.account}`, error as Error);
    }
  }

  async getTransaction(txHash: string): Promise<Horizon.ServerApi.TransactionRecord> {
    try {
      StellarTransactionHashSchema.parse(txHash);
      return await this.server.transactions().transaction(txHash).call();
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new ExternalServiceError('Horizon', `Failed to fetch transaction ${txHash}`, error as Error);
    }
  }

  async getOperationsForTransaction(txHash: string): Promise<Horizon.ServerApi.OperationRecord[]> {
    try {
      StellarTransactionHashSchema.parse(txHash);
      const response = await this.server.operations().forTransaction(txHash).call();
      return response.records;
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new ExternalServiceError('Horizon', `Failed to fetch operations for transaction ${txHash}`, error as Error);
    }
  }

  async getOperationsForAccount(params: AccountTransactionsParams): Promise<{
    operations: Horizon.ServerApi.OperationRecord[];
    nextCursor?: string;
  }> {
    try {
      StellarAccountSchema.parse(params.account);

      let builder: CallBuilder<Horizon.ServerApi.OperationRecord> = this.server.operations()
        .forAccount(params.account)
        .order(params.order ?? 'asc')
        .limit(params.limit ?? 200);

      if (params.cursor) {
        builder = builder.cursor(params.cursor);
      }

      const response = await builder.call();

      return {
        operations: response.records,
        nextCursor: response.records.length > 0
          ? response.records[response.records.length - 1].paging_token
          : undefined,
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new ExternalServiceError('Horizon', `Failed to fetch operations for account ${params.account}`, error as Error);
    }
  }

  async getPaymentsForAccount(params: AccountTransactionsParams): Promise<{
    payments: Horizon.ServerApi.PaymentOperationRecord[];
    nextCursor?: string;
  }> {
    try {
      StellarAccountSchema.parse(params.account);

      let builder: CallBuilder<Horizon.ServerApi.PaymentOperationRecord> = this.server.payments()
        .forAccount(params.account)
        .order(params.order ?? 'asc')
        .limit(params.limit ?? 200);

      if (params.cursor) {
        builder = builder.cursor(params.cursor);
      }

      if (!params.includeFailed) {
        builder = builder.includeFailed(false);
      }

      const response = await builder.call();

      return {
        payments: response.records,
        nextCursor: response.records.length > 0
          ? response.records[response.records.length - 1].paging_token
          : undefined,
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new ExternalServiceError('Horizon', `Failed to fetch payments for account ${params.account}`, error as Error);
    }
  }

  async streamTransactions(
    account: string,
    onTransaction: (tx: Horizon.ServerApi.TransactionRecord) => Promise<void>,
    options?: { cursor?: string; onError?: (error: Error) => void }
  ): Promise<() => void> {
    StellarAccountSchema.parse(account);

    let builder = this.server.transactions()
      .forAccount(account)
      .cursor(options?.cursor ?? 'now');

    const es = builder.stream({
      onmessage: async (tx) => {
        try {
          await onTransaction(tx);
        } catch (error) {
          options?.onError?.(error as Error);
        }
      },
      onerror: (error) => {
        options?.onError?.(error);
      },
    });

    return () => es.close();
  }

  async streamPayments(
    account: string,
    onPayment: (payment: Horizon.ServerApi.PaymentOperationRecord) => Promise<void>,
    options?: { cursor?: string; onError?: (error: Error) => void }
  ): Promise<() => void> {
    StellarAccountSchema.parse(account);

    let builder = this.server.payments()
      .forAccount(account)
      .cursor(options?.cursor ?? 'now');

    const es = builder.stream({
      onmessage: async (payment) => {
        try {
          await onPayment(payment);
        } catch (error) {
          options?.onError?.(error as Error);
        }
      },
      onerror: (error) => {
        options?.onError?.(error);
      },
    });

    return () => es.close();
  }

  async streamLedgers(
    onLedger: (ledger: Horizon.ServerApi.LedgerRecord) => Promise<void>,
    options?: { cursor?: string; onError?: (error: Error) => void }
  ): Promise<() => void> {
    let builder = this.server.ledgers()
      .cursor(options?.cursor ?? 'now');

    const es = builder.stream({
      onmessage: async (ledger) => {
        try {
          await onLedger(ledger);
        } catch (error) {
          options?.onError?.(error as Error);
        }
      },
      onerror: (error) => {
        options?.onError?.(error);
      },
    });

    return () => es.close();
  }

  async getAccountDetails(account: string): Promise<Horizon.ServerApi.AccountRecord> {
    try {
      StellarAccountSchema.parse(account);
      return await this.server.accounts().accountId(account).call();
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new ExternalServiceError('Horizon', `Failed to fetch account ${account}`, error as Error);
    }
  }

  async waitForLedger(sequence: number, maxAttempts: number = 30): Promise<Horizon.ServerApi.LedgerRecord> {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const ledger = await this.getLedger(sequence);
        if (ledger.sequence >= sequence) {
          return ledger;
        }
      } catch (error) {
        // Ledger not found yet, continue waiting
      }
      await sleep(1000);
    }
    throw new ExternalServiceError('Horizon', `Timeout waiting for ledger ${sequence}`);
  }

  parsePaymentOperation(op: Horizon.ServerApi.PaymentOperationRecord): {
    from: string;
    to: string;
    amount: string;
    assetType: string;
    assetCode?: string;
    assetIssuer?: string;
  } | null {
    if (op.type !== 'payment' && op.type !== 'path_payment_strict_receive' && op.type !== 'path_payment_strict_send') {
      return null;
    }

    const paymentOp = op as Horizon.ServerApi.PaymentOperationRecord;
    return {
      from: paymentOp.from,
      to: paymentOp.to,
      amount: paymentOp.amount,
      assetType: paymentOp.asset_type,
      assetCode: paymentOp.asset_code,
      assetIssuer: paymentOp.asset_issuer,
    };
  }

  parseCreateAccountOperation(op: Horizon.ServerApi.CreateAccountOperationRecord): {
    from: string;
    to: string;
    startingBalance: string;
  } | null {
    if (op.type !== 'create_account') return null;

    const createOp = op as Horizon.ServerApi.CreateAccountOperationRecord;
    return {
      from: createOp.funder,
      to: createOp.account,
      startingBalance: createOp.starting_balance,
    };
  }

  parseChangeTrustOperation(op: Horizon.ServerApi.ChangeTrustOperationRecord): {
    account: string;
    assetCode: string;
    assetIssuer: string;
    limit: string;
  } | null {
    if (op.type !== 'change_trust') return null;

    const trustOp = op as Horizon.ServerApi.ChangeTrustOperationRecord;
    return {
      account: trustOp.trustor,
      assetCode: trustOp.asset_code ?? '',
      assetIssuer: trustOp.asset_issuer ?? '',
      limit: trustOp.limit,
    };
  }

  getTransactionStatus(tx: Horizon.ServerApi.TransactionRecord): 'success' | 'failed' | 'pending' {
    if (!tx.successful) return 'failed';
    return 'success';
  }

  isTransactionConfirmed(tx: Horizon.ServerApi.TransactionRecord): boolean {
    return tx.successful && tx.ledger !== undefined;
  }
}

export function createHorizonClient(network: Network, customHorizonUrl?: string): HorizonClient {
  return new HorizonClient({ network, customHorizonUrl });
}