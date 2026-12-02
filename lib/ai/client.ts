import { apiUrl } from './test-connection';
import { DEEPSEEK_MODELS } from './models';
import type { Message } from './types';

/** Non-streaming structured output; independent of the chat streaming path. */
export async function requestJSON(o: {
  baseUrl: string; apiKey: string; model: string; messages: Message[]; signal?: AbortSignal;
}, request: typeof fetch = fetch): Promise<unknown> {
  if (!o.apiKey.trim()) throw new Error('请先到设置填写 API Key。');
  const deepseek = DEEPSEEK_MODELS.includes(o.model) || o.model.startsWith('deepseek-');
  const response = await request(apiUrl(o.baseUrl, 'chat/completions'), {
    method: 'POST', redirect: 'error', signal: o.signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${o.apiKey.trim()}` },
    body: JSON.stringify({ model: o.model, messages: o.messages, stream: false,
      ...(deepseek ? { response_format: { type: 'json_object' }, thinking: { type: 'disabled' } } : {}),
    }),
  });
  if (!response.ok) throw new Error(`生成失败：HTTP ${response.status}，请检查 AI 设置或稍后重试。`);
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new Error('AI 未返回有效内容。');
  return JSON.parse(content);
}

export async function streamChat(
  o: {
    baseUrl: string;
    apiKey: string;
    model: string;
    thinking?: boolean;
    messages: Message[];
    signal: AbortSignal;
    onDelta: (text: string, reasoning: boolean) => void;
  },
  request: typeof fetch = fetch,
) {
  if (!o.apiKey.trim()) throw new Error('请先到设置填写 API Key。');
  try {
    const response = await request(apiUrl(o.baseUrl, 'chat/completions'), {
      method: 'POST',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${o.apiKey.trim()}` },
      body: JSON.stringify({
        model: o.model,
        messages: o.messages,
        stream: true,
        ...(DEEPSEEK_MODELS.includes(o.model) && o.thinking !== undefined
          ? { thinking: { type: o.thinking ? 'enabled' : 'disabled' } }
          : {}),
      }),
      signal: o.signal,
    });
    if (response.status === 401) throw new Error('401：API Key 无效或已过期，请检查设置。');
    if (response.status === 429) throw new Error('429：请求过于频繁或余额不足，请稍后再试。');
    if (!response.ok) throw new Error(`请求失败：HTTP ${response.status}。`);
    if (!response.body) throw new Error('接口没有返回流。');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let event: string[] = [];
    let done = false;
    function dispatch() {
      const data = event.join('\n');
      event = [];
      if (!data) return;
      if (data === '[DONE]') {
        done = true;
        return;
      }
      const parsed = JSON.parse(data);
      if (parsed.error) throw new Error('服务端返回流错误。');
      const delta = parsed.choices?.[0]?.delta;
      if (typeof delta?.reasoning_content === 'string') o.onDelta(delta.reasoning_content, true);
      if (typeof delta?.content === 'string') o.onDelta(delta.content, false);
    }
    function lines(final = false) {
      let n;
      while ((n = buffer.search(/[\r\n]/)) >= 0 && !done) {
        if (!final && buffer[n] === '\r' && n === buffer.length - 1) break;
        const line = buffer.slice(0, n);
        buffer = buffer.slice(n + (buffer[n] === '\r' && buffer[n + 1] === '\n' ? 2 : 1));
        if (!line) dispatch();
        else if (line.startsWith('data:')) event.push(line.slice(5).replace(/^ /, ''));
      }
      if (final && !done) {
        if (buffer.startsWith('data:')) event.push(buffer.slice(5).trim());
        dispatch();
      }
    }
    try {
      while (!done) {
        const r = await reader.read();
        buffer += decoder.decode(r.value, { stream: !r.done });
        lines(r.done);
        if (r.done) {
          if (!done) throw new Error('响应流提前结束，请重试。');
          break;
        }
      }
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  } catch (e) {
    if (o.signal.aborted) throw new DOMException('已停止', 'AbortError');
    if (e instanceof TypeError) throw new Error('网络或 CORS 错误，请检查地址、网络及跨域设置。');
    throw e;
  }
}
