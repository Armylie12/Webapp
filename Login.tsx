import { useState } from 'react';
import { BrandingHeader } from './ui/BrandingHeader';

interface LoginProps {
  onLoginSuccess: (token: string, username: string) => void;
}

export const Login = ({ onLoginSuccess }: LoginProps) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const formData = new URLSearchParams();
    formData.append('username', username);
    formData.append('password', password);

try {
      // ✅ แก้เป็น IP เครื่อง Server
      const res = await fetch('http://192.168.0.25:8000/token', { 
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData,
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      onLoginSuccess(data.access_token, username);
    } catch {
      setError('Invalid username or password');
    }
  };

  return (
    <div className="flex h-screen items-center justify-center bg-slate-100">
      {/* เพิ่มความกว้างอีกนิด w-[500px] เพื่อให้โลโก้มีที่หายใจ ไม่อึดอัด */}
      <div className="bg-white p-8 rounded-xl shadow-lg w-[500px] border border-slate-200">
        
        {/* ✅ ส่วนหัวโลโก้ (จัดชิดซ้ายขวา ฐานเท่ากัน) */}
        <div className="mb-8 w-full px-1">
           <BrandingHeader variant="login" />
        </div>

        {error && <div className="bg-red-50 text-red-600 p-2 rounded mb-4 text-sm text-center">{error}</div>}
        
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1">Username</label>
            <input type="text" className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition" 
              value={username} onChange={(e) => setUsername(e.target.value)} required placeholder="Enter username" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-600 mb-1">Password</label>
            <input type="password" className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition" 
              value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="Enter password" />
          </div>
          <button type="submit" className="w-full bg-blue-600 text-white p-3 rounded-lg font-bold hover:bg-blue-700 transition shadow-md mt-2">
            Sign In
          </button>
        </form>
      </div>
    </div>
  );
};