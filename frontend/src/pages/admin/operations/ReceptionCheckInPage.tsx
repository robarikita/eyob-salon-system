import React, { useState, useEffect, useRef } from 'react';
import { QrCode, Camera, CameraOff, CheckCircle2, AlertCircle, UserCheck } from 'lucide-react';
import AdminLayout from '../../../components/admin/AdminLayout';
import { bookingApi, BookingDTO } from '../../../api/bookingApi';
import { formatEthiopianTime } from '../../../utils/ethiopianTime';

export const ReceptionCheckInPage: React.FC = () => {
  const [codeInput, setCodeInput] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);
  const [checkedBooking, setCheckedBooking] = useState<BookingDTO | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraSupported, setCameraSupported] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const performCheckIn = async (rawCode: string) => {
    const clean = rawCode.trim();
    if (!clean) return;
    try {
      setCheckingIn(true);
      setError(null);
      const booking = await bookingApi.checkInByQr(clean);
      setCheckedBooking(booking);
      setCodeInput('');
      stopCamera();
    } catch (err: any) {
      setError(err.message || 'Check-in failed. Verify booking code and branch.');
    } finally {
      setCheckingIn(false);
    }
  };

  const startCameraScanner = async () => {
    setError(null);
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) {
      setCameraSupported(false);
      setError('Live QR camera scanning is not supported in this browser. Use manual code entry below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const Detector = (window as any).BarcodeDetector;
      const detector = new Detector({ formats: ['qr_code'] });

      const scanLoop = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const barcodes = await detector.detect(videoRef.current);
          if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
            await performCheckIn(barcodes[0].rawValue);
            return;
          }
        } catch {
          // continue scanning
        }
        if (streamRef.current) {
          requestAnimationFrame(scanLoop);
        }
      };
      requestAnimationFrame(scanLoop);
    } catch (err: any) {
      setError(err.message || 'Unable to access camera. Please use manual code entry.');
      stopCamera();
    }
  };

  return (
    <AdminLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4AF37] block">
            Front Desk Express / ፈጣን መቀበያ
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#FAF7F2]">
            QR Reception Check-In
          </h1>
          <p className="text-xs text-stone-400 mt-1">
            Scan a guest&apos;s digital QR pass or enter their booking reference (e.g. EYB-10245).
          </p>
        </div>

        {/* Scanner & Manual Entry Card */}
        <div className="bg-[#181412] rounded-2xl p-6 border border-[#2C2724] space-y-5">
          {/* Camera Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#2C2724]">
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-200">
              <QrCode className="w-4 h-4 text-[#D4AF37]" />
              <span>Live QR Scanner</span>
            </div>
            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="px-4 py-2 rounded-xl bg-red-950/60 border border-red-800/60 text-red-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <CameraOff className="w-4 h-4" />
                <span>Stop Camera</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!cameraSupported}
                onClick={startCameraScanner}
                className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#C59A3F] text-[#0E0B09] text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Camera className="w-4 h-4" />
                <span>Start Camera Scan</span>
              </button>
            )}
          </div>

          {cameraActive && (
            <div className="rounded-xl overflow-hidden border border-[#D4AF37]/40 bg-black aspect-video max-h-72 mx-auto">
              <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
            </div>
          )}

          {/* Manual Booking Code Entry */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              performCheckIn(codeInput);
            }}
            className="space-y-2"
          >
            <label className="block text-xs font-bold uppercase tracking-wider text-stone-300">
              Manual Booking Reference or QR Payload
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="EYB-10245 or EYOB:EYB-10245:..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-[#0E0B09] border border-[#2C2724] text-sm font-mono text-[#FAF7F2] focus:border-[#D4AF37] outline-none"
              />
              <button
                type="submit"
                disabled={checkingIn || !codeInput.trim()}
                className="px-6 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#C59A3F] text-[#0E0B09] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <UserCheck className="w-4 h-4" />
                <span>{checkingIn ? 'Checking In...' : 'Check In Guest'}</span>
              </button>
            </div>
          </form>

          {error && (
            <div className="p-3.5 rounded-xl bg-red-950/30 border border-red-800/50 text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Instant Green Luxury Confirmation Card */}
        {checkedBooking && (
          <div className="bg-emerald-950/30 border border-emerald-600/50 rounded-2xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-emerald-800/40">
              <div className="flex items-center gap-2.5 text-emerald-300">
                <CheckCircle2 className="w-6 h-6" />
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#FAF7F2]">
                    Guest Checked In ({checkedBooking.bookingNumber})
                  </h2>
                  <p className="text-xs text-emerald-300/90">
                    Status transitioned to IN_PROGRESS
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-600/20 text-emerald-300 border border-emerald-500/40 text-xs font-bold uppercase">
                {checkedBooking.paymentStatus || 'VERIFIED'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-stone-400 block">Client</span>
                <p className="font-bold text-sm text-[#FAF7F2]">
                  {checkedBooking.customer
                    ? `${checkedBooking.customer.firstName} ${checkedBooking.customer.lastName}`
                    : 'Guest'}
                </p>
                <p className="text-stone-400 font-mono">{checkedBooking.customer?.phone}</p>
              </div>
              <div>
                <span className="text-stone-400 block">Branch & Deposit</span>
                <p className="font-bold text-sm text-[#FAF7F2]">{checkedBooking.branch?.name}</p>
                <p className="text-[#D4AF37] font-mono">
                  Deposit: {Number(checkedBooking.depositRequired || 0).toLocaleString()} ETB
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-emerald-800/40">
              {(checkedBooking.items || []).map((it) => (
                <div
                  key={it.id}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-[#0E0B09]/70 border border-[#2C2724] text-xs"
                >
                  <div>
                    <span className="font-bold text-[#FAF7F2]">
                      {it.service?.name || it.serviceTitleSnapshot}
                    </span>
                    <span className="text-stone-400 block text-[11px]">
                      Specialist: {it.employee ? `${it.employee.firstName} ${it.employee.lastName}` : it.snapshotEmployeeName || 'Assigned'}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-[#D4AF37]">
                    {formatEthiopianTime(it.startTime, 'en')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default ReceptionCheckInPage;

