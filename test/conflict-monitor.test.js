/**
 * ConflictMonitor 测试
 * 验证冲突监控引擎的核心功能
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { ConflictMonitor } from '../src/index.js';

describe('ConflictMonitor', () => {
  let monitor;

  before(async () => {
    monitor = new ConflictMonitor({
      dbName: 'test-pwa-sync-db',
      onConflict: () => {}
    });
    await monitor.init();
  });

  after(async () => {
    await monitor.clearConflicts();
  });

  it('应初始化成功', () => {
    assert.ok(monitor);
    assert.strictEqual(monitor.dbName, 'test-pwa-sync-db');
    assert.ok(monitor.conflicts instanceof Map);
    assert.strictEqual(monitor.conflicts.size, 0);
  });

  it('应检测到冲突并存储', async () => {
    const change = {
      local: { id: 1, name: 'Alice', version: 1 },
      remote: { id: 1, name: 'Bob', version: 2 }
    };

    const conflict = await monitor.detectConflict('users', change);

    assert.ok(conflict);
    assert.ok(conflict.id);
    assert.strictEqual(conflict.docName, 'users');
    assert.deepStrictEqual(conflict.localChange, change.local);
    assert.deepStrictEqual(conflict.remoteChange, change.remote);
    assert.strictEqual(conflict.status, 'detected');
    assert.ok(conflict.detectedAt);
  });

  it('应能够过滤冲突列表', async () => {
    // 添加多个冲突
    await monitor.detectConflict('users', { local: { v: 1 }, remote: { v: 2 } });
    await monitor.detectConflict('orders', { local: { v: 1 }, remote: { v: 2 } });

    const allConflicts = monitor.getConflicts();
    const usersConflicts = monitor.getConflicts({ docName: 'users' });
    const detectedConflicts = monitor.getConflicts({ status: 'detected' });

    assert.strictEqual(allConflicts.length, 3); // 包含之前的那个
    assert.ok(usersConflicts.every(c => c.docName === 'users'));
    assert.ok(detectedConflicts.every(c => c.status === 'detected'));
  });

  it('应能够清除所有冲突', async () => {
    await monitor.clearConflicts();
    assert.strictEqual(monitor.conflicts.size, 0);
  });
});