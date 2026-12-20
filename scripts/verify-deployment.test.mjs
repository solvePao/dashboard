import test from 'node:test';
import assert from 'node:assert/strict';
import { DeploymentVerifier } from './verify-deployment.mjs';

function blocked(body = 'Error 1020: Access denied', ray = 'abc-MAA') {
  return new Response(body, { status: 403, headers: ray ? { 'cf-ray': ray } : {} });
}

test('edge blocks are deferred only when explicitly enabled and identified', async () => {
  const verifier = new DeploymentVerifier({ allowEdgeBlock: true });
  assert.equal(await verifier.isExpectedEdgeBlock(blocked()), true);
  assert.equal(await verifier.isExpectedEdgeBlock(blocked('Forbidden')), false);
  assert.equal(await verifier.isExpectedEdgeBlock(blocked('Error 1020', '')), false);
  assert.equal(await new DeploymentVerifier().isExpectedEdgeBlock(blocked()), false);
});

test('an application 403 still fails verification', async () => {
  const verifier = new DeploymentVerifier({ allowEdgeBlock: true });
  verifier.request = async () => blocked('Forbidden');
  await assert.rejects(verifier.verifyApi(), /expected 401, got 403/);
});

test('a recognized edge block is reported as unverified', async () => {
  const verifier = new DeploymentVerifier({ allowEdgeBlock: true });
  verifier.request = async () => blocked();
  await verifier.verifyApi();
  assert.deepEqual(verifier.unverified, ['https://dashboard-api.solvepao.com']);
});

test('normal API checks still enforce CORS', async () => {
  const verifier = new DeploymentVerifier({ allowEdgeBlock: true });
  verifier.request = async () => new Response(null, { status: 401 });
  await assert.rejects(verifier.verifyApi(), /CORS preflight failed/);
});
