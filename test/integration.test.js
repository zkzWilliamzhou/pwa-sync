/**
 * 集成测试
 * 测试整个pwa-sync系统的工作流
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { PWASync, ConflictMonitor, ConflictResolver, ReportGenerator } from '../src/index.js';

describe('集成测试', () => {
  let pwaSync;

  before(async () => {
    pwaSync = new PWASync({
      dbName: 'test-integration-db'
    });
    await pwaSync.init();
  });

  after(async () => {
    await pwaSync.monitor?.clearConflicts();
  });

  describe('完整工作流', () => {
    it('应完成从检测冲突到生成报告的完整流程', async () => {
      // 步骤1: 模拟用户操作
      const localChange = {
        id: 1,
        name: 'Alice',
        price: 100,
        stock: 50,
        updatedAt: '2026-11-19T10:00:00Z'
      };

      const remoteChange = {
        id: 1,
        name: 'Bob',
        price: 120,
        stock: 30,
        updatedAt: '2026-11-19T10:05:00Z'
      };

      // 步骤2: 检测冲突
      const conflict = await pwaSync.monitor.detectConflict('products', {
        local: localChange,
        remote: remoteChange
      });

      assert.ok(conflict.id);
      assert.strictEqual(conflict.status, 'detected');

      // 步骤3: 获取冲突列表
      const conflicts = pwaSync.getConflicts({ docName: 'products' });
      assert.ok(conflicts.length > 0);

      // 步骤4: 决策冲突
      const mergedData = {
        id: 1,
        name: 'Alice & Bob',
        price: 110,
        stock: 40,
        mergedAt: new Date().toISOString()
      };

      const resolved = await pwaSync.resolve(conflict.id, 'merge', mergedData);
      assert.strictEqual(resolved.status, 'resolved');
      assert.ok(resolved.resolution.mergedData);

      // 步骤5: 生成报告
      const report = await pwaSync.exportReport({
        format: 'json',
        includeResolved: true
      });

      assert.ok(report.summary.total >= 1);
      assert.ok(report.summary.resolved >= 1);

      console.log('✅ 集成测试通过：完整工作流成功');
    });

    it('应正确处理批量冲突', async () => {
      // 添加多个冲突
      await pwaSync.monitor.detectConflict('batch-test', { local: { v: 1 }, remote: { v: 2 } });
      await pwaSync.monitor.detectConflict('batch-test', { local: { v: 1 }, remote: { v: 2 } });
      await pwaSync.monitor.detectConflict('batch-test', { local: { v: 1 }, remote: { v: 2 } });

      // 批量解决
      await pwaSync.resolver.resolveAll({ docName: 'batch-test' }, 'local');

      const conflicts = pwaSync.getConflicts({ docName: 'batch-test' });
      assert.ok(conflicts.every(c => c.status === 'resolved'));
    });

    it('应在不同文档间正确隔离冲突', async () => {
      // 添加冲突到不同文档
      await pwaSync.monitor.detectConflict('doc-a', { local: { v: 1 }, remote: { v: 2 } });
      await pwaSync.monitor.detectConflict('doc-b', { local: { v: 1 }, remote: { v: 2 } });
      await pwaSync.monitor.detectConflict('doc-c', { local: { v: 1 }, remote: { v: 2 } });

      // 仅解决doc-a和doc-b
      await pwaSync.resolver.resolveAll({ docName: 'doc-a' }, 'local');
      await pwaSync.resolver.resolveAll({ docName: 'doc-b' }, 'local');

      // 检查doc-c仍为detected
      const docCConflicts = pwaSync.getConflicts({ docName: 'doc-c' });
      assert.ok(docCConflicts.every(c => c.status === 'detected'));

      const docABConflicts = pwaSync.getConflicts({ docName: 'doc-a' });
      assert.ok(docABConflicts.every(c => c.status === 'resolved'));
    });
  });

  describe('数据一致性', () => {
    it('冲突数据应在内存中正确存储', async () => {
      const conflict = await pwaSync.monitor.detectConflict('consistency-test', {
        local: { id: 1, data: 'local' },
        remote: { id: 1, data: 'remote' }
      });

      // 检查内存中 - 使用 docName 过滤
      const inMemoryConflicts = pwaSync.monitor.getConflicts({ docName: 'consistency-test' });
      assert.strictEqual(inMemoryConflicts.length, 1);

      // 清除后重新加载
      await pwaSync.monitor.clearConflicts();

      // 由于我们是内存Map，清除后应该为空
      // 在真实IndexedDB实现中，这需要额外逻辑
    });
  });

  describe('错误处理', () => {
    it('解析不存在的冲突应抛出明确错误', async () => {
      try {
        await pwaSync.resolve('nonexistent-conflict-id', 'local');
        assert.fail('应该抛出错误');
      } catch (e) {
        assert.ok(e.message.includes('冲突不存在'));
      }
    });

    it('导出报告时应处理空冲突列表', async () => {
      await pwaSync.monitor.clearConflicts();

      const report = await pwaSync.exportReport();
      assert.strictEqual(report.summary.total, 0);
      assert.deepStrictEqual(report.conflicts, []);
    });
  });
});

describe('多状态冲突处理', () => {
  let monitor;
  let resolver;

  before(async () => {
    monitor = new ConflictMonitor({ dbName: 'test-multi-status-db' });
    await monitor.init();
    resolver = new ConflictResolver(monitor);
  });

  after(async () => {
    await monitor.clearConflicts();
  });

  it('应支持冲突状态转换', async () => {
    const conflict = await monitor.detectConflict('status-test', {
      local: { v: 1 },
      remote: { v: 2 }
    });

    // 检查初始状态
    assert.strictEqual(conflict.status, 'detected');

    // 解析后状态变更
    const resolved = await resolver.resolve(conflict.id, 'local');
    assert.strictEqual(resolved.status, 'resolved');
    assert.ok(resolved.resolution.resolvedAt);
  });
});