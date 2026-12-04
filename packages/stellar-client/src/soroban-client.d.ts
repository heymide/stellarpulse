import { xdr, SorobanRpc, ContractEvent } from '@stellar/stellar-sdk';
import { StellarNetworkConfig } from './config';
import { Network } from '@stellarpulse/shared';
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
export declare class SorobanClient {
    private rpc;
    private config;
    private network;
    constructor(options: SorobanClientOptions);
    getNetwork(): Network;
    getConfig(): StellarNetworkConfig;
    getLatestLedger(): Promise<number>;
    getLedgerEntries(keys: xdr.LedgerKey[]): Promise<SorobanRpc.Api.GetLedgerEntriesResponse>;
    getEvents(options: GetEventsOptions): Promise<SorobanRpc.Api.GetEventsResponse>;
    getTransaction(txHash: string): Promise<SorobanRpc.Api.GetTransactionResponse>;
    getTransactionWithEvents(txHash: string): Promise<TransactionWithEvents>;
    extractEventsFromTransaction(tx: SorobanRpc.Api.GetTransactionResponse): ContractEvent[];
    simulateTransaction(transaction: xdr.Transaction, opts?: {
        restorePreamble?: number;
    }): Promise<SorobanRpc.Api.SimulateTransactionResponse>;
    sendTransaction(transaction: xdr.Transaction): Promise<SorobanRpc.Api.SendTransactionResponse>;
    waitForTransaction(txHash: string, options?: {
        maxAttempts?: number;
        intervalMs?: number;
    }): Promise<SorobanRpc.Api.GetTransactionResponse>;
    getHealthCheck(): Promise<SorobanRpc.Api.GetHealthResponse>;
    getNetworkPassphrase(): Promise<string>;
    decodeEventTopic(topic: xdr.ScVal): string | null;
    decodeEventValue(value: xdr.ScVal): unknown;
    private scValToJson;
    parseContractEvent(event: ContractEvent): {
        contractId: string;
        topic: string;
        value: unknown;
        ledger: number;
        txHash: string;
    };
}
export declare function createSorobanClient(network: Network, customRpcUrl?: string): SorobanClient;
//# sourceMappingURL=soroban-client.d.ts.map