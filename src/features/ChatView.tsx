import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChevronLeft, Send, User, MoreVertical } from "lucide-react";

const ChatView: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [history, setHistory] = useState<any[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false); // Tambahan: Loading state
  const scrollRef = useRef<HTMLDivElement>(null);

  // Bersihkan nomor (hanya angka) untuk keperluan filter
  const senderNumber = (location.state?.sender || "").replace(/\D/g, "");
  const initialDeviceKey = location.state?.deviceKey || "";
  const senderName = location.state?.senderName || senderNumber;
  const deviceName = location.state?.deviceName || "Device";

  const fetchHistory = async () => {
    if (!senderNumber || !initialDeviceKey) return;
    try {
      const res = await fetch(`http://localhost:3000/api/messages/all`);
      if (res.ok) {
        const result = await res.json();
        const data = result.data || result;

        // FILTER: Pastikan perbandingan sangat fleksibel tapi akurat
        const filtered = data.filter((m: any) => {
          const dbSender = String(m.sender).replace(/\D/g, "");
          const dbKey = String(m.device_key);
          return dbSender === senderNumber && dbKey === initialDeviceKey;
        });

        // Urutkan berdasarkan ID atau Timestamp
        setHistory(filtered.sort((a: any, b: any) => a.id - b.id));
      }
    } catch (err) {
      console.error("Gagal ambil history:", err);
    }
  };

  useEffect(() => {
    fetchHistory();
    const interval = setInterval(fetchHistory, 3000);
    return () => clearInterval(interval);
  }, [senderNumber, initialDeviceKey]);

  useEffect(() => {
    // Scroll otomatis ke paling bawah
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isSending) return;

    setIsSending(true);
    const messageText = input; // Simpan teks pesan
    
    try {
      const res = await fetch("http://localhost:3000/send-message", { 
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: initialDeviceKey,
          to: senderNumber, // Gunakan nomor bersih
          msg: messageText,
        }),
      });

      if (res.ok) {
        setInput("");
        // Opsional: Langsung panggil fetch atau tunggu poling
        await fetchHistory();
      } else {
        const errorData = await res.json();
        alert("Gagal Kirim: " + (errorData.error || "Cek koneksi WA di server"));
      }
    } catch (err) {
      console.error("Network Error saat kirim pesan");
      alert("Terjadi kesalahan jaringan.");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-[#efeae2] dark:bg-[#0b141a] transition-colors overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between p-3 bg-white dark:bg-[#202c33] border-b dark:border-white/5 shadow-sm shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-1 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full text-gray-600 dark:text-gray-300">
            <ChevronLeft />
          </button>
          <div className="w-10 h-10 rounded-full bg-indigo-500 flex items-center justify-center text-white font-bold shadow-inner">
            <User size={22} />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold dark:text-gray-100 truncate">{senderName}</h3>
            <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold uppercase tracking-tight">
              Via: {deviceName}
            </p>
          </div>
        </div>
        <button className="p-2 text-gray-500 dark:text-gray-400">
          <MoreVertical size={20} />
        </button>
      </header>

      {/* Chat Area */}
      <main className="flex-1 overflow-y-auto p-4 space-y-2 relative">
        <div className="absolute inset-0 opacity-[0.06] pointer-events-none bg-[url('https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png')] bg-repeat"></div>
        
        <div className="relative z-10 space-y-3">
          {history.length > 0 ? (
            history.map((msg) => (
              <div key={msg.id} className={`flex ${msg.is_me === 1 ? "justify-end" : "justify-start"}`}>
                <div className={`px-3 py-1.5 rounded-lg max-w-[85%] shadow-sm ${
                  msg.is_me === 1 
                    ? "bg-[#d9fdd3] dark:bg-[#005c4b] text-gray-800 dark:text-gray-100 rounded-tr-none" 
                    : "bg-white dark:bg-[#202c33] text-gray-800 dark:text-gray-100 rounded-tl-none"
                }`}>
                  <p className="text-sm leading-relaxed">{msg.message_text}</p>
                  <p className="text-[9px] text-right opacity-60 mt-0.5">
                    {new Date(msg.received_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
              </div>
            ))
          ) : (
            <div className="flex justify-center mt-10">
               <span className="bg-white/50 dark:bg-black/20 text-[10px] px-3 py-1 rounded-full uppercase tracking-widest text-gray-500 dark:text-gray-400">Belum ada riwayat chat</span>
            </div>
          )}
          <div ref={scrollRef} className="h-1" />
        </div>
      </main>

      {/* Input */}
      <footer className="p-3 bg-[#f0f2f5] dark:bg-[#202c33] shrink-0">
        <form onSubmit={handleSend} className="max-w-4xl mx-auto flex gap-2">
          <div className="flex-1 bg-white dark:bg-[#2a3942] rounded-full px-4 flex items-center shadow-sm">
             <input
                className="w-full bg-transparent border-none py-2.5 text-sm outline-none dark:text-white"
                placeholder="Ketik pesan..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                disabled={isSending}
              />
          </div>
          <button 
            type="submit" 
            disabled={!input.trim() || isSending} 
            className="p-3 bg-emerald-600 dark:bg-[#00a884] rounded-full text-white shadow-md transition-transform active:scale-90 disabled:opacity-50"
          >
            {isSending ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <Send size={20} />
            )}
          </button>
        </form>
      </footer>
    </div>
  );
};

export default ChatView;