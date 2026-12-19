# @chaeco/htils

面向日常项目的 TypeScript 工具集：数据转换、请求、缓存与浏览器工具。

[![npm](https://img.shields.io/npm/v/@chaeco/htils.svg)](https://www.npmjs.com/package/@chaeco/htils)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

[English](./README.en.md) · [安装](#install) · [快速开始](#quick-start) · [模块](#modules) · [HTTP 请求](#http) · [项目主页](https://chaeco.github.io/htils/) · [版本记录](./CHANGELOG.md)

<details open>
<summary><strong>架构 · 从公开入口到运行时</strong></summary>

```mermaid
flowchart LR
    A["应用"] --> B["@chaeco/htils"]
    B --> C["数据、缓存、事件、异步"]
    B --> D["request → Fetch / AbortSignal"]
    B --> E["DOM、剪贴板、文件与浏览器 API"]
    B --> F["crypto → crypto-js"]
```

公共入口打包为一个 CommonJS 文件，并保留 TypeScript 类型及 Node.js ESM 命名导入。模块名便于按职责阅读，不代表子路径入口或无条件按需打包。

</details>

<a id="install"></a>
## 安装

<details open>
<summary>npm 与固定版本的 GitHub 安装</summary>

```bash
npm install @chaeco/htils@0.1.0
```

也可直接选发行标签：

```bash
npm install github:chaeco/htils#v0.1.0
```

请求工具需要 Fetch 和 Abort API（例如 Node.js 18+）。DOM、事件监听、浏览器性能与剪贴板相关操作需要对应的浏览器 API；剪贴板还受安全上下文与浏览器权限限制。crypto-js 是该包唯一的运行时依赖。

</details>

<a id="quick-start"></a>
## 快速开始

<details open>
<summary>把 API 的字段转换为应用内的数据结构</summary>

```ts
import { scformat, array } from '@chaeco/htils'

const rows = scformat.snakeDataToCamel([
  { user_id: 7, display_name: 'Lin' },
  { user_id: 9, display_name: 'Wei' },
])

const byId = array.groupBy(rows, 'userId')
```

命名转换可处理嵌套数组和对象。对外部请求数据仍应显式验证；键名转换不是验证。

</details>

<a id="modules"></a>
## 完整工具列表

<details open>
<summary>按使用场景找公共出口；点击下方示例了解细节</summary>

| 场景 | 公共出口 | 用途与边界 |
| --- | --- | --- |
| 数据处理 | `scformat` · `string` · `array` · `object` · `number` · `date` · `type` · `validate` · `format` · `tree` | 转换对象键名、整理集合、验证和格式化值。 |
| HTTP 与异步 | `request` · `url` · `promise` · `debounceThrottle` | 封装 Fetch、查询参数、并发、重试和防抖。 |
| 缓存、事件与存储 | `Cache` · `EventBus` · `eventBus` · `Storage` · `getLocalStorage` · `getSessionStorage` | 使用 TTL/LRU 缓存、事件总线和存储；Node.js 使用进程内存储。 |
| 浏览器与文件 | `dom` · `cookie` · `TokenManager` · `form` · `FormValidator` · `formRules` · `device` · `clipboard` · `fileHandler` · `file` | DOM、Cookie、剪贴板和需要页面的文件操作只在相应浏览器环境中调用；file 是路径工具。 |
| 诊断与其他工具 | `Logger` · `logger` · `performance_` · `PerformanceMonitor` · `FPSMonitor` · `crypto` · `sensitive` · `id` · `IncrementalId` · `Snowflake` · `createSnowflake` | 提供日志、浏览器性能指标、编码兼容、显示脱敏与 ID。脱敏不是完整的数据访问控制。 |

使用命名导入以便在 Node.js ESM、CommonJS 和 TypeScript 项目之间保持一致。请勿从包的内部路径直接导入实现。

</details>

<a id="http"></a>
## HTTP 请求

<details open>
<summary>重试、取消与从 0.0.x 升级</summary>

| 情况 | 行为 |
| --- | --- |
| `GET` / `HEAD` / `OPTIONS` | 只在网络错误、超时、429 或 5xx 时自动重试。 |
| `POST` / `PATCH` / `PUT` / `DELETE` | 默认只发送一次。需要重试时必须明确开启 `retryUnsafeMethods: true`，并由调用方确认服务端可幂等处理或去重，请求体可重放。 |
| 流式请求体 | 即使显式开启也不会被重放。 |
| `AbortSignal` | 取消同时中止请求和退避等待，并且不触发重试。 |
| `timeout` / `maxRetries` | 超时按单次尝试计，到响应头到达为止（不含读取响应体）。默认最多重试 3 次，不包括首次尝试。 |

```ts
import { request } from '@chaeco/htils'

const controller = new AbortController()
const response = await request.fetchWithRetry(
  '/api/items',
  { signal: controller.signal, maxRetries: 2 },
)
if (!response.ok) throw new Error(`HTTP ${response.status}`)
const items = await response.json()
```

`fetchWithRetry` 返回最终 `Response`，需检查状态；网络错误耗尽重试后抛出。需要基地址、拦截和响应体解析时，使用 `new request.HttpClient(baseUrl)`。其非成功响应会抛错。

</details>

<a id="examples"></a>
## 实用示例

<details>
<summary>TTL / LRU 缓存</summary>

```ts
import { Cache } from '@chaeco/htils'

const cache = new Cache({ ttl: 60_000, maxSize: 100 })
cache.set('item:7', { label: 'Notebook' })
const item = cache.get('item:7')
```

`get` 未命中时返回 null；缓存被删除或清空后，已失效的异步加载不会把旧值写回。

</details>

<details>
<summary>事件订阅与取消</summary>

```ts
import { EventBus } from '@chaeco/htils'

const bus = new EventBus()
const stop = bus.on('item:updated', (id) => {
  console.log(id)
})

bus.emit('item:updated', 7)
stop()
```

`on` 和 `once` 返回取消订阅函数；一次性订阅在调用前移除，嵌套发布不会重复触发。

</details>

<details>
<summary>从扁平列表构建树</summary>

```ts
import { tree } from '@chaeco/htils'

const nodes = tree.listToTree([
  { id: 1, parentId: null, name: 'root' },
  { id: 2, parentId: 1, name: 'leaf' },
])

const path = tree.findPath(nodes, (node) => node.id === 2)
```

</details>

<details>
<summary>防抖、并发与浏览器文件读取</summary>

```ts
import { debounceThrottle, fileHandler, promise } from '@chaeco/htils'

const refresh = debounceThrottle.debounce(() => console.log('refresh'), 250)
refresh()
await promise.sleep(300)

// 仅在有浏览器 File 的调用点使用：
const readText = (file: File) => fileHandler.readFileAsText(file)
```

`promise.concurrency` 的结果按输入顺序返回；剪贴板、DOM 和文件读取请按实际 API 处理调用失败。

</details>

<details>
<summary>文件名、显示脱敏与 ID</summary>

```ts
import { file, sensitive, createSnowflake } from '@chaeco/htils'

const extension = file.getExtension('receipt.pdf')
const label = sensitive.maskEmail('example@example.com')
const ids = createSnowflake(1)
const nextId = ids.nextId()
```

多个工作进程使用 Snowflake 时，按部署分配唯一节点 ID；需要字符串时显式转换。兼容性散列和编码不是密码保护，不用它替代认证或密钥管理。

</details>

<a id="development"></a>
## 开发与发布核对

<details>
<summary>检查类型、测试、发行元数据与打包入口</summary>

```bash
npm ci
npm run type-check
npm test -- --run
npm run build
npm run check:release
npm run check:package
```

打包测试会用真实 tarball 验证 CommonJS 及 Node.js ESM。更多发行信息见版本记录。

</details>

## 许可证

[MIT](./LICENSE) · [Chaeco](https://github.com/chaeco)
