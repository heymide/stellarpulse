import { Network } from '@stellarpulse/shared';

export interface StellarNetworkConfig {
  name: Network;
  horizonUrl: string;
  sorobanRpcUrl: string;
  networkPassphrase: string;
  explorerBaseUrl: string;
}

export const NETWORK_CONFIGS: Record<Network, StellarNetworkConfig> = {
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

export function getNetworkConfig(network: Network): StellarNetworkConfig {
  return NETWORK_CONFIGS[network];
}

export function getExplorerTxUrl(network: Network, txHash: string): string {
  const config = NETWORK_CONFIGS[network];
  return `${config.explorerBaseUrl}/tx/${txHash}`;
}

export function getExplorerAccountUrl(network: Network, account: string): string {
  const config = NETWORK_CONFIGS[network];
  return `${config.explorerBaseUrl}/account/${account}`;
}

export function getExplorerContractUrl(network: Network, contractId: string): string {
  const config = NETWORK_CONFIGS[network];
  return `${config.explorerBaseUrl}/contract/${contractId}`;
}