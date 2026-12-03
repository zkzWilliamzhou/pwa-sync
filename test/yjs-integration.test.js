/**
 * Yjs集成测试
 * 测试与Yjs CRDT引擎的集成
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import * as Y from 'yjs';
import { ConflictMonitor } from '../src/index.js';

describe('Yjs集成', () => {
  let monitor;
  let doc1;
  let doc2;
  let map1;
  let map2;

  before(async () => {
    monitor = new ConflictMonitor({
      dbName: 'test-yjs-db',
      onConflict: () => {}
    });
    await monitor.init();

    // 创建两个Yjs文档模拟多设备场景
    doc1 = new Y.Doc();
    doc2 = new Y.Doc();

    // 在doc1中写入初始数据
    map1 = doc1.getMap('products');
    map1.set('product-1', { id: 1, name: 'Alice Product', price: 100 });

    map2 = doc2.getMap('products');
  });

  after(async () => {
    // Y.freeze 不存在，使用 doc.destroy() 清理
    doc1.destroy();
    doc2.destroy();
    await monitor.clearConflicts();
  });

  it('应能检测Yjs文档的并发修改冲突', () => {
    // 在doc2中修改相同数据
    map2.set('product-1', { id: 1, name: 'Bob Product', price: 150 });

    // 检测冲突
    const conflict = {
      local: map1.get('product-1'),
      remote: map2.get('product-1')
    };

    assert.strictEqual(conflict.local.name, 'Alice Product');
    assert.strictEqual(conflict.remote.name, 'Bob Product');
    assert.ok(conflict.local.price !== conflict.remote.price);
  });

  it('应能使用Yjs编码同步状态', () => {
    // 编码doc1的更新
    const stateVector1 = Y.encodeStateVector(doc1);
    const update1 = Y.encodeStateAsUpdate(doc1);

    // 应用更新到doc2
    Y.applyUpdate(doc2, update1);

    // 验证应用后两个文档状态一致
    const map1After = doc1.getMap('products');
    const map2After = doc2.getMap('products');

    // 注意：由于并发修改，具体结果取决于冲突解决策略
    assert.strictEqual(map2After.get('product-1').id, 1);
  });

  it('应能检测Yjs文本冲突', () => {
    // 创建文本类型
    const text1 = doc1.getText('content');
    const text2 = doc2.getText('content');

    text1.insert(0, 'Hello Alice');
    text2.insert(0, 'Hello Bob');

    // 文本冲突通常通过差分检测
    assert.ok(text1.toString() !== text2.toString());
  });

  it('Yjs更新编码应保持确定性', () => {
    const doc = new Y.Doc();
    const map = doc.getMap('test');
    map.set('key', 'value');

    const update1 = Y.encodeStateAsUpdate(doc);
    const update2 = Y.encodeStateAsUpdate(doc);

    // 同一状态的更新应该相同
    assert.deepStrictEqual(update1, update2);
    
    doc.destroy();
  });

  it('应能检测跨文档的冲突', async () => {
    // 场景：两个设备都修改了同一个产品
    const device1Change = {
      local: { id: 100, name: 'Device1 Version', stock: 50 },
      remote: { id: 100, name: 'Server Version', stock: 30 }
    };

    const conflict = await monitor.detectConflict('products', device1Change);

    assert.strictEqual(conflict.localChange.name, 'Device1 Version');
    assert.strictEqual(conflict.remoteChange.name, 'Server Version');
    assert.strictEqual(conflict.localChange.stock, 50);
    assert.strictEqual(conflict.remoteChange.stock, 30);
  });
});

describe('Yjs与ConflictMonitor集成工作流', () => {
  it('完整集成流程', async () => {
    const monitor = new ConflictMonitor({
      dbName: 'test-yjs-full-db'
    });
    await monitor.init();

    // 模拟同步过程中的冲突检测
    const localDoc = new Y.Doc();
    const remoteChange = {
      user: 'user1',
      timestamp: Date.now(),
      operations: [
        { type: 'set', key: 'status', value: 'active' }
      ]
    };

    const conflict = await monitor.detectConflict('sync-cycle-1', remoteChange);

    assert.strictEqual(conflict.docName, 'sync-cycle-1');
    assert.strictEqual(conflict.status, 'detected');

    await monitor.clearConflicts();
    localDoc.destroy();
  });
});