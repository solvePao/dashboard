const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { Miniflare, convertV4MiniflareOptions } = require('miniflare');

const buildDir = process.env.GATEWAY_BUILD_DIR || path.join(__dirname, '../build');

test('gateway handles WebSocket close and error events without panicking', async () => {
  const mf = new Miniflare(convertV4MiniflareOptions({
    modulesRoot: path.join(__dirname, '..'),
    modules: [
      { type: 'ESModule', path: path.join(__dirname, 'gateway-lifecycle-worker.mjs') },
      { type: 'ESModule', path: path.join(__dirname, '../build/index.js'), contents: fs.readFileSync(path.join(buildDir, 'index.js'), 'utf8') },
      { type: 'CompiledWasm', path: path.join(__dirname, '../build/index_bg.wasm'), contents: fs.readFileSync(path.join(buildDir, 'index_bg.wasm')) },
    ],
    compatibilityDate: '2026-09-29',
    durableObjects: { CLIENT_GATEWAY: { className: 'ClientGatewayObject', useSQLite: true } },
  }));
  try {
    const response = await mf.dispatchFetch('http://localhost/ws', {
      headers: { Upgrade: 'websocket', 'x-gateway-kind': 'pairing', 'x-gateway-id': 'test' },
    });
    assert.equal(response.status, 101);
    const socket = response.webSocket;
    socket.accept();
    socket.close(1001, 'going away');
    let completed = false;
    for (let attempt = 0; attempt < 50 && !completed; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 50));
      completed = (await (await mf.dispatchFetch('http://localhost/close-result')).json()).completed;
    }
    assert.equal(completed, true, 'close callback should complete');
    const errorResponse = await mf.dispatchFetch('http://localhost/exercise-error');
    assert.equal(errorResponse.status, 200);
    assert.equal(await errorResponse.text(), 'completed');
  } finally {
    await mf.dispose();
  }
});
