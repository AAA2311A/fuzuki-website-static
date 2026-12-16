import createClient from 'openapi-fetch';
import type { paths, components } from '@fuzuki/api-client/public';
import { localRequest } from './local-request';

export const publicApi = createClient<paths>({
  baseUrl: 'https://fuzuki.cn/api/v1',
  fetch: localRequest
});

export type ApiError = components['schemas']['ApiError'];
export function apiMessage(error: ApiError | undefined): string {
  return error ? error.message : '服务暂时不可用，请稍后重试。';
}
