import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

class ApiClient {
  private client: AxiosInstance;
  private token: string | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: API_URL,
      headers: { 'Content-Type': 'application/json' },
      timeout: 30000,
    });

    this.client.interceptors.request.use((config: InternalAxiosRequestConfig) => {
      if (this.token) {
        config.headers.Authorization = `Bearer ${this.token}`;
      }
      return config;
    });

    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError) => {
        if (error.response?.status === 401) {
          this.clearToken();
          if (typeof window !== 'undefined') {
            window.location.href = '/login';
          }
        }
        return Promise.reject(error);
      }
    );
  }

  setToken(token: string | null): void {
    this.token = token;
    if (typeof window !== 'undefined') {
      if (token) {
        localStorage.setItem('auth_token', token);
      } else {
        localStorage.removeItem('auth_token');
      }
    }
  }

  getToken(): string | null {
    if (!this.token && typeof window !== 'undefined') {
      this.token = localStorage.getItem('auth_token');
    }
    return this.token;
  }

  clearToken(): void {
    this.token = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('auth_token');
    }
  }

  isAuthenticated(): boolean {
    return !!this.getToken();
  }

  async register(email: string, password: string, name?: string) {
    const response = await this.client.post('/auth/register', { email, password, name });
    if (response.data.data?.token) {
      this.setToken(response.data.data.token);
    }
    return response.data;
  }

  async login(email: string, password: string) {
    const response = await this.client.post('/auth/login', { email, password });
    if (response.data.data?.token) {
      this.setToken(response.data.data.token);
    }
    return response.data;
  }

  async getMe() {
    const response = await this.client.get('/auth/me');
    return response.data;
  }

  logout() {
    this.clearToken();
  }

  // Applications
  async getApplications(page = 1, limit = 20) {
    const response = await this.client.get('/apps', { params: { page, limit } });
    return response.data;
  }

  async getApplication(id: string) {
    const response = await this.client.get(`/apps/${id}`);
    return response.data;
  }

  async createApplication(data: { name: string; description?: string; environment?: string }) {
    const response = await this.client.post('/apps', data);
    return response.data;
  }

  async updateApplication(id: string, data: { name?: string; description?: string; environment?: string }) {
    const response = await this.client.patch(`/apps/${id}`, data);
    return response.data;
  }

  async deleteApplication(id: string) {
    const response = await this.client.delete(`/apps/${id}`);
    return response.data;
  }

  // API Keys
  async getApiKeys(appId: string) {
    const response = await this.client.get(`/apps/${appId}/keys`);
    return response.data;
  }

  async createApiKey(appId: string, data: { name: string; expiresAt?: string }) {
    const response = await this.client.post(`/apps/${appId}/keys`, data);
    return response.data;
  }

  async deleteApiKey(appId: string, keyId: string) {
    const response = await this.client.delete(`/apps/${appId}/keys/${keyId}`);
    return response.data;
  }

  async rotateApiKey(appId: string, keyId: string) {
    const response = await this.client.post(`/apps/${appId}/keys/${keyId}/rotate`);
    return response.data;
  }

  // Subscriptions
  async getSubscriptions(page = 1, limit = 20) {
    const response = await this.client.get('/subscriptions', { params: { page, limit } });
    return response.data;
  }

  async getSubscription(id: string) {
    const response = await this.client.get(`/subscriptions/${id}`);
    return response.data;
  }

  async createSubscription(data: {
    name: string;
    description?: string;
    network: string;
    eventType: string;
    filters: Record<string, any>;
    webhookUrl: string;
    webhookSecret?: string;
    retryPolicy?: Record<string, any>;
  }) {
    const response = await this.client.post('/subscriptions', data);
    return response.data;
  }

  async updateSubscription(id: string, data: {
    name?: string;
    description?: string;
    filters?: Record<string, any>;
    webhookUrl?: string;
    webhookSecret?: string;
    retryPolicy?: Record<string, any>;
    isActive?: boolean;
  }) {
    const response = await this.client.patch(`/subscriptions/${id}`, data);
    return response.data;
  }

  async deleteSubscription(id: string) {
    const response = await this.client.delete(`/subscriptions/${id}`);
    return response.data;
  }

  async activateSubscription(id: string) {
    const response = await this.client.post(`/subscriptions/${id}/activate`);
    return response.data;
  }

  async deactivateSubscription(id: string) {
    const response = await this.client.post(`/subscriptions/${id}/deactivate`);
    return response.data;
  }

  // Events
  async getEvents(params: {
    page?: number;
    limit?: number;
    network?: string;
    eventType?: string;
    account?: string;
    assetCode?: string;
    contractId?: string;
    status?: string;
    fromLedger?: string;
    toLedger?: string;
    fromDate?: string;
    toDate?: string;
  }) {
    const response = await this.client.get('/events', { params });
    return response.data;
  }

  async getEvent(id: string) {
    const response = await this.client.get(`/events/${id}`);
    return response.data;
  }

  async getEventStats(params?: { network?: string; fromDate?: string; toDate?: string }) {
    const response = await this.client.get('/events/stats/summary', { params });
    return response.data;
  }

  // Deliveries
  async getDeliveries(params: {
    page?: number;
    limit?: number;
    subscriptionId?: string;
    status?: string;
    fromDate?: string;
    toDate?: string;
  }) {
    const response = await this.client.get('/deliveries', { params });
    return response.data;
  }

  async getDelivery(id: string) {
    const response = await this.client.get(`/deliveries/${id}`);
    return response.data;
  }

  async retryDelivery(id: string) {
    const response = await this.client.post(`/deliveries/${id}/retry`);
    return response.data;
  }

  async getDeliveryStats(params?: { fromDate?: string; toDate?: string }) {
    const response = await this.client.get('/deliveries/stats/summary', { params });
    return response.data;
  }

  // Health
  async getHealth() {
    const response = await this.client.get('/health');
    return response.data;
  }

  async getStellarHealth() {
    const response = await this.client.get('/health/stellar');
    return response.data;
  }

  async getWorkerHealth() {
    const response = await this.client.get('/health/workers');
    return response.data;
  }
}

export const api = new ApiClient();