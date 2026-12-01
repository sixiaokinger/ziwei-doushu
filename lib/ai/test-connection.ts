export function apiUrl(baseUrl: string, path: string): string {
  const url = new URL(baseUrl.trim());
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error('Base URL 必须是不含凭据、查询或片段的 HTTP(S) 地址。');
  return url.href.replace(/\/+$/, '') + '/' + path.replace(/^\/+/, '');
}
// Only called by the explicit test button. Never retry or follow redirects with a Key.
export async function testConnection(
  baseUrl: string,
  apiKey: string,
  request: typeof fetch = fetch,
): Promise<string> {
  if (!apiKey.trim()) throw new Error('请先填写 API Key。');
  const url = apiUrl(baseUrl, 'models');
  try {
    const response = await request(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey.trim()}` },
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    if (response.status === 401) throw new Error('401：API Key 无效或已过期。');
    if (!response.ok) throw new Error(`连接失败：HTTP ${response.status}。`);
    return '连接成功';
  } catch (e) {
    if (e instanceof TypeError)
      throw new Error('网络或 CORS 错误，请检查地址、网络及服务端跨域设置。');
    if (e instanceof DOMException && ['TimeoutError', 'AbortError'].includes(e.name))
      throw new Error('连接超时，请重试。');
    throw e;
  }
}
