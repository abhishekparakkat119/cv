export type NotificationChannel = 'email' | 'whatsapp' | 'sms' | 'push' | 'slack';

export type SendRequest = {
  tenantId: string;
  channel: NotificationChannel;
  to: string;
  subject?: string;
  body: string;
  metadata?: Record<string, unknown>;
};

export type SendResult = {
  provider: string;
  providerMessageId: string;
  status: 'sent' | 'failed';
  error?: string;
};

export interface NotificationProvider {
  readonly channel: NotificationChannel;
  send(req: SendRequest): Promise<SendResult>;
}

/** Staging/dev adapter — logs and returns synthetic message ids. */
export class ConsoleNotificationProvider implements NotificationProvider {
  constructor(public readonly channel: NotificationChannel) {}

  async send(req: SendRequest): Promise<SendResult> {
    const providerMessageId = `${this.channel}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    // eslint-disable-next-line no-console
    console.log(
      JSON.stringify({
        provider: `console:${this.channel}`,
        tenantId: req.tenantId,
        to: req.to,
        subject: req.subject,
        bodyPreview: req.body.slice(0, 120),
        providerMessageId,
      }),
    );
    return {
      provider: `console:${this.channel}`,
      providerMessageId,
      status: 'sent',
    };
  }
}

export function buildProviderRegistry(): Record<NotificationChannel, NotificationProvider> {
  const channels: NotificationChannel[] = [
    'email',
    'whatsapp',
    'sms',
    'push',
    'slack',
  ];
  return Object.fromEntries(
    channels.map((c) => [c, new ConsoleNotificationProvider(c)]),
  ) as Record<NotificationChannel, NotificationProvider>;
}
