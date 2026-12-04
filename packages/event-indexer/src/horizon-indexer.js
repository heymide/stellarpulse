"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HorizonIndexer = void 0;
exports.createHorizonIndexer = createHorizonIndexer;
const shared_1 = require("@stellarpulse/shared");
class HorizonIndexer {
    config;
    prisma;
    state;
    subscriptions = new Map();
    eventProcessor;
    stopSignal = false;
    constructor(config, prisma) {
        this.config = config;
        this.prisma = prisma;
        this.state = {
            isRunning: false,
            currentLedger: 0n,
            lastProcessedLedger: 0n,
            eventsIndexed: 0,
            errors: 0,
        };
    }
    setEventProcessor(processor) {
        this.eventProcessor = processor;
    }
    updateSubscriptions(subscriptions) {
        this.subscriptions.clear();
        for (const sub of subscriptions) {
            this.subscriptions.set(sub.id, sub);
        }
    }
    async start() {
        if (this.state.isRunning)
            return;
        await this.loadCheckpoint();
        this.state.isRunning = true;
        this.state.startedAt = new Date();
        this.stopSignal = false;
        this.runIndexingLoop().catch(error => {
            this.state.errors++;
            this.state.lastError = error.message;
            console.error('Horizon indexer error:', error);
        });
    }
    async stop() {
        this.stopSignal = true;
        this.state.isRunning = false;
    }
    getState() {
        return { ...this.state };
    }
    async loadCheckpoint() {
        const checkpoint = await this.prisma.ledgerCheckpoint.findUnique({
            where: { network: this.config.network },
        });
        if (checkpoint) {
            this.state.currentLedger = checkpoint.ledgerSequence;
            this.state.lastProcessedLedger = checkpoint.ledgerSequence;
        }
        else {
            const latestLedger = await this.config.horizonClient.getLatestLedger();
            this.state.currentLedger = BigInt(latestLedger.sequence);
            this.state.lastProcessedLedger = this.state.currentLedger;
        }
    }
    async saveCheckpoint(ledgerSequence, cursor) {
        await this.prisma.ledgerCheckpoint.upsert({
            where: { network: this.config.network },
            update: {
                cursor,
                ledgerSequence,
                source: 'horizon',
            },
            create: {
                network: this.config.network,
                cursor,
                ledgerSequence,
                source: 'horizon',
            },
        });
        this.state.lastProcessedLedger = ledgerSequence;
    }
    async runIndexingLoop() {
        while (!this.stopSignal) {
            try {
                await this.indexNewLedgers();
                await this.sleep(this.config.pollingIntervalMs);
            }
            catch (error) {
                this.state.errors++;
                this.state.lastError = error.message;
                console.error('Indexing loop error:', error);
                await this.sleep(this.config.retryDelayMs);
            }
        }
    }
    async indexNewLedgers() {
        const latestLedger = await this.config.horizonClient.getLatestLedger();
        const latestSequence = BigInt(latestLedger.sequence);
        if (this.state.currentLedger >= latestSequence) {
            return;
        }
        const fromLedger = this.state.currentLedger + 1n;
        const toLedger = latestSequence;
        console.log(`[${this.config.network}] Indexing ledgers ${fromLedger} to ${toLedger}`);
        for (let ledgerSeq = fromLedger; ledgerSeq <= toLedger && !this.stopSignal; ledgerSeq++) {
            try {
                await this.indexLedger(ledgerSeq);
                this.state.currentLedger = ledgerSeq;
                this.state.eventsIndexed++;
            }
            catch (error) {
                console.error(`Failed to index ledger ${ledgerSeq}:`, error);
                this.state.errors++;
                this.state.lastError = error.message;
            }
        }
        if (this.state.currentLedger > this.state.lastProcessedLedger) {
            const cursor = await this.getCursorForLedger(this.state.currentLedger);
            await this.saveCheckpoint(this.state.currentLedger, cursor);
        }
    }
    async indexLedger(ledgerSequence) {
        const ledger = await this.config.horizonClient.getLedger(Number(ledgerSequence));
        const transactionsResponse = await this.config.horizonClient.getTransaction(ledger.hash);
        const operations = await this.config.horizonClient.getOperationsForTransaction(transactionsResponse.hash);
        for (const op of operations) {
            await this.processOperation(op, ledgerSequence, transactionsResponse);
        }
    }
    async processOperation(op, ledgerSequence, transaction) {
        const eventId = (0, shared_1.generateEventId)();
        const eventType = this.classifyOperation(op);
        const status = this.getEventStatus(transaction);
        const eventInput = {
            eventId,
            network: this.config.network,
            eventType,
            ledgerSequence,
            transactionHash: transaction.hash,
            sourceAccount: op.source_account,
            assetCode: op.asset_code,
            assetIssuer: op.asset_issuer,
            eventData: this.buildEventData(op, transaction),
            status,
            rawData: { operation: op, transaction },
        };
        await this.persistEvent(eventInput);
        if (this.eventProcessor) {
            await this.eventProcessor(eventInput);
        }
    }
    classifyOperation(op) {
        switch (op.type) {
            case 'payment':
            case 'path_payment_strict_receive':
            case 'path_payment_strict_send':
                if (op.asset_type === 'native') {
                    return shared_1.EventType.XLM_PAYMENT;
                }
                return shared_1.EventType.ASSET_TRANSFER;
            case 'create_account':
                return shared_1.EventType.ACCOUNT_ACTIVITY;
            case 'change_trust':
                return shared_1.EventType.ASSET_TRANSFER;
            case 'account_merge':
                return shared_1.EventType.ACCOUNT_ACTIVITY;
            case 'manage_data':
                return shared_1.EventType.ACCOUNT_ACTIVITY;
            case 'set_options':
                return shared_1.EventType.ACCOUNT_ACTIVITY;
            case 'invoke_host_function':
                return shared_1.EventType.SOROBAN_CONTRACT_INVOCATION;
            default:
                return shared_1.EventType.ACCOUNT_ACTIVITY;
        }
    }
    getEventStatus(transaction) {
        if (!transaction.successful) {
            return shared_1.EventStatus.FAILED;
        }
        if (transaction.ledger) {
            return shared_1.EventStatus.FINALIZED;
        }
        return shared_1.EventStatus.INCLUDED;
    }
    buildEventData(op, transaction) {
        const baseData = {
            operationType: op.type,
            operationIndex: op.operation_index,
            transactionHash: transaction.hash,
            transactionFee: transaction.fee_charged,
            transactionMemo: transaction.memo,
            transactionMemoType: transaction.memo_type,
        };
        if (op.type === 'payment' || op.type.startsWith('path_payment')) {
            baseData.amount = op.amount;
            baseData.from = op.from;
            baseData.to = op.to;
            baseData.assetType = op.asset_type;
            baseData.assetCode = op.asset_code;
            baseData.assetIssuer = op.asset_issuer;
        }
        else if (op.type === 'create_account') {
            baseData.funder = op.funder;
            baseData.account = op.account;
            baseData.startingBalance = op.starting_balance;
        }
        else if (op.type === 'change_trust') {
            baseData.trustor = op.trustor;
            baseData.assetCode = op.asset_code;
            baseData.assetIssuer = op.asset_issuer;
            baseData.limit = op.limit;
        }
        else if (op.type === 'invoke_host_function') {
            baseData.contractId = op.contract_id;
            baseData.functionName = op.function_name;
        }
        return baseData;
    }
    async persistEvent(event) {
        await this.prisma.indexedEvent.create({
            data: {
                eventId: event.eventId,
                network: event.network,
                eventType: event.eventType,
                ledgerSequence: event.ledgerSequence,
                transactionHash: event.transactionHash,
                sourceAccount: event.sourceAccount,
                assetCode: event.assetCode,
                assetIssuer: event.assetIssuer,
                contractId: event.contractId,
                eventTopic: event.eventTopic,
                eventData: event.eventData,
                status: event.status,
                rawData: event.rawData,
            },
        });
    }
    async getCursorForLedger(ledgerSequence) {
        try {
            const ledger = await this.config.horizonClient.getLedger(Number(ledgerSequence));
            return ledger.paging_token ?? ledger.hash;
        }
        catch {
            return ledgerSequence.toString();
        }
    }
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    async backfill(fromLedger, toLedger) {
        let processed = 0;
        let errors = 0;
        console.log(`[${this.config.network}] Backfilling ledgers ${fromLedger} to ${toLedger}`);
        for (let ledgerSeq = fromLedger; ledgerSeq <= toLedger && !this.stopSignal; ledgerSeq++) {
            try {
                await this.indexLedger(ledgerSeq);
                processed++;
            }
            catch (error) {
                errors++;
                console.error(`Backfill error at ledger ${ledgerSeq}:`, error);
            }
            if (processed % 100 === 0) {
                const cursor = await this.getCursorForLedger(ledgerSeq);
                await this.saveCheckpoint(ledgerSeq, cursor);
            }
        }
        if (processed > 0) {
            const cursor = await this.getCursorForLedger(toLedger);
            await this.saveCheckpoint(toLedger, cursor);
        }
        return { processed, errors };
    }
}
exports.HorizonIndexer = HorizonIndexer;
function createHorizonIndexer(config, prisma) {
    return new HorizonIndexer(config, prisma);
}
//# sourceMappingURL=horizon-indexer.js.map