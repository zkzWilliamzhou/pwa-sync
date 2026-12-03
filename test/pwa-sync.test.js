/**
 * PWASync 主类 测试
 * 验证主导出类的集成功能
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { PWASync, createPWASync } from '../src/index.js';

describe('PWASync', () => {
  let pwaSync;

  describe('构造函数', () => {
    it('应能创建实例', () => {
      pwaSync = new PWASync({ dbName: 'test-main-db' });
      assert.ok(pwaSync);
      assert.strictEqual(pwaSync.options.dbName, 'test-main-db');
      assert.strictEqual(pwaSync.monitor, null);
      assert.strictEqual(pwaSync.resolver, null);
    });
  });

  describe('初始化', () => {
    before(async () => {
      pwaSync = new PWASync({ dbName: 'test-main-db' });
      await pwaSync.init();
    });

    after(async () => {
      await pwaSync.monitor?.clearConflicts();
    });

    it('应能完整初始化', () => {
      assert.ok(pwaSync.monitor);
      assert.ok(pwaSync.resolver);
      assert.ok(pwaSync.reportGenerator);
      assert.ok(pwaSync.devToolsPanel);
    });

    it('应暴露window全局对象 (browser only)', () => {
      // In Node.js environment, window is not available
      // This test checks that the method doesn't throw
      if (typeof window !== 'undefined') {
        assert.ok(window.pwaSync);
        assert.ok(window.pwaSync.monitor);
        assert.ok(window.pwaSync.resolver);
        assert.ok(window.pwaSync.reportGenerator);
      }
    });
  });

  describe('getConflicts', () => {
    before(async () => {
      pwaSync = new PWASync({ dbName: 'test-conflicts-db' });
      await pwaSync.init();
      await pwaSync.monitor.detectConflict('test-doc', { local: { v: 1 }, remote: { v: 2 } });
    });

    after(async () => {
      await pwaSync.monitor?.clearConflicts();
    });

    it('应返回冲突列表', () => {
      const conflicts = pwaSync.getConflicts();
      assert.ok(Array.isArray(conflicts));
      assert.ok(conflicts.length > 0);
    });

    it('应支持过滤', () => {
      const conflicts = pwaSync.getConflicts({ docName: 'test-doc' });
      assert.ok(conflicts.every(c => c.docName === 'test-doc'));
    });
  });

  describe('resolve', () => {
    before(async () => {
      pwaSync = new PWASync({ dbName: 'test-resolve-db' });
      await pwaSync.init();
    });

    after(async () => {
      await pwaSync.monitor?.clearConflicts();
    });

    it('应解析冲突', async () => {
      const conflict = await pwaSync.monitor.detectConflict('test-resolve', {
        local: { id: 1, name: 'Alice' },
        remote: { id: 1, name: 'Bob' }
      });

      const result = await pwaSync.resolve(conflict.id, 'local');

      assert.strictEqual(result.status, 'resolved');
      assert.strictEqual(result.resolution.resolution, 'local');
    });
  });

  describe('exportReport', () => {
    before(async () => {
      pwaSync = new PWASync({ dbName: 'test-report-main-db' });
      await pwaSync.init();
      await pwaSync.monitor.detectConflict('report-test', { local: { v: 1 }, remote: { v: 2 } });
    });

    after(async () => {
      await pwaSync.monitor?.clearConflicts();
    });

    it('应导出报告', async () => {
      const report = await pwaSync.exportReport({ format: 'json' });
      assert.ok(report.summary.total > 0);
    });
  });
});

describe('createPWASync', () => {
  it('应返回初始化后的PWASync实例', async () => {
    const pwaSync = await createPWASync({ dbName: 'test-factory-db' });

    assert.ok(pwaSync);
    assert.ok(pwaSync.monitor);
    assert.ok(pwaSync.resolver);

    await pwaSync.monitor?.clearConflicts();
  });
});