export function normalizeApiBase(baseUrl: unknown): string;
export function wascoApiFetch(baseUrl: string, accessToken: string, path: string, init?: RequestInit): Promise<Response>;
export function wascoApiJson<T=any>(baseUrl: string, accessToken: string, path: string, init?: RequestInit): Promise<T>;
