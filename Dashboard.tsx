import { useState, useEffect, useRef } from 'react';
import { Patient } from '@/types/patient';
import { SensorGraph } from './SensorGraph';
import { EventLog } from './EventLog';
import { Login } from '../Login';
import { UserMenu } from '../UserMenu';
import { ProfileSettingsModal } from '../ProfileSettingsModal';
import { BrandingHeader } from '../ui/BrandingHeader';

// ✅ URL ของ Python Backend (FastAPI) อัปเดตเป็น .25 แล้ว
const API_URL = "http://192.168.0.25:8000";

const calculateSD = (arr: number[]) => {
  if (arr.length < 2) return 0;
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  const variance = arr.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / arr.length;
  return Math.sqrt(variance);
};

const calculateBMI = (weight: number, height: number) => {
  if (!weight || !height || height === 0) return '-';
  const heightInMeters = height / 100;
  const bmi = weight / (heightInMeters * heightInMeters);
  return bmi.toFixed(1);
};

export const Dashboard = () => {
  const [token, setToken] = useState<string | null>(null);
  const [username, setUsername] = useState<string>('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [accData, setAccData] = useState<any[]>([]);
  const [gyroData, setGyroData] = useState<any[]>([]);
  const [status, setStatus] = useState("Waiting...");
  
  // สถานะความเสี่ยง (จะถูกอัปเดตโดย AI)
  const [currentRisk, setCurrentRisk] = useState<string>('Normal'); 
  const [currentSVM, setCurrentSVM] = useState<number>(0.0);
  const [aiConfidence, setAiConfidence] = useState<string>("0"); 
  const [events, setEvents] = useState<any[]>([]);

  // AI Buffer System
  const rawDataBuffer = useRef<any[]>([]); 
  const secondsBuffer = useRef<any[]>([]); 

  // Modal States
  const [showModal, setShowModal] = useState(false);
  const [isViewMode, setIsViewMode] = useState(true);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [form, setForm] = useState({ id: '', name: '', age: '', gender: 'Male', weight: '', height: '', treatmentHistory: '', image: '' });

  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedUsername = localStorage.getItem('username');
    if (savedToken && savedUsername) {
      setToken(savedToken);
      setUsername(savedUsername);
    }
    setIsLoading(false);
  }, []);

  const handleLoginSuccess = (t: string, u: string) => {
    setToken(t);
    setUsername(u);
    localStorage.setItem('token', t);
    localStorage.setItem('username', u);
  };

  const handleLogout = () => {
    setToken(null);
    localStorage.removeItem('token');
    localStorage.removeItem('username');
  };

  const authFetch = (url: string, opts: any = {}) =>
    fetch(url, { ...opts, headers: { ...opts.headers, 'Authorization': `Bearer ${token}` } });

  const loadData = async () => {
    if (!token) return;
    try {
      const res = await authFetch(`${API_URL}/api/patients`);
      if (res.status === 401) { handleLogout(); return; }
      const data = await res.json();
      const formatted = data.map((p: any) => ({
        ...p, treatmentHistory: p.treatment_history || '', riskLevel: p.risk_level || 'Low', image: p.image || ''
      }));
      setPatients(formatted);
      if (!selectedId && formatted.length > 0) setSelectedId(formatted[0].id);
    } catch (e) { }
  };

  // 🤖 ฟังก์ชันส่งข้อมูลให้ AI ทำนาย
  const predictRisk = async (sixSecondsData: any[]) => {
    try {
        const response = await fetch(`${API_URL}/predict`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ raw_windows: sixSecondsData })
        });
        
        const result = await response.json();
        
        if (result.status === "success") {
            const riskClass = String(result.risk); 
            const conf = result.confidence;

            console.log(`🧠 AI Prediction Class: ${riskClass} (${conf}%)`);
            setAiConfidence(conf);

            let uiRisk = 'Normal';
            let logType = '';

            if (riskClass === '0') {
               uiRisk = 'Normal';
            } 
            else if (riskClass === '1') {
               uiRisk = 'Risk';
            } 
            else if (riskClass === '2') {
               uiRisk = 'High Risk';
               logType = 'Predicted High Risk (Class 2)';
            }

            setCurrentRisk(uiRisk); 

            if (uiRisk === 'High Risk') {
               const time = new Date().toLocaleTimeString();
               setEvents(prev => {
                  if (prev.length > 0 && prev[0].time === time) return prev;
                  return [{ 
                      id: Date.now(), time, type: logType, value: `Class 2 | Conf: ${conf}%`
                  }, ...prev].slice(0, 50);
               });
            }
        }
    } catch (error) {
        console.error("AI Server Error:", error);
    }
  };

  useEffect(() => { if (token) loadData(); }, [token]);

  // ⚡ Main Loop: Sliding Window Logic
  useEffect(() => {
    if (!token) return;
    
    const interval = setInterval(async () => {
      try {
        const res = await authFetch(`${API_URL}/api/data`);
        if (res.status === 401) return;
        const data = await res.json();
        setStatus(data.status);

        if (data.status === "Connected" && selectedId) {
           const time = new Date().toLocaleTimeString();
           const accSVM = data.acc_svm;   
           const gyroSVM = data.gyro_svm; 
           setCurrentSVM(accSVM);

           setAccData(p => [...p, { time, value: accSVM }].slice(-600));
           setGyroData(p => [...p, { time, value: gyroSVM }].slice(-600));

           const newDataPoint = { 
               acc_x: data.acc_x, acc_y: data.acc_y, acc_z: data.acc_z,
               gyro_x: data.gyro_x, gyro_y: data.gyro_y, gyro_z: data.gyro_z 
           };
           rawDataBuffer.current.push(newDataPoint);

           if (rawDataBuffer.current.length >= 25) {
               const oneSecondChunk = [...rawDataBuffer.current];
               rawDataBuffer.current = [];
               secondsBuffer.current.push(oneSecondChunk);
               
               if (secondsBuffer.current.length > 6) {
                   secondsBuffer.current.shift(); 
               }

               if (secondsBuffer.current.length === 6) {
                   predictRisk(secondsBuffer.current);
               }
           }
        }
      } catch {}
    }, 40);
    return () => clearInterval(interval);
  }, [selectedId, token]);

  const openView = (p: Patient) => { setIsEdit(true); setIsViewMode(true); setForm({ id: p.id, name: p.name, age: p.age.toString(), gender: p.gender, weight: p.weight?.toString() || '', height: p.height?.toString() || '', treatmentHistory: p.treatmentHistory, image: p.image || '' }); setShowModal(true); };
  const openCreate = () => { setIsEdit(false); setIsViewMode(false); setForm({ id: '', name: '', age: '', gender: 'Male', weight: '', height: '', treatmentHistory: '', image: '' }); setShowModal(true); };
  
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => { const file = e.target.files?.[0]; if (file) { const reader = new FileReader(); reader.onloadend = () => { setForm({ ...form, image: reader.result as string }); }; reader.readAsDataURL(file); } };
  
  const handleSave = async () => { if (!form.name || !form.age) return alert("Please fill in all required fields."); const payload = { id: isEdit ? form.id : Date.now().toString(), name: form.name, age: parseInt(form.age), gender: form.gender, weight: parseFloat(form.weight) || 0, height: parseFloat(form.height) || 0, hn: isEdit ? patients.find(p => p.id === form.id)?.hn : `HN-${Math.floor(Math.random() * 9999)}`, treatment_history: form.treatmentHistory, risk_level: 'Low', image: form.image }; await authFetch(`${API_URL}/api/patients${isEdit ? '/' + form.id : ''}`, { method: isEdit ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); await loadData(); setShowModal(false); };
  const handleDelete = async (id: string) => { if (confirm("⚠️ Are you sure you want to delete this patient permanently?")) { await authFetch(`${API_URL}/api/patients/${id}`, { method: 'DELETE' }); await loadData(); setSelectedId(null); setShowModal(false); } };

  if (isLoading) return <div className="h-screen flex items-center justify-center text-slate-400">Loading...</div>;
  if (!token) return <Login onLoginSuccess={handleLoginSuccess} />;

  const sel = patients.find(p => p.id === selectedId);

  return (
    <div className="flex h-screen bg-slate-50 font-sans overflow-hidden">
      <div className={`${isSidebarOpen ? 'w-72 border-r' : 'w-0 border-none'} bg-white flex flex-col z-10 shadow-sm shrink-0 transition-all duration-300 overflow-hidden`}>
        <div className="p-4 border-b flex justify-between items-center bg-slate-100 h-16 min-w-[288px]">
          <h2 className="font-bold text-slate-700">Patient List</h2>
          <button onClick={openCreate} className="bg-blue-600 text-white px-2 py-1 rounded text-xs hover:bg-blue-700 font-medium">+ New</button>
        </div>
        <div className="flex-1 overflow-y-auto min-w-[288px]">
          {patients.map(p => (
            <div key={p.id} onClick={() => setSelectedId(p.id)} className={`p-4 border-b cursor-pointer transition group ${selectedId === p.id ? 'bg-blue-50 border-l-4 border-l-blue-600' : 'hover:bg-slate-50'}`}>
              <div className="flex justify-between items-center">
                <div className="font-medium text-slate-800 truncate pr-2">{p.name}</div>
                <button onClick={(e) => { e.stopPropagation(); openView(p); }} className="px-3 py-1 bg-white hover:bg-slate-50 text-slate-600 hover:text-blue-600 border border-slate-200 text-xs font-medium rounded shadow-sm transition-all flex items-center gap-1">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3 h-3"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                  View
                </button>
              </div>
              <div className="text-xs text-slate-500 mt-1 flex justify-between">{p.hn} {selectedId === p.id && currentRisk === 'High Risk' && <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <div className="h-20 bg-white border-b px-6 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-4">
            <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 rounded-full hover:bg-slate-100 text-slate-600 transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" /></svg>
            </button>
            <BrandingHeader variant="dashboard" />
          </div>
          <div className="flex items-center gap-4">
            <div className={`px-3 py-1 rounded-full text-xs font-medium border flex items-center gap-2 ${status === 'Connected' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
              <span className={`w-2 h-2 rounded-full ${status === 'Connected' ? 'bg-green-500' : 'bg-red-500'}`}></span>
              Status: {status}
            </div>
            <UserMenu username={username} onLogout={handleLogout} onOpenProfile={() => setShowProfileModal(true)} />
          </div>
        </div>

        <div className="flex-1 flex flex-col p-4 gap-4 overflow-hidden">
          {sel ? (
            <>
              <div className="grid grid-cols-12 gap-4 h-[240px] shrink-0">
                <div className="col-span-8 bg-white p-6 rounded-xl shadow-sm border relative flex flex-col justify-between">
                  <div>
                    <h1 className="text-2xl font-bold text-slate-800">{sel.name}</h1>
                    <div className="flex flex-wrap gap-x-6 gap-y-2 mt-2 text-sm text-slate-600">
                      <span> Age: {sel.age}</span>
                      <span> Gender: {sel.gender}</span>
                      <span> Height: {sel.height || '-'} cm</span>
                      <span> Weight: {sel.weight || '-'} kg</span>
                      <span className="font-medium text-slate-700"> BMI: {calculateBMI(sel.weight, sel.height)}</span>
                      <span className="text-slate-400 ml-2">{sel.hn}</span>
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded border border-slate-200 h-24 overflow-y-auto">
                    <span className="font-semibold text-slate-700 block text-xs mb-1"> Medical History:</span>
                    <p className="text-slate-600 text-sm whitespace-pre-wrap">{sel.treatmentHistory}</p>
                  </div>
                </div>
                
                <div className="col-span-4 h-full">
                  <div className={`h-full p-6 rounded-2xl border shadow-sm transition-all duration-300 flex flex-col justify-center ${currentRisk === 'High Risk' ? 'bg-red-50 border-red-100' : currentRisk === 'Risk' ? 'bg-yellow-50 border-yellow-100' : 'bg-green-50 border-green-100'}`}>
                    <div className="flex items-center gap-2 mb-2 opacity-70">
                      <span className={`text-xs font-bold uppercase tracking-wider ${currentRisk === 'High Risk' ? 'text-red-800' : currentRisk === 'Risk' ? 'text-yellow-800' : 'text-green-800'}`}>AI Risk Assessment</span>
                    </div>
                    
                    <div className="flex items-center gap-4">
                      <div className={`p-3 rounded-full shrink-0 ${currentRisk === 'High Risk' ? 'bg-red-100 text-red-600 animate-pulse' : currentRisk === 'Risk' ? 'bg-yellow-100 text-yellow-600' : 'bg-green-100 text-green-600'}`}>
                        {currentRisk === 'High Risk' ? (
                           <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-8 h-8"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>
                        ) : currentRisk === 'Risk' ? (
                           <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-8 h-8"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" /></svg>
                        ) : (
                           <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-8 h-8"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        )}
                      </div>
                      <div>
                        <h2 className={`text-2xl font-bold mb-0 leading-tight ${currentRisk === 'High Risk' ? 'text-red-700' : currentRisk === 'Risk' ? 'text-yellow-700' : 'text-green-700'}`}>
                          {currentRisk === 'High Risk' ? 'High Risk' : currentRisk === 'Risk' ? 'Risk' : 'Normal'}
                        </h2>
                        <p className={`text-xs font-medium ${currentRisk === 'High Risk' ? 'text-red-600' : currentRisk === 'Risk' ? 'text-yellow-600' : 'text-green-600'}`}>
                           Impact: {currentSVM.toFixed(2)} G
                        </p>
                      </div>
                    </div>
                    
                    <div className="mt-4">
                       <div className="flex justify-between text-xs font-medium text-slate-400 mb-1">
                         <span>AI Confidence</span>
                         <span>{aiConfidence}%</span>
                       </div>
                       <div className="h-1.5 bg-white/50 rounded-full overflow-hidden">
                         <div className={`h-full rounded-full transition-all duration-500 ${currentRisk === 'High Risk' ? 'bg-red-500' : currentRisk === 'Risk' ? 'bg-yellow-500' : 'bg-green-500'}`} style={{ width: `${Math.min(parseFloat(aiConfidence), 100)}%` }}></div>
                       </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex-1 grid grid-cols-12 gap-4 min-h-0 overflow-hidden">
                <div className="col-span-8 flex flex-col gap-4 h-full">
                  <div className="flex-1 min-h-0"><SensorGraph title="Accelerometer" data={accData} color="#3b82f6" /></div>
                  <div className="flex-1 min-h-0"><SensorGraph title="Gyroscope" data={gyroData} color="#f97316" /></div>
                </div>
                <div className="col-span-4 h-full min-h-0"><EventLog events={events} /></div>
              </div>
            </>
          ) : <div className="flex-1 flex items-center justify-center text-slate-400">Please select a patient</div>}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
          <div className="bg-white p-6 rounded-lg w-[480px] shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">{isViewMode ? 'Patient Details' : (isEdit ? 'Edit Patient' : 'Add New Patient')}</h3>
              {isViewMode && (
                <button onClick={() => setIsViewMode(false)} className="text-blue-600 hover:text-blue-800 text-sm font-medium flex items-center gap-1">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4"><path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" /></svg> Edit Info
                </button>
              )}
            </div>

            <div className="space-y-4">
              <div className="flex justify-center mb-4">
                {form.image ? <img src={form.image} alt="Patient" className="w-32 h-32 rounded-full object-cover border shadow-sm" /> : <div className="w-32 h-32 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 border">No Image</div>}
              </div>

              {!isViewMode && (
                <div className="flex justify-center">
                  <label className="cursor-pointer bg-slate-100 px-3 py-1 rounded text-sm text-slate-600 hover:bg-slate-200">
                    Change Photo <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                  </label>
                </div>
              )}

              {isViewMode ? (
                <div className="space-y-2 text-sm text-slate-700">
                  <p><span className="font-semibold w-24 inline-block">Name:</span> {form.name}</p>
                  <p><span className="font-semibold w-24 inline-block">Age:</span> {form.age}</p>
                  <p><span className="font-semibold w-24 inline-block">Gender:</span> {form.gender}</p>
                  <p><span className="font-semibold w-24 inline-block">Height:</span> {form.height} cm</p>
                  <p><span className="font-semibold w-24 inline-block">Weight:</span> {form.weight} kg</p>
                  <div className="pt-2 border-t mt-2">
                    <span className="font-semibold block mb-1">Medical History:</span>
                    <p className="text-slate-600 bg-slate-50 p-2 rounded">{form.treatmentHistory || "No history"}</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <input className="w-full border p-2 rounded" placeholder="Full Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                  <div className="flex gap-2">
                    <input className="w-1/3 border p-2 rounded" placeholder="Age" type="number" value={form.age} onChange={e => setForm({ ...form, age: e.target.value })} />
                    <select className="w-1/3 border p-2 rounded" value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })}>
                      <option value="Male">Male</option><option value="Female">Female</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input className="w-1/2 border p-2 rounded" placeholder="Height (cm)" type="number" value={form.height} onChange={e => setForm({ ...form, height: e.target.value })} />
                    <input className="w-1/2 border p-2 rounded" placeholder="Weight (kg)" type="number" value={form.weight} onChange={e => setForm({ ...form, weight: e.target.value })} />
                  </div>
                  <textarea className="w-full border p-2 rounded h-24" placeholder="Medical Condition..." value={form.treatmentHistory} onChange={e => setForm({ ...form, treatmentHistory: e.target.value })} />
                </div>
              )}
            </div>

            <div className="flex justify-between items-center mt-6 pt-4 border-t">
              <div>
                {!isViewMode && isEdit && <button onClick={() => handleDelete(form.id)} className="px-3 py-2 bg-red-50 text-red-600 hover:bg-red-100 rounded text-sm font-medium transition-colors">Delete</button>}
              </div>
              <div className="flex gap-2">
                <button onClick={() => { if (!isViewMode && isEdit) setIsViewMode(true); else setShowModal(false); }} className="px-4 py-2 text-slate-500 hover:bg-slate-100 rounded transition-colors">{isViewMode ? 'Close' : 'Cancel'}</button>
                {!isViewMode && <button onClick={handleSave} className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 shadow-sm font-medium transition-colors">{isEdit ? 'Save Changes' : 'Create'}</button>}
              </div>
            </div>
          </div>
        </div>
      )}
      {showProfileModal && <ProfileSettingsModal token={token} onClose={() => setShowProfileModal(false)} />}
    </div>
  );
};