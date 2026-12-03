/**
 * ReportGenerator 测试
 * 验证冲突报告生成功能
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { ConflictMonitor, ReportGenerator } from '../src/index.js';

describe('ReportGenerator', () => {
  let monitor;
  let reportGenerator;

  before(async () => {
    monitor = new ConflictMonitor({
      dbName: 'test-report-db'
    });
    await monitor.init();
    reportGenerator = new ReportGenerator(monitor);

    // 添加测试数据
    await monitor.detectConflict('users', { local: { v: 1 }, remote: { v: 2 } });
    await monitor.detectConflict('orders', { local: { v: 1 }, remote: { v: 2 } });
  });

  after(async () => {
    await monitor.clearConflicts();
  });

  it('应能生成JSON格式报告', async () => {
    const report = await reportGenerator.export({ format: 'json' });

    assert.ok(report);
    assert.ok(report.generatedAt);
    assert.ok(report.summary);
    assert.strictEqual(report.summary.total, 2);
    assert.strictEqual(report.summary.detected, 2);
    assert.ok(Array.isArray(report.conflicts));
    assert.strictEqual(report.conflicts.length, 2);
  });

  it('应能生成HTML格式报告', async () => {
    const report = await reportGenerator.export({ format: 'html' });

    assert.ok(report);
    assert.ok(report.includes('<!DOCTYPE html>'));
    assert.ok(report.includes('PWA Sync 冲突报告'));
    assert.ok(report.includes('总冲突:'));
  });

  it('应能按时间范围过滤报告', async () => {
    const now = new Date().toISOString();
    const yesterday = new Date(Date.now() - 86400000).toISOString();

    const report = await reportGenerator.export({
      format: 'json',
      timeRange: { start: yesterday, end: now }
    });

    assert.strictEqual(report.summary.total, 2);
  });

  it('应能包含已解决的冲突', async () => {
    // 标记一个冲突为已解决
    const conflicts = monitor.getConflicts();
    if (conflicts.length > 0) {
      conflicts[0].status = 'resolved';
      conflicts[0].resolvedAt = new Date().toISOString();
    }

    const report = await reportGenerator.export({
      format: 'json',
      includeResolved: true
    });

    assert.ok(report.summary.resolved >= 1);
  });

  it('不包含已解决冲突时只显示检测到的', async () => {
    const report = await reportGenerator.export({
      format: 'json',
      includeResolved: false
    });

    // 检查所有冲突都是detected状态
    report.conflicts.forEach(c => {
      assert.strictEqual(c.status, 'detected');
    });
  });
});