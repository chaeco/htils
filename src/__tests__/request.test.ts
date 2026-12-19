import { afterEach, describe, expect, it, vi } from 'vitest'
import { request } from '../index'

const url = 'https://example.invalid/fixture'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('request public API', () => {
  it('does not send when the caller has already cancelled', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const controller = new AbortController()
    const reason = new Error('caller cancelled')
    controller.abort(reason)

    await expect(request.fetchWithTimeout(url, { signal: controller.signal })).rejects.toBe(reason)
    await expect(request.fetchWithRetry(url, { signal: controller.signal })).rejects.toBe(reason)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('stops a fetch in flight without retrying or leaking the timeout', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn((_url: string, options: RequestInit) => new Promise<Response>((_, reject) => {
      const signal = options.signal!
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    }))
    vi.stubGlobal('fetch', fetch)
    const controller = new AbortController()
    const reason = new Error('cancelled in flight')
    const operation = request.fetchWithRetry(url, { signal: controller.signal })
    controller.abort(reason)

    await expect(operation).rejects.toBe(reason)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('preserves cancellation when the platform has no AbortSignal.any', async () => {
    const nativeAny = AbortSignal.any
    const property = Object.getOwnPropertyDescriptor(AbortSignal, 'any')
    if (typeof nativeAny === 'function') {
      Object.defineProperty(AbortSignal, 'any', { configurable: true, value: undefined })
    }
    try {
      const fetch = vi.fn((_url: string, options: RequestInit) => new Promise<Response>((_, reject) => {
        const signal = options.signal!
        signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      }))
      vi.stubGlobal('fetch', fetch)
      const controller = new AbortController()
      const reason = new Error('fallback cancelled')
      const operation = request.fetchWithTimeout(url, { signal: controller.signal })
      controller.abort(reason)
      await expect(operation).rejects.toBe(reason)
    } finally {
      if (property) Object.defineProperty(AbortSignal, 'any', property)
    }
  })

  it('stops an in-progress retry delay on caller cancellation', async () => {
    vi.useFakeTimers()
    const started = vi.fn()
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 503 }))
    vi.stubGlobal('fetch', fetch)
    const controller = new AbortController()
    const reason = new Error('cancelled during backoff')
    const operation = request.fetchWithRetry(url, {
      signal: controller.signal,
      delay: 1000,
      onRetry: started,
    })
    await vi.advanceTimersByTimeAsync(0)
    expect(started).toHaveBeenCalledTimes(1)
    controller.abort(reason)

    await expect(operation).rejects.toBe(reason)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('times out an attempt, cleans its timer and can retry a read', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn((_url: string, options: RequestInit) => new Promise<Response>((_, reject) => {
      const signal = options.signal!
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })).mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockImplementationOnce((_url: string, options: RequestInit) => new Promise<Response>((_, reject) => {
        const signal = options.signal!
        signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      })).mockResolvedValueOnce(new Response())
    vi.stubGlobal('fetch', fetch)
    const onRetry = vi.fn()
    const operation = request.fetchWithRetry(url, { delay: 0, timeout: 5, onRetry })
    await vi.advanceTimersByTimeAsync(20)

    expect((await operation).status).toBe(200)
    expect(fetch).toHaveBeenCalledTimes(3)
    expect(onRetry.mock.calls[1][1].name).toBe('TimeoutError')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not repeat a write unless the caller explicitly opts in', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response('fixture'))
    vi.stubGlobal('fetch', fetch)
    const client = new request.HttpClient()

    await expect(client.post(url, { id: 1 })).rejects.toThrow('HTTP 503')
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(await client.post(url, { id: 2 }, {
      retryUnsafeMethods: true,
      delay: 0,
      headers: { 'Idempotency-Key': 'fixture' },
    })).toBe('fixture')
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('never replays a streaming body even with write retries enabled', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 503 }))
    vi.stubGlobal('fetch', fetch)
    const response = await request.fetchWithRetry(url, {
      method: 'POST',
      retryUnsafeMethods: true,
      body: new ReadableStream(),
    })
    expect(response.status).toBe(503)
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
