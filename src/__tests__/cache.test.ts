import { describe, it, expect } from 'vitest'
import Cache from '../cache'

describe('cache - 缓存工具', () => {
  it('set/get - 设置和获取缓存', () => {
    const cache = new Cache()
    cache.set('key1', 'value1')
    expect(cache.get('key1')).toBe('value1')
    expect(cache.get('nonexistent')).toBe(null)
  })

  it('set with ttl - 设置带过期时间的缓存', async () => {
    const cache = new Cache()
    cache.set('key', 'value', 50)
    expect(cache.get('key')).toBe('value')

    await new Promise((resolve) => setTimeout(resolve, 60))
    expect(cache.get('key')).toBe(null)
  })

  it('has - 检查缓存是否存在', () => {
    const cache = new Cache()
    cache.set('key', 'value')
    expect(cache.has('key')).toBe(true)
    expect(cache.has('nonexistent')).toBe(false)
  })

  it('delete - 删除缓存', () => {
    const cache = new Cache()
    cache.set('key', 'value')
    expect(cache.has('key')).toBe(true)
    cache.delete('key')
    expect(cache.has('key')).toBe(false)
  })

  it('clear - 清空所有缓存', () => {
    const cache = new Cache()
    cache.set('key1', 'value1')
    cache.set('key2', 'value2')
    cache.clear()
    expect(cache.get('key1')).toBe(null)
    expect(cache.get('key2')).toBe(null)
  })

  it('size - 获取缓存大小', () => {
    const cache = new Cache()
    expect(cache.size()).toBe(0)
    cache.set('key1', 'value1')
    cache.set('key2', 'value2')
    expect(cache.size()).toBe(2)
  })

  it('keys - 获取所有键', () => {
    const cache = new Cache()
    cache.set('key1', 'value1')
    cache.set('key2', 'value2')
    const keys = cache.keys()
    expect(keys).toContain('key1')
    expect(keys).toContain('key2')
  })

  it('values - 获取所有值', () => {
    const cache = new Cache()
    cache.set('key1', 'value1')
    cache.set('key2', 'value2')
    const values = cache.values()
    expect(values).toContain('value1')
    expect(values).toContain('value2')
  })

  it('clear invalidates pending loads without disturbing the next generation', async () => {
    const cache = new Cache<string>()
    let finishOld: (value: string) => void = () => {}
    const old = cache.getOrSet('key', () => new Promise(resolve => { finishOld = resolve }))
    const skipped = () => { throw new Error('same generation should reuse the in-flight work') }
    expect(cache.getOrSet('key', skipped)).toBe(old)
    cache.clear()

    await expect(cache.getOrSet('key', () => Promise.resolve('new'))).resolves.toBe('new')
    finishOld('stale')
    await expect(old).resolves.toBe('stale')
    expect(cache.get('key')).toBe('new')
  })

  it('a rejected load does not poison later attempts', async () => {
    const cache = new Cache<string>()
    await expect(cache.getOrSet('key', () => Promise.reject(new Error('fixture')))).rejects.toThrow('fixture')
    expect(cache.getOrSet('key', () => 'retry')).toBe('retry')
  })

  it('counts cache reads consistently, including cached null', () => {
    const cache = new Cache<string | null>()
    cache.set('nullable', null)
    expect(cache.get('unavailable')).toBeNull()
    expect(cache.has('nullable')).toBe(true)
    expect(cache.getOrSet('nullable', () => { throw new Error('cached null is a hit') })).toBeNull()
    expect(cache.getStats()).toMatchObject({ hits: 1, misses: 1 })
  })
})
