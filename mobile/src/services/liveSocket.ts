import { logger } from "../lib/logger";

/** One envelope on the single mux socket. Payload fields are flattened server-side. */
export interface LiveEnvelope {
  v?: number;
  channel: string;
  group_id?: string;
  type?: string;
  [key: string]: unknown;
}

type Handler = (envelope: LiveEnvelope) => void;

/**
 * The phone's only WebSocket. Channels (`device`, `pairing`)
 * are demuxed here; features subscribe instead of opening sockets.
 */
class LiveSocketClient {
  gatewaySocketId = "";
  private ws: WebSocket | null = null;
  private url = "";
  private wanted = false;
  private handlers = new Set<{ channel: string; groupId?: string; handler: Handler }>();
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  private heartbeat?: ReturnType<typeof setInterval>;
  private attempts = 0;
  private openWaiters = new Set<() => void>();

  connect(url: string): void {
    if (this.url === url && this.ws && this.ws.readyState <= WebSocket.OPEN) return;
    this.disconnectSocket();
    this.url = url;
    this.wanted = true;
    this.open();
  }

  disconnect(): void {
    this.wanted = false;
    this.url = "";
    this.disconnectSocket();
  }

  private disconnectSocket(): void {
    clearTimeout(this.reconnectTimer);
    clearInterval(this.heartbeat);
    this.attempts = 0;
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.onmessage = null;
      this.ws.close();
      this.ws = null;
    }
  }

  private open(): void {
    if (!this.url || (this.ws && this.ws.readyState <= WebSocket.OPEN)) return;
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url);
    } catch (error) {
      logger.error("live", "socket construction failed", { error, attempt: this.attempts + 1 });
      if (this.wanted && this.url) {
        const delay = Math.min(1000 * 2 ** this.attempts, 5000);
        this.attempts += 1;
        this.reconnectTimer = setTimeout(() => this.open(), delay);
      }
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      this.attempts = 0;
      clearInterval(this.heartbeat);
      this.heartbeat = setInterval(() => this.sendRaw({ channel: "system", type: "heartbeat" }), 10_000);
      if (this.url.includes("/live/pairing/")) this.sendRaw({ channel: "pairing", type: "status" });
      this.openWaiters.forEach((resolve) => resolve());
    };
    ws.onmessage = (event) => {
      let data: LiveEnvelope;
      try { data = JSON.parse(String(event.data)) as LiveEnvelope; } catch (error) {
        logger.warn("live", "ignored malformed socket message", error);
        return;
      }
      if (!data.channel) {
        logger.warn("live", "ignored socket message without a channel");
        return;
      }
      if (data.channel === "system" && data.type === "hello" && typeof data.gateway_socket_id === "string") this.gatewaySocketId = data.gateway_socket_id;
      for (const entry of [...this.handlers]) {
        if (entry.channel !== data.channel) continue;
        if (entry.groupId && entry.groupId !== data.group_id) continue;
        try { entry.handler(data); } catch (err) { logger.warn("live", "channel handler failed", err); }
      }
    };
    ws.onclose = (event: CloseEvent) => {
      if (this.ws === ws) this.ws = null;
      clearInterval(this.heartbeat);
      if (this.wanted && this.url) {
        const delay = Math.min(1000 * 2 ** this.attempts, 5000);
        logger.warn("live", "socket closed; reconnect scheduled", {
          code: event.code, clean: event.wasClean, attempt: this.attempts + 1, retryDelayMs: delay,
        });
        this.attempts += 1;
        this.reconnectTimer = setTimeout(() => this.open(), delay);
      }
    };
    ws.onerror = () => {
      logger.error("live", "socket transport error", { attempt: this.attempts + 1 });
      ws.close();
    };
  }

  whenOpen(signal: AbortSignal): Promise<void> {
    if (signal.aborted) return Promise.reject(signal.reason);
    if (this.ws?.readyState === WebSocket.OPEN) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const finish = (error?: unknown) => {
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
        this.openWaiters.delete(open);
        if (error) reject(error);
        else resolve();
      };
      const open = () => finish();
      const abort = () => finish(signal.reason);
      const timer = setTimeout(() => finish(new Error("Dashboard connection is unavailable.")), 10_000);
      this.openWaiters.add(open);
      signal.addEventListener("abort", abort, { once: true });
    });
  }

  subscribe(channel: string, handler: Handler, groupId?: string): () => void {
    const entry = { channel, groupId, handler };
    this.handlers.add(entry);
    return () => { this.handlers.delete(entry); };
  }

  sendRaw(value: Record<string, unknown>): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(value));
  }

  get isOpen(): boolean { return this.ws?.readyState === WebSocket.OPEN; }
}

export const liveSocket = new LiveSocketClient();
