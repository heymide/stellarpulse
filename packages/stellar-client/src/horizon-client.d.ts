import { Horizon } from '@stellar/stellar-sdk';
import { StellarNetworkConfig } from './config';
import { Network } from '@stellarpulse/shared';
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
export declare class HorizonClient {
    private server;
    private config;
    private network;
    constructor(options: HorizonClientOptions);
    getNetwork(): Network;
    getConfig(): StellarNetworkConfig;
    getLatestLedger(): Promise<Horizon.ServerApi.LedgerRecord>;
    getLedger(sequence: number | string): Promise<Horizon.ServerApi.LedgerRecord>;
    getTransactionsForAccount(params: AccountTransactionsParams): Promise<{
        transactions: Horizon.ServerApi.TransactionRecord[];
        nextCursor?: string;
    }>;
    getTransaction(txHash: string): Promise<Horizon.ServerApi.TransactionRecord>;
    getOperationsForTransaction(txHash: string): Promise<Horizon.ServerApi.OperationRecord[]>;
    getOperationsForAccount(params: AccountTransactionsParams): Promise<{
        operations: Horizon.ServerApi.OperationRecord[];
        nextCursor?: string;
    }>;
    getPaymentsForAccount(params: AccountTransactionsParams): Promise<{
        payments: Horizon.ServerApi.PaymentOperationRecord[];
        nextCursor?: string;
    }>;
    streamTransactions(account: string, onTransaction: (tx: Horizon.ServerApi.TransactionRecord) => Promise<void>, options?: {
        cursor?: string;
        onError?: (error: Error) => void;
    }): Promise<() => void>;
    streamPayments(account: string, onPayment: (payment: Horizon.ServerApi.PaymentOperationRecord) => Promise<void>, options?: {
        cursor?: string;
        onError?: (error: Error) => void;
    }): Promise<() => void>;
    streamLedgers(onLedger: (ledger: Horizon.ServerApi.LedgerRecord) => Promise<void>, options?: {
        cursor?: string;
        onError?: (error: Error) => void;
    }): Promise<() => void>;
    getAccountDetails(account: string): Promise<Horizon.ServerApi.AccountRecord>;
    waitForLedger(sequence: number, maxAttempts?: number): Promise<Horizon.ServerApi.LedgerRecord>;
    parsePaymentOperation(op: Horizon.ServerApi.PaymentOperationRecord): {
        from: string;
        to: string;
        amount: string;
        assetType: string;
        assetCode?: string;
        assetIssuer?: string;
    } | null;
    parseCreateAccountOperation(op: Horizon.ServerApi.CreateAccountOperationRecord): {
        from: string;
        to: string;
        startingBalance: string;
    } | null;
    parseChangeTrustOperation(op: Horizon.ServerApi.ChangeTrustOperationRecord): {
        account: string;
        assetCode: string;
        assetIssuer: string;
        limit: string;
    } | null;
    getTransactionStatus(tx: Horizon.ServerApi.TransactionRecord): 'success' | 'failed' | 'pending';
    isTransactionConfirmed(tx: Horizon.ServerApi.TransactionRecord): boolean;
}
export declare function createHorizonClient(network: Network, customHorizonUrl?: string): HorizonClient;
//# sourceMappingURL=horizon-client.d.ts.map