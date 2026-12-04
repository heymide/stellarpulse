"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HorizonClient = void 0;
exports.createHorizonClient = createHorizonClient;
const stellar_sdk_1 = require("@stellar/stellar-sdk");
const config_1 = require("./config");
const shared_1 = require("@stellarpulse/shared");
const shared_2 = require("@stellarpulse/shared");
const shared_3 = require("@stellarpulse/shared");
class HorizonClient {
    server;
    config;
    network;
    constructor(options) {
        this.network = options.network;
        this.config = options.customHorizonUrl
            ? { ...(0, config_1.getNetworkConfig)(options.network), horizonUrl: options.customHorizonUrl }
            : (0, config_1.getNetworkConfig)(options.network);
        this.server = new stellar_sdk_1.Server(this.config.horizonUrl, {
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
            return await this.server.ledgers().order('desc').limit(1).call();
        }
        catch (error) {
            throw new shared_2.ExternalServiceError('Horizon', 'Failed to fetch latest ledger', error);
        }
    }
    async getLedger(sequence) {
        try {
            return await this.server.ledgers().ledger(sequence).call();
        }
        catch (error) {
            throw new shared_2.ExternalServiceError('Horizon', `Failed to fetch ledger ${sequence}`, error);
        }
    }
    async getTransactionsForAccount(params) {
        try {
            let builder = this.server.transactions()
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
        }
        catch (error) {
            throw new shared_2.ExternalServiceError('Horizon', `Failed to fetch transactions for account ${params.account}`, error);
        }
    }
    async getTransaction(txHash) {
        try {
            shared_1.StellarTransactionHashSchema.parse(txHash);
            return await this.server.transactions().transaction(txHash).call();
        }
        catch (error) {
            if (error instanceof shared_2.AppError)
                throw error;
            throw new shared_2.ExternalServiceError('Horizon', `Failed to fetch transaction ${txHash}`, error);
        }
    }
    async getOperationsForTransaction(txHash) {
        try {
            shared_1.StellarTransactionHashSchema.parse(txHash);
            const response = await this.server.operations().forTransaction(txHash).call();
            return response.records;
        }
        catch (error) {
            if (error instanceof shared_2.AppError)
                throw error;
            throw new shared_2.ExternalServiceError('Horizon', `Failed to fetch operations for transaction ${txHash}`, error);
        }
    }
    async getOperationsForAccount(params) {
        try {
            shared_1.StellarAccountSchema.parse(params.account);
            let builder = this.server.operations()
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
        }
        catch (error) {
            if (error instanceof shared_2.AppError)
                throw error;
            throw new shared_2.ExternalServiceError('Horizon', `Failed to fetch operations for account ${params.account}`, error);
        }
    }
    async getPaymentsForAccount(params) {
        try {
            shared_1.StellarAccountSchema.parse(params.account);
            let builder = this.server.payments()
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
        }
        catch (error) {
            if (error instanceof shared_2.AppError)
                throw error;
            throw new shared_2.ExternalServiceError('Horizon', `Failed to fetch payments for account ${params.account}`, error);
        }
    }
    async streamTransactions(account, onTransaction, options) {
        shared_1.StellarAccountSchema.parse(account);
        let builder = this.server.transactions()
            .forAccount(account)
            .cursor(options?.cursor ?? 'now');
        const es = builder.stream({
            onmessage: async (tx) => {
                try {
                    await onTransaction(tx);
                }
                catch (error) {
                    options?.onError?.(error);
                }
            },
            onerror: (error) => {
                options?.onError?.(error);
            },
        });
        return () => es.close();
    }
    async streamPayments(account, onPayment, options) {
        shared_1.StellarAccountSchema.parse(account);
        let builder = this.server.payments()
            .forAccount(account)
            .cursor(options?.cursor ?? 'now');
        const es = builder.stream({
            onmessage: async (payment) => {
                try {
                    await onPayment(payment);
                }
                catch (error) {
                    options?.onError?.(error);
                }
            },
            onerror: (error) => {
                options?.onError?.(error);
            },
        });
        return () => es.close();
    }
    async streamLedgers(onLedger, options) {
        let builder = this.server.ledgers()
            .cursor(options?.cursor ?? 'now');
        const es = builder.stream({
            onmessage: async (ledger) => {
                try {
                    await onLedger(ledger);
                }
                catch (error) {
                    options?.onError?.(error);
                }
            },
            onerror: (error) => {
                options?.onError?.(error);
            },
        });
        return () => es.close();
    }
    async getAccountDetails(account) {
        try {
            shared_1.StellarAccountSchema.parse(account);
            return await this.server.accounts().accountId(account).call();
        }
        catch (error) {
            if (error instanceof shared_2.AppError)
                throw error;
            throw new shared_2.ExternalServiceError('Horizon', `Failed to fetch account ${account}`, error);
        }
    }
    async waitForLedger(sequence, maxAttempts = 30) {
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            try {
                const ledger = await this.getLedger(sequence);
                if (ledger.sequence >= sequence) {
                    return ledger;
                }
            }
            catch (error) {
                // Ledger not found yet, continue waiting
            }
            await (0, shared_3.sleep)(1000);
        }
        throw new shared_2.ExternalServiceError('Horizon', `Timeout waiting for ledger ${sequence}`);
    }
    parsePaymentOperation(op) {
        if (op.type !== 'payment' && op.type !== 'path_payment_strict_receive' && op.type !== 'path_payment_strict_send') {
            return null;
        }
        const paymentOp = op;
        return {
            from: paymentOp.from,
            to: paymentOp.to,
            amount: paymentOp.amount,
            assetType: paymentOp.asset_type,
            assetCode: paymentOp.asset_code,
            assetIssuer: paymentOp.asset_issuer,
        };
    }
    parseCreateAccountOperation(op) {
        if (op.type !== 'create_account')
            return null;
        const createOp = op;
        return {
            from: createOp.funder,
            to: createOp.account,
            startingBalance: createOp.starting_balance,
        };
    }
    parseChangeTrustOperation(op) {
        if (op.type !== 'change_trust')
            return null;
        const trustOp = op;
        return {
            account: trustOp.trustor,
            assetCode: trustOp.asset_code ?? '',
            assetIssuer: trustOp.asset_issuer ?? '',
            limit: trustOp.limit,
        };
    }
    getTransactionStatus(tx) {
        if (!tx.successful)
            return 'failed';
        return 'success';
    }
    isTransactionConfirmed(tx) {
        return tx.successful && tx.ledger !== undefined;
    }
}
exports.HorizonClient = HorizonClient;
function createHorizonClient(network, customHorizonUrl) {
    return new HorizonClient({ network, customHorizonUrl });
}
//# sourceMappingURL=horizon-client.js.map