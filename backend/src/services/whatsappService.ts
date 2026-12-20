import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
  WASocket,
} from '@whiskeysockets/baileys';
import QRCode from 'qrcode';
import pino from 'pino';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const AUTH_DIR = path.resolve(__dirname, '../../../.data/whatsapp-auth');

export type WhatsAppConnectionStatus = 'DISCONNECTED' | 'CONNECTING' | 'QR_READY' | 'CONNECTED';

export interface WhatsAppStateSnapshot {
  status: WhatsAppConnectionStatus;
  qrDataUrl: string | null;
  connectedNumber: string | null;
  connectedName: string | null;
  connectedAt: string | null;
  lastError: string | null;
}

class WhatsAppGatewayService {
  private sock: WASocket | null = null;
  private status: WhatsAppConnectionStatus = 'DISCONNECTED';
  private qrDataUrl: string | null = null;
  private connectedNumber: string | null = null;
  private connectedName: string | null = null;
  private connectedAt: string | null = null;
  private lastError: string | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private isStarting = false;

  // Used strictly in automated tests (NODE_ENV === 'test') to assert OTP delivery
  public readonly testOutbox: Array<{ phone: string; message: string; sentAt: Date }> = [];

  public getStatus(): WhatsAppStateSnapshot {
    return {
      status: this.status,
      qrDataUrl: this.qrDataUrl,
      connectedNumber: this.connectedNumber,
      connectedName: this.connectedName,
      connectedAt: this.connectedAt,
      lastError: this.lastError,
    };
  }

  public async autoRestoreIfLinked(): Promise<void> {
    if (env.isTest) return;
    if (fs.existsSync(path.join(AUTH_DIR, 'creds.json'))) {
      await this.startSession().catch((err) => {
        this.lastError = err instanceof Error ? err.message : 'Auto-restore failed';
      });
    }
  }

  public async startSession(): Promise<WhatsAppStateSnapshot> {
    if (this.status === 'CONNECTED' && this.sock) {
      return this.getStatus();
    }
    if (this.isStarting) {
      return this.getStatus();
    }

    this.isStarting = true;
    this.lastError = null;
    this.status = 'CONNECTING';
    this.qrDataUrl = null;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    try {
      fs.mkdirSync(AUTH_DIR, { recursive: true });
      const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);

      let version: [number, number, number] | undefined;
      try {
        const latest = await fetchLatestBaileysVersion();
        version = latest.version;
      } catch {
        // Fallback to Baileys default bundled version if offline check fails
      }

      const sock = makeWASocket({
        ...(version ? { version } : {}),
        auth: state,
        logger: pino({ level: 'silent' }) as any,
        browser: ['DeynBook Superadmin', 'Chrome', '1.0.0'],
        markOnlineOnConnect: false,
        syncFullHistory: false,
      });

      this.sock = sock;

      sock.ev.on('creds.update', saveCreds);

      sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          try {
            this.qrDataUrl = await QRCode.toDataURL(qr, {
              width: 300,
              margin: 2,
              color: { dark: '#0F172A', light: '#FFFFFF' },
            });
            this.status = 'QR_READY';
            this.lastError = null;
          } catch (err: any) {
            this.lastError = err?.message || 'Failed to render QR code';
          }
        }

        if (connection === 'open') {
          this.status = 'CONNECTED';
          this.qrDataUrl = null;
          this.lastError = null;
          this.connectedAt = new Date().toISOString();
          const rawId = sock.user?.id ?? '';
          const digits = rawId.split(':')[0].split('@')[0].replace(/\D/g, '');
          this.connectedNumber = digits ? `+${digits}` : rawId || null;
          this.connectedName = sock.user?.name || 'Superadmin WhatsApp';
        }

        if (connection === 'close') {
          const statusCode = (lastDisconnect?.error as any)?.output?.statusCode;
          const isLoggedOut = statusCode === DisconnectReason.loggedOut;

          this.sock = null;
          this.qrDataUrl = null;
          this.connectedNumber = null;
          this.connectedName = null;
          this.connectedAt = null;
          this.status = 'DISCONNECTED';

          if (isLoggedOut) {
            this.lastError = 'WhatsApp session was logged out from your phone. Scan a new QR code.';
            this.clearAuthFiles();
          } else {
            this.lastError =
              (lastDisconnect?.error as any)?.message || 'WhatsApp connection closed. Reconnecting...';
            this.reconnectTimer = setTimeout(() => {
              this.startSession().catch(() => undefined);
            }, 3500);
          }
        }
      });

      return this.getStatus();
    } catch (err: any) {
      this.status = 'DISCONNECTED';
      this.lastError = err?.message || 'Failed to initialize WhatsApp session';
      throw err;
    } finally {
      this.isStarting = false;
    }
  }

  public async disconnectSession(clearAuth = true): Promise<WhatsAppStateSnapshot> {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.sock) {
      try {
        if (clearAuth) {
          await this.sock.logout().catch(() => undefined);
        }
        this.sock.end(undefined);
      } catch {
        // Ignore close errors
      }
      this.sock = null;
    }

    if (clearAuth) {
      this.clearAuthFiles();
    }

    this.status = 'DISCONNECTED';
    this.qrDataUrl = null;
    this.connectedNumber = null;
    this.connectedName = null;
    this.connectedAt = null;
    this.lastError = null;

    return this.getStatus();
  }

  private clearAuthFiles(): void {
    try {
      if (fs.existsSync(AUTH_DIR)) {
        fs.rmSync(AUTH_DIR, { recursive: true, force: true });
      }
    } catch {
      // Ignore cleanup errors
    }
  }

  public async sendTextMessage(
    phoneNormalized: string,
    message: string
  ): Promise<{ via: 'WHATSAPP' | 'TEST_CAPTURE' }> {
    if (env.isTest) {
      this.testOutbox.push({ phone: phoneNormalized, message, sentAt: new Date() });
      return { via: 'TEST_CAPTURE' };
    }

    if (this.status !== 'CONNECTED' || !this.sock) {
      throw new AppError(
        503,
        'WHATSAPP_NOT_CONNECTED',
        'WhatsApp OTP gateway is not connected. Superadmin must scan the WhatsApp QR code first.'
      );
    }

    const jid = `${phoneNormalized}@s.whatsapp.net`;
    await this.sock.sendMessage(jid, { text: message });
    return { via: 'WHATSAPP' };
  }
}

export const whatsappGateway = new WhatsAppGatewayService();
