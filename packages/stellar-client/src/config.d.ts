import { Network } from '@stellarpulse/shared';
export interface StellarNetworkConfig {
    name: Network;
    horizonUrl: string;
    sorobanRpcUrl: string;
    networkPassphrase: string;
    explorerBaseUrl: string;
}
export declare const NETWORK_CONFIGS: Record<Network, StellarNetworkConfig>;
export declare function getNetworkConfig(network: Network): StellarNetworkConfig;
export declare function getExplorerTxUrl(network: Network, txHash: string): string;
export declare function getExplorerAccountUrl(network: Network, account: string): string;
export declare function getExplorerContractUrl(network: Network, contractId: string): string;
//# sourceMappingURL=config.d.ts.map