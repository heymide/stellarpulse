"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IndexerManager = void 0;
exports.createIndexerManager = createIndexerManager;
const horizon_indexer_1 = require("./horizon-indexer");
const soroban_indexer_1 = require("./soroban-indexer");
const stellar_client_1 = require("@stellarpulse/stellar-client");
const stellar_client_2 = require("@stellarpulse/stellar-client");
class IndexerManager {
    prisma;
    horizonIndexers = new Map();
    sorobanIndexers = new Map();
    configs = new Map();
    globalEventProcessor;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async initialize(networks, redisUrl) {
        for (const network of networks) {
            const horizonClient = (0, stellar_client_1.createHorizonClient)(network);
            const sorobanClient = (0, stellar_client_2.createSorobanClient)(network);
            const config = {
                network,
                horizonClient,
                sorobanClient,
                redisUrl,
                batchSize: 100,
                pollingIntervalMs: 5000,
                maxRetries: 3,
                retryDelayMs: 5000,
            };
            this.configs.set(network, config);
            const horizonIndexer = new horizon_indexer_1.HorizonIndexer(config, prisma);
            const sorobanIndexer = new soroban_indexer_1.SorobanIndexer(config, prisma);
            if (this.globalEventProcessor) {
                horizonIndexer.setEventProcessor(this.globalEventProcessor);
                sorobanIndexer.setEventProcessor(this.globalEventProcessor);
            }
            this.horizonIndexers.set(network, horizonIndexer);
            this.sorobanIndexers.set(network, sorobanIndexer);
        }
    }
    setGlobalEventProcessor(processor) {
        this.globalEventProcessor = processor;
        for (const indexer of this.horizonIndexers.values()) {
            indexer.setEventProcessor(processor);
        }
        for (const indexer of this.sorobanIndexers.values()) {
            indexer.setEventProcessor(processor);
        }
    }
    async loadSubscriptions() {
        const subscriptions = await this.prisma.subscription.findMany({
            where: { isActive: true },
            select: {
                id: true,
                eventType: true,
                filters: true,
            },
        });
        const byNetwork = new Map();
        for (const sub of subscriptions) {
            const network = sub.filters.network ?? 'TESTNET';
            if (!byNetwork.has(network)) {
                byNetwork.set(network, []);
            }
            byNetwork.get(network).push({
                id: sub.id,
                eventType: sub.eventType,
                filters: sub.filters,
            });
        }
        for (const [network, subs] of byNetwork) {
            const horizonIndexer = this.horizonIndexers.get(network);
            const sorobanIndexer = this.sorobanIndexers.get(network);
            if (horizonIndexer) {
                horizonIndexer.updateSubscriptions(subs.filter(s => s.eventType !== shared_1.EventType.SOROBAN_CONTRACT_EVENT &&
                    s.eventType !== shared_1.EventType.SOROBAN_CONTRACT_INVOCATION));
            }
            if (sorobanIndexer) {
                sorobanIndexer.updateSubscriptions(subs.filter(s => s.eventType === shared_1.EventType.SOROBAN_CONTRACT_EVENT ||
                    s.eventType === shared_1.EventType.SOROBAN_CONTRACT_INVOCATION));
            }
        }
    }
    async startAll() {
        for (const indexer of this.horizonIndexers.values()) {
            await indexer.start();
        }
        for (const indexer of this.sorobanIndexers.values()) {
            await indexer.start();
        }
    }
    async stopAll() {
        for (const indexer of this.horizonIndexers.values()) {
            await indexer.stop();
        }
        for (const indexer of this.sorobanIndexers.values()) {
            await indexer.stop();
        }
    }
    getHorizonIndexer(network) {
        return this.horizonIndexers.get(network);
    }
    getSorobanIndexer(network) {
        return this.sorobanIndexers.get(network);
    }
    getAllStates() {
        const states = new Map();
        for (const network of this.configs.keys()) {
            const horizon = this.horizonIndexers.get(network);
            const soroban = this.sorobanIndexers.get(network);
            states.set(network, {
                horizon: horizon?.getState() ?? { isRunning: false, currentLedger: 0n, lastProcessedLedger: 0n, eventsIndexed: 0, errors: 0 },
                soroban: soroban?.getState() ?? { isRunning: false, currentLedger: 0n, lastProcessedLedger: 0n, eventsIndexed: 0, errors: 0 },
            });
        }
        return states;
    }
    async backfill(network, fromLedger, toLedger) {
        const horizon = this.horizonIndexers.get(network);
        const soroban = this.sorobanIndexers.get(network);
        const results = { horizon: { processed: 0, errors: 0 }, soroban: { processed: 0, errors: 0 } };
        if (horizon) {
            results.horizon = await horizon.backfill(fromLedger, toLedger);
        }
        if (soroban) {
            results.soroban = await soroban.backfill(fromLedger, toLedger);
        }
        return results;
    }
    async refreshSubscriptions() {
        await this.loadSubscriptions();
    }
}
exports.IndexerManager = IndexerManager;
function createIndexerManager(prisma) {
    return new IndexerManager(prisma);
}
//# sourceMappingURL=indexer-manager.js.map