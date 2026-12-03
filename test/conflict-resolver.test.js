/**
 * ConflictResolver 测试
 * 验证冲突解析器的手动决策功能
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { ConflictMonitor, ConflictResolver } from '../src/index.js';

describe('ConflictResolver', () => {
  let monitor;
  let resolver;

  before(async () => {
    monitor = new ConflictMonitor({
      dbName: 'test-resolver-db',
      onConflict: () => {},
      onResolve: () => {}
    });
    await monitor.init();
    resolver = new ConflictResolver(monitor);
  });

  after(async () => {
    await monitor.clearConflicts();
  });

  it('应能解析冲突为local', async () => {
    const change = {
      local: { id: 1, name: 'Alice', value: 100 },
      remote: { id: 1, name: 'Bob', value: 200 }
    };

    const conflict = await monitor.detectConflict('users', change);
    const resolved = await resolver.resolve(conflict.id, 'local');

    assert.strictEqual(resolved.status, 'resolved');
    assert.strictEqual(resolved.resolution.resolution, 'local');
    assert.ok(resolved.resolution.resolvedAt);
  });

  it('应能解析冲突为remote', async () => {
    const change = {
      local: { id: 2, name: 'Charlie', value: 300 },
      remote: { id: 2, name: 'Diana', value: 400 }
    };

    const conflict = await monitor.detectConflict('products', change);
    const resolved = await resolver.resolve(conflict.id, 'remote');

    assert.strictEqual(resolved.status, 'resolved');
    assert.strictEqual(resolved.resolution.resolution, 'remote');
    assert.ok(resolved.resolution.resolvedAt);
  });

  it('应能解析冲突为merge', async () => {
    const change = {
      local: { id: 3, name: 'Eve', price: 100, stock: 50 },
      remote: { id: 3, name: 'Eva', price: 120, stock: 30 }
    };

    const conflict = await monitor.detectConflict('inventory', change);
    const mergedData = { id: 3, name: 'Eve/Eva', price: 110, stock: 40 };

    const resolved = await resolver.resolve(conflict.id, 'merge', mergedData);

    assert.strictEqual(resolved.status, 'resolved');
    assert.strictEqual(resolved.resolution.resolution, 'merge');
    assert.deepStrictEqual(resolved.resolution.mergedData, mergedData);
    assert.ok(resolved.resolution.resolvedAt);
  });

  it('解析不存在的冲突ID应抛出错误', async () => {
    try {
      await resolver.resolve('nonexistent-id', 'local');
      assert.fail('应该抛出错误');
    } catch (e) {
      assert.ok(e.message.includes('冲突不存在'));
    }
  });

  it('应能批量解析冲突', async () => {
    // 添加多个待解决冲突
    await monitor.detectConflict('orders', { local: { v: 1 }, remote: { v: 2 } });
    await monitor.detectConflict('orders', { local: { v: 1 }, remote: { v: 2 } });

    const results = await resolver.resolveAll({ docName: 'orders' }, 'local');

    assert.ok(results.every(r => r.success));
    assert.strictEqual(results.length, 2);
  });
});