export const MATRIX_TESTER_USAGE_PAGE = 0xff60;
export const MATRIX_TESTER_USAGE = 0x61;
const MATRIX_TESTER_REPORT_SIZE = 16;

export const TESTER_MODE_OFF = 0;
export const TESTER_MODE_PASSTHROUGH = 1;
export const TESTER_MODE_INTERCEPT = 2;

const CMD_SET_MODE = 0x01;
const CMD_GET_INFO = 0x02;
const CMD_KEEPALIVE = 0x03;

const MSG_KEY_POSITION = 0x01;

export class MatrixTesterClient {
  private device: HIDDevice | null = null;
  private keepaliveTimer: number | null = null;
  private pressed = new Set<number>();
  private onPositionsCb: ((positions: number[]) => void) | null = null;

  private readonly handleInputReport = (ev: HIDInputReportEvent) => {
    const view = ev.data;
    if (view.byteLength < 2) return;
    const msgType = view.getUint8(0);
    if (msgType === MSG_KEY_POSITION && view.byteLength >= 9) {
      const pos = view.getUint16(1, true);
      const isDown = view.getUint8(3) === 1;
      if (isDown) {
        this.pressed.add(pos);
      } else {
        this.pressed.delete(pos);
      }
      this.onPositionsCb?.(Array.from(this.pressed));
    }
  };

  isConnected(): boolean {
    return Boolean(this.device?.opened);
  }

  async start(
    mode: typeof TESTER_MODE_PASSTHROUGH | typeof TESTER_MODE_INTERCEPT,
    onPositions: (positions: number[]) => void,
    preferredVendorId?: number,
    preferredProductId?: number,
  ): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.hid) {
      throw new Error('当前浏览器不支持 WebHID API。');
    }

    await this.stop();
    this.onPositionsCb = onPositions;
    this.pressed.clear();

    const known = await navigator.hid.getDevices();
    let dev = known.find(
      (d) =>
        d.collections.some(
          (c) => c.usagePage === MATRIX_TESTER_USAGE_PAGE && c.usage === MATRIX_TESTER_USAGE,
        ) &&
        (!preferredVendorId ||
          !preferredProductId ||
          (d.vendorId === preferredVendorId && d.productId === preferredProductId)),
    );

    if (!dev) {
      const picked = await navigator.hid.requestDevice({
        filters: [{ usagePage: MATRIX_TESTER_USAGE_PAGE, usage: MATRIX_TESTER_USAGE }],
      });
      dev = picked[0];
    }

    if (!dev) {
      throw new Error('未选择 Matrix Tester HID 接口 (0xFF60)。');
    }

    this.device = dev;
    if (!dev.opened) {
      await dev.open();
    }
    dev.addEventListener('inputreport', this.handleInputReport);
    await this.sendCmd(CMD_GET_INFO);
    await this.sendCmd(CMD_SET_MODE, [mode]);

    if (mode === TESTER_MODE_INTERCEPT) {
      this.keepaliveTimer = window.setInterval(() => {
        void this.sendCmd(CMD_KEEPALIVE).catch(() => undefined);
      }, 5000);
    }
  }

  async stop(): Promise<void> {
    if (this.keepaliveTimer !== null) {
      window.clearInterval(this.keepaliveTimer);
      this.keepaliveTimer = null;
    }
    this.pressed.clear();
    if (this.device) {
      try {
        if (this.device.opened) {
          await this.sendCmd(CMD_SET_MODE, [TESTER_MODE_OFF]).catch(() => undefined);
          this.device.removeEventListener('inputreport', this.handleInputReport);
          await this.device.close();
        }
      } finally {
        this.device = null;
        this.onPositionsCb = null;
      }
    }
  }

  private async sendCmd(cmd: number, args: number[] = []): Promise<void> {
    if (!this.device?.opened) return;
    const pkt = new Uint8Array(new ArrayBuffer(MATRIX_TESTER_REPORT_SIZE));
    pkt[0] = cmd & 0xff;
    for (let i = 0; i < args.length && i + 1 < MATRIX_TESTER_REPORT_SIZE; i++) {
      pkt[i + 1] = args[i] & 0xff;
    }
    await this.device.sendReport(0, pkt);
  }
}
