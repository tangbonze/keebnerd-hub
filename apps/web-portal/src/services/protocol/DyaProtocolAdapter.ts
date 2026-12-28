import { ZmkStudioProtocolAdapter } from './ZmkStudioProtocolAdapter';

/**
 * DYA Studio branch shares the ZMK Studio WebSerial RPC stream while adding
 * runtime-sensor-rotate (RSR), pointing behaviors, and custom settings RPC visibility.
 */
export class DyaProtocolAdapter extends ZmkStudioProtocolAdapter {
  constructor() {
    super('dya');
  }
}
