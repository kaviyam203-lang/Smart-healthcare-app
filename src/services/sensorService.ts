import { BleSensorInfo } from '../types';

export type HeartRateCallback = (bpm: number, hrvMs?: number) => void;
export type SpO2Callback = (spo2: number) => void;
export type TemperatureCallback = (tempC: number) => void;
export type StatusCallback = (info: BleSensorInfo) => void;

// ESP32 Custom Biometric Telemetry Service & Characteristic
export const ESP32_SERVICE_UUID = '0000ffe0-0000-1000-8000-00805f9b34fb';
export const ESP32_CHAR_UUID = '0000ffe1-0000-1000-8000-00805f9b34fb';

class BleSensorService {
  private device: any = null;
  private hrCharacteristic: any = null;
  private tempCharacteristic: any = null;
  private spo2Characteristic: any = null;
  private esp32Characteristic: any = null;

  private onHrCallback: HeartRateCallback | null = null;
  private onSpO2Callback: SpO2Callback | null = null;
  private onTempCallback: TemperatureCallback | null = null;
  private onStatusCallback: StatusCallback | null = null;

  private currentInfo: BleSensorInfo = {
    state: 'disconnected',
    deviceName: null,
    batteryLevel: null,
    errorMessage: null,
    isSupported: typeof navigator !== 'undefined' && 'bluetooth' in navigator,
    lastReadingAt: null,
  };

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
  }

  public getStatus(): BleSensorInfo {
    return { ...this.currentInfo };
  }

  public registerCallbacks(
    onHr: HeartRateCallback,
    onSpO2: SpO2Callback,
    onStatus: StatusCallback,
    onTemp?: TemperatureCallback
  ): void {
    this.onHrCallback = onHr;
    this.onSpO2Callback = onSpO2;
    this.onStatusCallback = onStatus;
    if (onTemp) this.onTempCallback = onTemp;
  }

  private notifyStatus(partial: Partial<BleSensorInfo>): void {
    this.currentInfo = { ...this.currentInfo, ...partial };
    if (this.onStatusCallback) {
      this.onStatusCallback({ ...this.currentInfo });
    }
  }

  public async connect(): Promise<boolean> {
    if (!this.isSupported()) {
      this.notifyStatus({
        state: 'unsupported',
        errorMessage: 'Web Bluetooth API is not supported in this browser. Use Chrome, Edge, or Android Chrome on HTTPS.',
      });
      return false;
    }

    try {
      this.notifyStatus({ state: 'connecting', errorMessage: null });

      // Request standard Bluetooth SIG Heart Rate (0x180D), Health Thermometer (0x1809),
      // Pulse Oximeter (0x1822) or ESP32 Custom Service
      const device = await (navigator as any).bluetooth.requestDevice({
        acceptAllDevices: false,
        filters: [
          { services: ['heart_rate'] },
          { services: [0x180D] },
          { services: [0x1809] },
          { services: [0x1822] },
          { services: [ESP32_SERVICE_UUID] },
          { namePrefix: 'ESP32' },
          { namePrefix: 'SmartHealth' },
        ],
        optionalServices: [
          'battery_service',
          'heart_rate',
          'health_thermometer',
          0x180D,
          0x1809,
          0x1822,
          ESP32_SERVICE_UUID,
        ],
      });

      this.device = device;
      this.device.addEventListener('gattserverdisconnected', this.handleDisconnected);

      const server = await device.gatt.connect();

      // 1. Subscribe to Heart Rate (0x180D / 0x2A37)
      try {
        const hrService = await server.getPrimaryService('heart_rate');
        const hrChar = await hrService.getCharacteristic('heart_rate_measurement');
        this.hrCharacteristic = hrChar;
        await hrChar.startNotifications();
        hrChar.addEventListener('characteristicvaluechanged', this.handleHeartRateMeasurement);
      } catch (hrErr) {
        console.warn('Heart rate service note:', hrErr);
      }

      // 2. Subscribe to Health Thermometer (0x1809 / 0x2A1C)
      try {
        const tempService = await server.getPrimaryService(0x1809);
        const tempChar = await tempService.getCharacteristic(0x2A1C);
        this.tempCharacteristic = tempChar;
        await tempChar.startNotifications();
        tempChar.addEventListener('characteristicvaluechanged', this.handleTemperatureMeasurement);
      } catch (tempErr) {
        console.warn('Health thermometer service note:', tempErr);
      }

      // 3. Subscribe to Pulse Oximeter (0x1822 / 0x2A5E)
      try {
        const spo2Service = await server.getPrimaryService(0x1822);
        const spo2Char = await spo2Service.getCharacteristic(0x2A5E);
        this.spo2Characteristic = spo2Char;
        await spo2Char.startNotifications();
        spo2Char.addEventListener('characteristicvaluechanged', this.handlePulseOximeterMeasurement);
      } catch (spo2Err) {
        console.warn('Pulse oximeter service note:', spo2Err);
      }

      // 4. Subscribe to ESP32 Custom Multi-Sensor Service (ESP32_SERVICE_UUID)
      try {
        const espService = await server.getPrimaryService(ESP32_SERVICE_UUID);
        const espChar = await espService.getCharacteristic(ESP32_CHAR_UUID);
        this.esp32Characteristic = espChar;
        await espChar.startNotifications();
        espChar.addEventListener('characteristicvaluechanged', this.handleEsp32Packet);
      } catch (espErr) {
        console.warn('ESP32 custom service note:', espErr);
      }

      // 5. Check Battery Level if available
      let batteryLevel: number | null = null;
      try {
        const battService = await server.getPrimaryService('battery_service');
        const battChar = await battService.getCharacteristic('battery_level');
        const val = await battChar.readValue();
        batteryLevel = val.getUint8(0);
      } catch {
        // Battery service optional
      }

      this.notifyStatus({
        state: 'paired_waiting_data',
        deviceName: device.name || 'Clinical Biometric Sensor',
        batteryLevel,
        errorMessage: null,
      });

      return true;
    } catch (err: any) {
      console.warn('BLE Connection cancelled or failed:', err);
      let errorMsg = 'Bluetooth connection failed.';
      if (err.name === 'NotFoundError' || err.message?.includes('cancelled') || err.message?.includes('User cancelled')) {
        errorMsg = 'Device pairing cancelled by user.';
      } else if (err.name === 'SecurityError' || err.name === 'NotAllowedError') {
        errorMsg = 'Bluetooth permission denied by browser. Please enable Bluetooth permission in site settings.';
      } else if (err.message) {
        errorMsg = err.message;
      }
      this.notifyStatus({
        state: 'error',
        errorMessage: errorMsg,
      });
      return false;
    }
  }

  public async disconnect(): Promise<void> {
    try {
      if (this.hrCharacteristic) {
        this.hrCharacteristic.removeEventListener('characteristicvaluechanged', this.handleHeartRateMeasurement);
        await this.hrCharacteristic.stopNotifications().catch(() => {});
        this.hrCharacteristic = null;
      }
      if (this.tempCharacteristic) {
        this.tempCharacteristic.removeEventListener('characteristicvaluechanged', this.handleTemperatureMeasurement);
        await this.tempCharacteristic.stopNotifications().catch(() => {});
        this.tempCharacteristic = null;
      }
      if (this.spo2Characteristic) {
        this.spo2Characteristic.removeEventListener('characteristicvaluechanged', this.handlePulseOximeterMeasurement);
        await this.spo2Characteristic.stopNotifications().catch(() => {});
        this.spo2Characteristic = null;
      }
      if (this.esp32Characteristic) {
        this.esp32Characteristic.removeEventListener('characteristicvaluechanged', this.handleEsp32Packet);
        await this.esp32Characteristic.stopNotifications().catch(() => {});
        this.esp32Characteristic = null;
      }
      if (this.device && this.device.gatt?.connected) {
        this.device.gatt.disconnect();
      }
    } catch (e) {
      console.warn('Error during disconnect:', e);
    } finally {
      this.device = null;
      this.notifyStatus({
        state: 'disconnected',
        deviceName: null,
        errorMessage: null,
      });
    }
  }

  private handleDisconnected = () => {
    console.log('Bluetooth device disconnected');
    this.notifyStatus({
      state: 'disconnected',
      deviceName: null,
      errorMessage: 'Sensor disconnected from host.',
    });
  };

  // 1. Standard Bluetooth SIG 0x2A37 Heart Rate Measurement
  private handleHeartRateMeasurement = (event: any) => {
    const value = event.target.value as DataView;
    if (!value || value.byteLength === 0) return;

    const flags = value.getUint8(0);
    const is16Bit = (flags & 0x01) !== 0;
    const hasRr = (flags & 0x10) !== 0;

    let offset = 1;
    let bpm = 0;

    if (is16Bit) {
      bpm = value.getUint16(offset, true);
      offset += 2;
    } else {
      bpm = value.getUint8(offset);
      offset += 1;
    }

    if ((flags & 0x08) !== 0) {
      offset += 2; // Energy Expended
    }

    let hrvMs: number | undefined = undefined;
    if (hasRr && value.byteLength >= offset + 2) {
      const rrRaw = value.getUint16(offset, true);
      hrvMs = Math.round((rrRaw / 1024) * 1000);
    }

    this.notifyStatus({ state: 'connected', lastReadingAt: new Date().toLocaleTimeString() });

    if (this.onHrCallback && bpm > 0) {
      this.onHrCallback(bpm, hrvMs);
    }
  };

  // 2. Standard Bluetooth SIG 0x2A1C Health Thermometer
  private handleTemperatureMeasurement = (event: any) => {
    const value = event.target.value as DataView;
    if (!value || value.byteLength < 5) return;
    const flags = value.getUint8(0);
    const isFahrenheit = (flags & 0x01) !== 0;

    // IEEE-11073 32-bit float
    const mantissa = value.getInt32(1, true) & 0x00FFFFFF;
    const exponent = value.getInt8(4);
    let temp = mantissa * Math.pow(10, exponent);

    // Convert to Celsius if received in Fahrenheit
    if (isFahrenheit) {
      temp = ((temp - 32) * 5) / 9;
    }

    temp = Math.round(temp * 10) / 10;
    this.notifyStatus({ state: 'connected', lastReadingAt: new Date().toLocaleTimeString() });

    if (this.onTempCallback && temp > 25 && temp < 45) {
      this.onTempCallback(temp);
    }
  };

  // 3. Standard Bluetooth SIG 0x2A5E Pulse Oximeter Continuous Measurement
  private handlePulseOximeterMeasurement = (event: any) => {
    const value = event.target.value as DataView;
    if (!value || value.byteLength < 3) return;

    // Byte 0: Flags, Byte 1-2: SpO2 SFLOAT
    const rawSpo2 = value.getUint8(1);
    if (rawSpo2 >= 50 && rawSpo2 <= 100 && this.onSpO2Callback) {
      this.notifyStatus({ state: 'connected', lastReadingAt: new Date().toLocaleTimeString() });
      this.onSpO2Callback(rawSpo2);
    }
  };

  // 4. ESP32 Custom Multi-Sensor Packet (JSON or Binary: [HR, SpO2, TempC*10])
  private handleEsp32Packet = (event: any) => {
    const value = event.target.value as DataView;
    if (!value || value.byteLength === 0) return;

    try {
      // First try JSON string decoding: {"hr":75,"spo2":98,"temp":36.8}
      const decoder = new TextDecoder();
      const str = decoder.decode(value);
      if (str.startsWith('{') && str.endsWith('}')) {
        const parsed = JSON.parse(str);
        this.notifyStatus({ state: 'connected', lastReadingAt: new Date().toLocaleTimeString() });
        if (typeof parsed.hr === 'number' && parsed.hr > 0 && this.onHrCallback) {
          this.onHrCallback(parsed.hr);
        }
        if (typeof parsed.spo2 === 'number' && parsed.spo2 > 0 && this.onSpO2Callback) {
          this.onSpO2Callback(parsed.spo2);
        }
        if (typeof parsed.temp === 'number' && parsed.temp > 0 && this.onTempCallback) {
          this.onTempCallback(parsed.temp);
        }
        return;
      }
    } catch {
      // Binary fallback: Byte 0 = HR, Byte 1 = SpO2, Bytes 2-3 = TempC * 10 (int16)
    }

    if (value.byteLength >= 4) {
      const hr = value.getUint8(0);
      const spo2 = value.getUint8(1);
      const tempC10 = value.getInt16(2, true);
      const tempC = tempC10 / 10;

      this.notifyStatus({ state: 'connected', lastReadingAt: new Date().toLocaleTimeString() });
      if (hr > 20 && hr < 250 && this.onHrCallback) this.onHrCallback(hr);
      if (spo2 >= 50 && spo2 <= 100 && this.onSpO2Callback) this.onSpO2Callback(spo2);
      if (tempC >= 30 && tempC <= 44 && this.onTempCallback) this.onTempCallback(tempC);
    }
  };
}

export const sensorService = new BleSensorService();
