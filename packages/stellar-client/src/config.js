"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NETWORK_CONFIGS = void 0;
exports.getNetworkConfig = getNetworkConfig;
exports.getExplorerTxUrl = getExplorerTxUrl;
exports.getExplorerAccountUrl = getExplorerAccountUrl;
exports.getExplorerContractUrl = getExplorerContractUrl;
exports.NETWORK_CONFIGS = {
    TESTNET: {
        name: 'TESTNET',
        horizonUrl: 'https://horizon-testnet.stellar.org',
        sorobanRpcUrl: 'https://soroban-testnet.stellar.org:443',
        networkPassphrase: 'Test SDF Network ; September 2015',
        explorerBaseUrl: 'https://stellar.expert/explorer/testnet',
    },
    MAINNET: {
        name: 'MAINNET',
        horizonUrl: 'https://horizon.stellar.org',
        sorobanRpcUrl: 'https://soroban-mainnet.stellar.org:443',
        networkPassphrase: 'Public Global Stellar Network ; September 2015',
        explorerBaseUrl: 'https://stellar.expert/explorer/public',
    },
    FUTURENET: {
        name: 'FUTURENET',
        horizonUrl: 'https://horizon-futurenet.stellar.org',
        sorobanRpcUrl: 'https://rpc-futurenet.stellar.org:443',
        networkPassphrase: 'Test SDF Future Network ; October 2022',
        explorerBaseUrl: 'https://stellar.expert/explorer/futurenet',
    },
};
function getNetworkConfig(network) {
    return exports.NETWORK_CONFIGS[network];
}
function getExplorerTxUrl(network, txHash) {
    const config = exports.NETWORK_CONFIGS[network];
    return `${config.explorerBaseUrl}/tx/${txHash}`;
}
function getExplorerAccountUrl(network, account) {
    const config = exports.NETWORK_CONFIGS[network];
    return `${config.explorerBaseUrl}/account/${account}`;
}
function getExplorerContractUrl(network, contractId) {
    const config = exports.NETWORK_CONFIGS[network];
    return `${config.explorerBaseUrl}/contract/${contractId}`;
}
//# sourceMappingURL=config.js.map