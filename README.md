# pwa-sync: PWA离线冲突可视化调试器

**为PWA离线场景提供冲突可视化查看、生成冲突报告、支持手动决策冲突的开发者工具**

## 项目定位

pwa-sync 不是同步引擎，而是「冲突调试+可视化」工作台。

在 PWA 离线工作时，IndexedDB + Background Sync 会产生数据冲突。传统CRDT库(Yjs, Automerge, RxDB)都采用"自动合并"策略，冲突发生时开发者**看不到、听不到、摸不着**。当数据被错误合并丢失时，几乎无从追溯。

pwa-sync 则**暴露冲突**，让开发者在冲突面板中看到：
- 哪些记录发生了冲突
- 冲突的具体内容差异
- 冲突产生的时间线和原因
- 手动选择保留哪一方

## 核心问题

### 1. 冲突隐藏
Yjs/Automerge 自动解决冲突，数据被静默丢弃

### 2. 可视化缺失
开发者无法在浏览器中直观查看冲突详情

### 3. 决策模糊
冲突产生后无人决策，数据错误合并

### 4. 审计困难
生产环境冲突无法追踪和复盘

## 解决方案

### 1. 冲突暴露
监听IndexedDB写入，检测到冲突时暂停自动合并，暴露给开发者查看

### 2. 可视化面板
浏览器开发者工具集成面板，展示冲突列表、差异对比、时间线

### 3. 手动决策
提供UI交互，用户选择保留本地/服务器版本，或自定义合并

### 4. 报告生成
导出JSON/HTML冲突报告，支持审计和复盘

## 差异化

| 特性 | pwa-sync | Yjs | Automerge | RxDB |
|------|----------|-----|-----------|------|
| **冲突暴露** | ✅ 实时可视化 | ❌ 自动合并 | ❌ 自动合并 | ❌ 依赖外部 |
| **手动决策** | ✅ 支持 | ❌ 无UI | ❌ 无UI | ❌ 无UI |
| **冲突报告** | ✅ 导出功能 | ❌ 无 | ❌ 无 | ❌ 无 |
| **开发者体验** | ✅ Chrome DevTools集成 | ❌ 命令行调试 | ❌ 命令行调试 | ❌ 调试困难 |
| **Bundle体积** | <20KB | 15KB | 300KB(WASM) | 150KB+ |

## 技术方案

### 架构
```
┌─────────────────┐
│  Service Worker │
│  (Background Sync) │
└─────────────────┘
         │
         ▼
┌─────────────────┐
│   冲突检测引擎  │ ← 依赖 yjs/automerge 解析CRDT
│ (Conflict Engine)│
└─────────────────┘
         │
         ▼
┌─────────────────┐
│ 可视化面板      │ ← Chrome DevTools Panel
│ (DevTools Panel)│
└─────────────────┘
         │
         ▼
┌─────────────────┐
│ 手动决策器      │
│ (Conflict Resolver)│
└─────────────────┘
         │
         ▼
┌─────────────────┐
│ 冲突报告生成器  │
│ (Report Generator)│
└─────────────────┘
```

### 核心模块

1. **ConflictMonitor**：监控IndexedDB变更，检测冲突
2. **ConflictViewer**：Chrome DevTools面板，可视化冲突
3. **ConflictResolver**：提供手动决策UI
4. **ReportGenerator**：导出冲突报告

## 使用示例

### 1. 安装
```bash
npm install @pwa-sync/core @pwa-sync/devtools
```

### 2. 初始化
```javascript
import { ConflictMonitor } from '@pwa-sync/core';

const monitor = new ConflictMonitor({
  dbName: 'my-app',
  // 当检测到冲突时暂停自动合并
  onConflict: (conflicts) => {
    console.log('检测到冲突:', conflicts);
  }
});

await monitor.init();
```

### 3. 在DevTools中查看冲突
打开Chrome DevTools → 找到"PWA Sync Conflicts"面板

### 4. 手动决策
```javascript
import { ConflictResolver } from '@pwa-sync/core';

// 选择保留哪一方
await ConflictResolver.resolve(conflictId, 'local');
// 或选择合并
await ConflictResolver.resolve(conflictId, 'merge', { ...merged });
```

### 5. 导出报告
```javascript
import { ReportGenerator } from '@pwa-sync/core';

const report = await ReportGenerator.export({
  format: 'json', // 或 'html'
  timeRange: { start: '2026-01-01', end: '2026-11-19' }
});
```

## 开发者使用场景

1. **本地开发**：查看本地离线冲突，调试业务逻辑
2. **生产监控**：收集冲突报告，分析数据一致性问题
3. **用户支持**：提供冲突报告帮助用户解决数据问题
4. **审计合规**：满足数据变更可追溯需求

## 与Yjs/Automerge的关系

pwa-sync 不替代Yjs/Automerge，而是**辅助**它们：
- 使用Yjs/Automerge处理CRDT合并
- 自行包装一层冲突暴露机制
- 提供开发者友好的可视化界面

## 许可证

MIT