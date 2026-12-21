import { ClientGatewayObject as Gateway } from '../build/index.js';

export class ClientGatewayObject extends Gateway {
  constructor(state, env) {
    super(state, env);
    this.testState = state;
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/close-result') {
      return Response.json({ completed: await this.testState.storage.get('close-completed') === true });
    }
    if (url.pathname === '/exercise-error') {
      const pair = new WebSocketPair();
      await super.webSocketError(pair[0], new Error('simulated WebSocket failure'));
      return new Response('completed');
    }
    return super.fetch(request);
  }

  async webSocketClose(...args) {
    await super.webSocketClose(...args);
    await this.testState.storage.put('close-completed', true);
  }
}

export default {
  fetch(request, env) {
    const stub = env.CLIENT_GATEWAY.get(env.CLIENT_GATEWAY.idFromName('lifecycle-test'));
    return stub.fetch(request);
  },
};
