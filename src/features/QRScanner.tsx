import React, { useState, useEffect, useRef } from "react";
import {
  Plus,
  Copy,
  X,
  Trash2,
  Loader2,
  CheckCircle2,
  Smartphone,
  Moon,
  Sun,
  LayoutDashboard,
  RefreshCw,
  Clock
} from "lucide-react";
import Swal from "sweetalert2";
import withReactContent from "sweetalert2-react-content";
import toast, { Toaster } from 'react-hot-toast';

const UnifiedDeviceManager: React.FC = () => {
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("theme") === "dark");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [scanStatus, setScanStatus] = useState<"default" | "loading" | "waiting_qr" | "connected" | "expired">("default");
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [currentDeviceKey, setCurrentDeviceKey] = useState<string | null>(null);
  const [devices, setDevices] = useState<any[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [timeLeft, setTimeLeft] = useState(60); 

  const MySwal = withReactContent(Swal);
  const API_BASE = "http://localhost:3000";

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  }, [darkMode]);

  useEffect(() => {
    let timerId: any;
    if (scanStatus === "waiting_qr" && timeLeft > 0) {
      timerId = setInterval(() => setTimeLeft(prev => prev - 1), 1000);
    } else if (timeLeft === 0 && scanStatus === "waiting_qr") {
      setScanStatus("expired");
      setQrCode(null);
    }
    return () => clearInterval(timerId);
  }, [timeLeft, scanStatus]);

  const fetchAllDevices = async () => {
    try {
      const res = await fetch(`${API_BASE}/devices`);
      const data = await res.json();
      setDevices(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Fetch Error:", err);
    } finally {
      setLoadingList(false);
    }
  };

  const handleAddDevice = async () => {
    if (!name) return toast.error("Nama perangkat wajib diisi");
    setScanStatus("loading");
    setQrCode(null);
    setTimeLeft(60); 

    try {
      const res = await fetch(`${API_BASE}/devices/add`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, server_id: 1 }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCurrentDeviceKey(data.device_key);
        setScanStatus("waiting_qr");
        fetchAllDevices();
      } else {
        toast.error(data.error || "Gagal membuat device");
        setScanStatus("default");
      }
    } catch (err) {
      toast.error("Gagal menghubungi server");
      setScanStatus("default");
    }
  };

  // --- FIX LOGIKA POLLING ---
  useEffect(() => {
    fetchAllDevices();
    let interval: any;

    if (scanStatus === "waiting_qr" && currentDeviceKey) {
      interval = setInterval(async () => {
        try {
          // 1. Cek Status Koneksi Dulu (Prioritas)
          const resList = await fetch(`${API_BASE}/devices`);
          const dataList = await resList.json();
          const found = dataList.find((d: any) => d.device_key === currentDeviceKey && d.status === "connected");

          if (found) {
            setScanStatus("connected");
            setQrCode(null);
            clearInterval(interval); // Stop polling
            fetchAllDevices(); // Refresh list perangkat
            
            // Tutup modal otomatis setelah 2 detik
            setTimeout(() => {
              setIsModalOpen(false);
              setScanStatus("default");
              setName("");
            }, 2500);
            return; 
          }

          // 2. Ambil QR hanya jika status BELUM connected
          // Dibungkus try-catch agar jika 404 (QR dihapus backend) tidak mematikan interval
          try {
            const resQr = await fetch(`${API_BASE}/devices/qr/${currentDeviceKey}`);
            if (resQr.ok) {
              const qrData = await resQr.json();
              if (qrData.qr) setQrCode(qrData.qr);
            }
          } catch (qrErr) {
            // Abaikan error QR, biarkan interval tetap jalan untuk cek status
          }
          
        } catch (e) { 
          console.error("Polling error:", e); 
        }
      }, 3000); // Polling setiap 3 detik agar tidak membebani server
    }

    return () => clearInterval(interval);
  }, [scanStatus, currentDeviceKey]);

  const handleDeleteDevice = async (deviceKey: string, deviceName: string) => {
    const result = await MySwal.fire({
      title: "Hapus Perangkat?",
      text: `Sesi ${deviceName} akan dihentikan.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: darkMode ? "#3b82f6" : "#000",
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      background: darkMode ? "#1e293b" : "#fff",
      color: darkMode ? "#f1f5f9" : "#0f172a",
    });

    if (result.isConfirmed) {
      try {
        await fetch(`${API_BASE}/devices/${deviceKey}`, { method: "DELETE" });
        toast.success("Berhasil dihapus");
        fetchAllDevices();
      } catch (error) {
        toast.error("Koneksi gagal");
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] dark:bg-[#0f172a] text-slate-800 dark:text-slate-200 font-sans transition-colors duration-300">
      <Toaster 
        toastOptions={{
          style: darkMode ? { background: '#1e293b', color: '#fff', border: '1px solid #334155' } : {}
        }}
      />
      
      <div className="max-w-4xl mx-auto px-6 py-12">
        <nav className="flex items-center justify-between mb-12">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 p-2 rounded-lg text-white">
              <LayoutDashboard size={20} />
            </div>
            <span className="font-bold tracking-tight text-xl dark:text-white">Satu<span className="text-blue-600">Pintu</span></span>
          </div>
          
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setDarkMode(!darkMode)}
              className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm"
            >
              {darkMode ? <Sun size={20} className="text-yellow-400" /> : <Moon size={20} className="text-slate-500" />}
            </button>
            <button 
              onClick={() => { setIsModalOpen(true); setScanStatus("default"); setTimeLeft(60); }}
              className="inline-flex items-center gap-2 bg-slate-900 dark:bg-blue-600 text-white px-5 py-2.5 rounded-md text-sm font-medium transition-all shadow-lg"
            >
              <Plus size={18} /> Add Device
            </button>
          </div>
        </nav>

        <div className="grid gap-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs bg-slate-200 dark:bg-slate-800 px-2 py-1 rounded-md font-bold text-slate-500">{devices.length} Total</span>
          </div>

          {loadingList ? (
            <div className="flex justify-center py-20"><Loader2 className="animate-spin text-blue-500" /></div>
          ) : (
            devices.map((device) => (
              <div key={device.id} className="bg-white dark:bg-slate-800 p-5 rounded-md border border-slate-100 dark:border-slate-700 flex items-center justify-between group">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${device.status === 'connected' ? 'bg-green-50 dark:bg-green-500/10 text-green-600' : 'bg-slate-50 dark:bg-slate-700 text-slate-400'}`}>
                    <Smartphone size={24} />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white">{device.device_name}</h3>
                    <div className="flex items-center gap-2 text-xs">
                      <span className={`font-bold uppercase tracking-wider ${device.status === 'connected' ? 'text-green-500' : 'text-slate-400'}`}>
                        ● {device.status}
                      </span>
                      <span className="text-slate-300 dark:text-slate-600">|</span>
                      <span className="text-slate-500 dark:text-slate-400 font-mono">{device.phone_number || 'No Number'}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                   <button onClick={() => { navigator.clipboard.writeText(device.device_key); toast.success("Copied!"); }} className="p-2 text-slate-400 hover:text-blue-500"><Copy size={18}/></button>
                   <button onClick={() => handleDeleteDevice(device.device_key, device.device_name)} className="p-2 text-slate-400 hover:text-red-500"><Trash2 size={18}/></button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-md shadow-2xl p-8 relative border border-white/10 overflow-hidden">
            <button onClick={() => setIsModalOpen(false)} className="absolute top-6 right-6 text-slate-400 hover:text-slate-600 dark:hover:text-white">
              <X size={20} />
            </button>

            {scanStatus === "default" && (
              <div className="py-2">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-1">New Connection</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-8">Enter name for WhatsApp instance.</p>
                <input 
                  type="text" autoFocus className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md outline-none text-sm mb-6 dark:text-white"
                  placeholder="e.g. Sales" value={name} onChange={(e) => setName(e.target.value)}
                />
                <button onClick={handleAddDevice} className="w-full py-4 bg-blue-600 text-white rounded-md font-bold text-sm">
                  Create & Generate QR
                </button>
              </div>
            )}

            {(scanStatus === "waiting_qr" || scanStatus === "loading") && (
              <div className="text-center py-2 flex flex-col items-center">
                <h3 className="text-lg font-bold mb-1 dark:text-white">Link Device</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-8 font-medium">Buka WhatsApp &gt; Perangkat Tertaut</p>
                
                <div className="relative bg-white p-4 rounded-3xl shadow-inner border border-slate-50 mb-6">
                  {qrCode ? (
                    <>
                      <img src={qrCode} alt="QR" className="w-48 h-48 rounded-lg animate-in zoom-in duration-300" />
                      <div className="absolute bottom-0 left-0 h-1 bg-blue-600 transition-all duration-1000" style={{ width: `${(timeLeft/60)*100}%` }} />
                    </>
                  ) : (
                    <div className="w-48 h-48 flex flex-col items-center justify-center gap-3">
                      <Loader2 className="animate-spin text-blue-500" size={32} />
                      <span className="text-[10px] text-slate-400">LOADING QR...</span>
                    </div>
                  )}
                </div>
                
                <div className="flex items-center gap-4 text-xs font-bold uppercase tracking-widest px-4 py-2 bg-slate-50 dark:bg-slate-800 rounded-2xl w-full justify-center">
                   <div className="flex items-center gap-2 text-blue-600">
                      <div className="w-2 h-2 bg-current rounded-full animate-ping" />
                      <span>Scanning...</span>
                   </div>
                   <div className="text-slate-300 dark:text-slate-600">|</div>
                   <div className={`flex items-center gap-2 ${timeLeft < 15 ? 'text-red-500 animate-pulse' : 'text-slate-500'}`}>
                      <Clock size={14}/>
                      <span>00:{timeLeft < 10 ? `0${timeLeft}` : timeLeft}</span>
                   </div>
                </div>
              </div>
            )}

            {scanStatus === "expired" && (
              <div className="text-center py-6 animate-in zoom-in">
                <div className="w-16 h-16 bg-amber-500 text-white rounded-full flex items-center justify-center mx-auto mb-6">
                  <RefreshCw size={32} />
                </div>
                <h2 className="text-xl font-bold dark:text-white mb-2">QR Code Expired</h2>
                <button onClick={handleAddDevice} className="w-full py-4 bg-blue-600 text-white rounded-md font-bold text-sm">
                  Regenerate QR
                </button>
              </div>
            )}

            {scanStatus === "connected" && (
              <div className="text-center py-10 animate-in zoom-in duration-300">
                <div className="w-20 h-20 bg-green-500 text-white rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-green-500/20">
                  <CheckCircle2 size={40} />
                </div>
                <h2 className="text-2xl font-bold dark:text-white">Connected!</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">Device is ready to use.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default UnifiedDeviceManager;