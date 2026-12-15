import { createServer, Server } from 'node:http';
import { AddressInfo } from 'node:net';

/** Local stand-in for api.telegram.org that records every call. */
export class FakeBotApi {
  readonly calls: { method: string; payload: any }[] = [];
  private readonly updates: any[] = [];
  private server: Server;

  async start(): Promise<string> {
    this.server = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        const method = req.url.split('/').pop();
        this.calls.push({ method, payload: body ? JSON.parse(body) : {} });
        // delay empty getUpdates responses like real long polling does
        const idle = method === 'getUpdates' && !this.updates.length;
        setTimeout(
          () => {
            res.writeHead(200, { 'content-type': 'application/json' });
            res.end(JSON.stringify({ ok: true, result: this.result(method) }));
          },
          idle ? 50 : 0,
        );
      });
    });
    await new Promise<void>((resolve) =>
      this.server.listen(0, '127.0.0.1', resolve),
    );
    return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }

  async stop(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise((resolve) => this.server.close(resolve));
  }

  push(update: any): void {
    this.updates.push(update);
  }

  sent(method: string): any[] {
    return this.calls.filter((c) => c.method === method).map((c) => c.payload);
  }

  async waitFor(method: string): Promise<any> {
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
      const [payload] = this.sent(method);
      if (payload) return payload;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error(`${method} was not called within 3s`);
  }

  private result(method: string): any {
    if (method === 'getMe') {
      return { id: 1, is_bot: true, first_name: 'Test', username: 'test_bot' };
    }
    if (method === 'getUpdates') return this.updates.splice(0);
    return true;
  }
}

let updateId = 0;

export const textUpdate = (text: string) => {
  const id = ++updateId;
  return {
    update_id: id,
    message: {
      message_id: id,
      date: 1,
      chat: { id: 5, type: 'private', first_name: 'User' },
      from: { id: 5, is_bot: false, first_name: 'User' },
      text,
      ...(text.startsWith('/') && {
        entities: [{ type: 'bot_command', offset: 0, length: text.length }],
      }),
    },
  };
};
