"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SorobanClient = void 0;
exports.createSorobanClient = createSorobanClient;
const stellar_sdk_1 = require("@stellar/stellar-sdk");
const config_1 = require("./config");
const shared_1 = require("@stellarpulse/shared");
const shared_2 = require("@stellarpulse/shared");
class SorobanClient {
    rpc;
    config;
    network;
    constructor(options) {
        this.network = options.network;
        this.config = options.customRpcUrl
            ? { ...(0, config_1.getNetworkConfig)(options.network), sorobanRpcUrl: options.customRpcUrl }
            : (0, config_1.getNetworkConfig)(options.network);
        this.rpc = new stellar_sdk_1.rpc.Server(this.config.sorobanRpcUrl, {
            allowHttp: options.allowHttp ?? false,
        });
    }
    getNetwork() {
        return this.network;
    }
    getConfig() {
        return this.config;
    }
    async getLatestLedger() {
        try {
            const response = await this.rpc.getLatestLedger();
            return response.sequence;
        }
        catch (error) {
            throw new shared_1.ExternalServiceError('Soroban RPC', 'Failed to fetch latest ledger', error);
        }
    }
    async getLedgerEntries(keys) {
        try {
            return await this.rpc.getLedgerEntries(...keys);
        }
        catch (error) {
            throw new shared_1.ExternalServiceError('Soroban RPC', 'Failed to fetch ledger entries', error);
        }
    }
    async getEvents(options) {
        try {
            shared_1.StellarContractIdSchema.parse(options.contractId);
            const filters = [];
            if (options.filter?.topics) {
                filters.push({ topics: options.filter.topics });
            }
            return await this.rpc.getEvents({
                startLedger: options.startLedger,
                endLedger: options.endLedger ?? await this.getLatestLedger(),
                filters: filters.length > 0 ? filters : undefined,
                limit: options.limit ?? 1000,
            });
        }
        catch (error) {
            if (error instanceof shared_1.AppError)
                throw error;
            throw new shared_1.ExternalServiceError('Soroban RPC', `Failed to fetch events for contract ${options.contractId}`, error);
        }
    }
    async getTransaction(txHash) {
        try {
            return await this.rpc.getTransaction(txHash);
        }
        catch (error) {
            throw new shared_1.ExternalServiceError('Soroban RPC', `Failed to fetch transaction ${txHash}`, error);
        }
    }
    async getTransactionWithEvents(txHash) {
        const transaction = await this.getTransaction(txHash);
        const events = this.extractEventsFromTransaction(transaction);
        return { transaction, events };
    }
    extractEventsFromTransaction(tx) {
        if (!tx.resultMetaXdr)
            return [];
        try {
            const meta = stellar_sdk_1.TransactionMeta.fromXDR(tx.resultMetaXdr, 'base64');
            const events = [];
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
        }
        catch (error) {
            console.warn('Failed to extract events from transaction:', error);
            return [];
        }
    }
    async simulateTransaction(transaction, opts) {
        try {
            return await this.rpc.simulateTransaction(transaction, opts);
        }
        catch (error) {
            throw new shared_1.ExternalServiceError('Soroban RPC', 'Failed to simulate transaction', error);
        }
    }
    async sendTransaction(transaction) {
        try {
            return await this.rpc.sendTransaction(transaction);
        }
        catch (error) {
            throw new shared_1.ExternalServiceError('Soroban RPC', 'Failed to send transaction', error);
        }
    }
    async waitForTransaction(txHash, options) {
        const maxAttempts = options?.maxAttempts ?? 60;
        const intervalMs = options?.intervalMs ?? 2000;
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            const tx = await this.getTransaction(txHash);
            if (tx.status !== 'NOT_FOUND') {
                return tx;
            }
            await (0, shared_2.sleep)(intervalMs);
        }
        throw new shared_1.ExternalServiceError('Soroban RPC', `Timeout waiting for transaction ${txHash}`);
    }
    async getHealthCheck() {
        try {
            return await this.rpc.getHealth();
        }
        catch (error) {
            throw new shared_1.ExternalServiceError('Soroban RPC', 'Health check failed', error);
        }
    }
    async getNetworkPassphrase() {
        try {
            return await this.rpc.getNetwork();
        }
        catch (error) {
            throw new shared_1.ExternalServiceError('Soroban RPC', 'Failed to get network passphrase', error);
        }
    }
    decodeEventTopic(topic) {
        try {
            if (topic instanceof stellar_sdk_1.xdr.ScVal.scvVec) {
                const vec = topic.vec();
                if (vec.length > 0) {
                    const first = vec[0];
                    if (first instanceof stellar_sdk_1.xdr.ScVal.scvSymbol) {
                        return first.sym().toString();
                    }
                    if (first instanceof stellar_sdk_1.xdr.ScVal.scvString) {
                        return first.str().toString();
                    }
                }
            }
            if (topic instanceof stellar_sdk_1.xdr.ScVal.scvSymbol) {
                return topic.sym().toString();
            }
            if (topic instanceof stellar_sdk_1.xdr.ScVal.scvString) {
                return topic.str().toString();
            }
            return topic.toXDR('base64');
        }
        catch {
            return null;
        }
    }
    decodeEventValue(value) {
        try {
            return this.scValToJson(value);
        }
        catch {
            return value.toXDR('base64');
        }
    }
    scValToJson(val) {
        switch (val.switch()) {
            case stellar_sdk_1.xdr.ScValType.scvVoid:
                return null;
            case stellar_sdk_1.xdr.ScValType.scvBool:
                return val.b();
            case stellar_sdk_1.xdr.ScValType.scvU32:
                return val.u32();
            case stellar_sdk_1.xdr.ScValType.scvI32:
                return val.i32();
            case stellar_sdk_1.xdr.ScValType.scvU64:
                return val.u64().toString();
            case stellar_sdk_1.xdr.ScValType.scvI64:
                return val.i64().toString();
            case stellar_sdk_1.xdr.ScValType.scvU128:
                return val.u128().toString();
            case stellar_sdk_1.xdr.ScValType.scvI128:
                return val.i128().toString();
            case stellar_sdk_1.xdr.ScValType.scvU256:
                return val.u256().toString();
            case stellar_sdk_1.xdr.ScValType.scvI256:
                return val.i256().toString();
            case stellar_sdk_1.xdr.ScValType.scvBytes:
                return val.bytes().toString('base64');
            case stellar_sdk_1.xdr.ScValType.scvString:
                return val.str().toString();
            case stellar_sdk_1.xdr.ScValType.scvSymbol:
                return val.sym().toString();
            case stellar_sdk_1.xdr.ScValType.scvVec:
                return val.vec().map(v => this.scValToJson(v));
            case stellar_sdk_1.xdr.ScValType.scvMap:
                const map = {};
                for (const entry of val.map()) {
                    const key = this.scValToJson(entry.key());
                    map[String(key)] = this.scValToJson(entry.val());
                }
                return map;
            case stellar_sdk_1.xdr.ScValType.scvAddress:
                return val.address().toString();
            default:
                return val.toXDR('base64');
        }
    }
    parseContractEvent(event) {
        return {
            contractId: event.contractId,
            topic: this.decodeEventTopic(event.topic),
            value: this.decodeEventValue(event.value),
            ledger: event.ledger,
            txHash: event.txHash,
        };
    }
}
exports.SorobanClient = SorobanClient;
function createSorobanClient(network, customRpcUrl) {
    return new SorobanClient({ network, customRpcUrl });
}
//# sourceMappingURL=soroban-client.js.map