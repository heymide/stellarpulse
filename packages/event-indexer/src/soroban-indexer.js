"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SorobanIndexer = void 0;
exports.createSorobanIndexer = createSorobanIndexer;
const shared_1 = require("@stellarpulse/shared");
class SorobanIndexer {
    config;
    prisma;
    state;
    subscriptions = new Map();
    eventProcessor;
    stopSignal = false;
    contractFilters = new Map();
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
        this.contractFilters.clear();
        for (const sub of subscriptions) {
            this.subscriptions.set(sub.id, sub);
            if (sub.filters.contractId) {
                this.contractFilters.set(sub.filters.contractId, {
                    topics: sub.filters.eventTopic ? [sub.filters.eventTopic] : undefined,
                });
            }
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
            console.error('Soroban indexer error:', error);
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
        if (checkpoint && checkpoint.source === 'soroban-rpc') {
            this.state.currentLedger = checkpoint.ledgerSequence;
            this.state.lastProcessedLedger = checkpoint.ledgerSequence;
        }
        else {
            const latestLedger = await this.config.sorobanClient.getLatestLedger();
            this.state.currentLedger = BigInt(latestLedger);
            this.state.lastProcessedLedger = this.state.currentLedger;
        }
    }
    async saveCheckpoint(ledgerSequence, cursor) {
        await this.prisma.ledgerCheckpoint.upsert({
            where: { network: this.config.network },
            update: {
                cursor,
                ledgerSequence,
                source: 'soroban-rpc',
            },
            create: {
                network: this.config.network,
                cursor,
                ledgerSequence,
                source: 'soroban-rpc',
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
                console.error('Soroban indexing loop error:', error);
                await this.sleep(this.config.retryDelayMs);
            }
        }
    }
    async indexNewLedgers() {
        const latestLedger = await this.config.sorobanClient.getLatestLedger();
        const latestSequence = BigInt(latestLedger);
        if (this.state.currentLedger >= latestSequence) {
            return;
        }
        const fromLedger = this.state.currentLedger + 1n;
        const toLedger = latestSequence;
        console.log(`[${this.config.network}] Soroban indexing ledgers ${fromLedger} to ${toLedger}`);
        const contractIds = Array.from(this.contractFilters.keys());
        if (contractIds.length === 0) {
            this.state.currentLedger = latestSequence;
            await this.saveCheckpoint(latestSequence, latestSequence.toString());
            return;
        }
        for (let ledgerSeq = fromLedger; ledgerSeq <= toLedger && !this.stopSignal; ledgerSeq++) {
            try {
                await this.indexLedger(ledgerSeq, contractIds);
                this.state.currentLedger = ledgerSeq;
            }
            catch (error) {
                console.error(`Failed to index Soroban ledger ${ledgerSeq}:`, error);
                this.state.errors++;
                this.state.lastError = error.message;
            }
        }
        if (this.state.currentLedger > this.state.lastProcessedLedger) {
            await this.saveCheckpoint(this.state.currentLedger, this.state.currentLedger.toString());
        }
    }
    async indexLedger(ledgerSequence, contractIds) {
        for (const contractId of contractIds) {
            const filter = this.contractFilters.get(contractId);
            try {
                const events = await this.config.sorobanClient.getEvents({
                    contractId,
                    filter: filter?.topics ? { topics: filter.topics } : undefined,
                    startLedger: Number(ledgerSequence),
                    endLedger: Number(ledgerSequence),
                    limit: 1000,
                });
                for (const event of events.events) {
                    await this.processContractEvent(event, ledgerSequence);
                }
            }
            catch (error) {
                console.error(`Error fetching events for contract ${contractId} at ledger ${ledgerSequence}:`, error);
            }
        }
    }
    async processContractEvent(event, ledgerSequence) {
        const eventId = (0, shared_1.generateEventId)();
        const parsed = this.config.sorobanClient.parseContractEvent(event);
        const eventInput = {
            eventId,
            network: this.config.network,
            eventType: shared_1.EventType.SOROBAN_CONTRACT_EVENT,
            ledgerSequence,
            transactionHash: parsed.txHash,
            contractId: parsed.contractId,
            eventTopic: parsed.topic,
            eventData: {
                topic: parsed.topic,
                value: parsed.value,
                contractId: parsed.contractId,
            },
            status: shared_1.EventStatus.FINALIZED,
            rawData: {
                contractId: event.contractId,
                topic: event.topic.toXDR('base64'),
                value: event.value.toXDR('base64'),
                ledger: event.ledger,
                txHash: event.txHash,
            },
        };
        await this.persistEvent(eventInput);
        if (this.eventProcessor) {
            await this.eventProcessor(eventInput);
        }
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
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    async backfill(fromLedger, toLedger) {
        let processed = 0;
        let errors = 0;
        const contractIds = Array.from(this.contractFilters.keys());
        console.log(`[${this.config.network}] Soroban backfilling ledgers ${fromLedger} to ${toLedger}`);
        for (let ledgerSeq = fromLedger; ledgerSeq <= toLedger && !this.stopSignal; ledgerSeq++) {
            try {
                await this.indexLedger(ledgerSeq, contractIds);
                processed++;
            }
            catch (error) {
                errors++;
                console.error(`Soroban backfill error at ledger ${ledgerSeq}:`, error);
            }
            if (processed % 100 === 0) {
                await this.saveCheckpoint(ledgerSeq, ledgerSeq.toString());
            }
        }
        if (processed > 0) {
            await this.saveCheckpoint(toLedger, toLedger.toString());
        }
        return { processed, errors };
    }
}
exports.SorobanIndexer = SorobanIndexer;
function createSorobanIndexer(config, prisma) {
    return new SorobanIndexer(config, prisma);
}
//# sourceMappingURL=soroban-indexer.js.map