import { useState } from 'react';

interface EventLogProps {
  events: any[];
}

export const EventLog = ({ events }: EventLogProps) => {
  // ✅ เพิ่ม State สำหรับเปิด/ปิด Modal
  const [showAllModal, setShowAllModal] = useState(false);

  return (
    <>
      <div className="bg-white rounded-xl shadow-sm border h-full flex flex-col overflow-hidden">
        {/* Header ส่วนหัว */}
        <div className="p-4 border-b flex justify-between items-center bg-white shrink-0">
          <div className="flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-slate-500">
              <path fillRule="evenodd" d="M2.25 12c0-5.385 4.365-9.75 9.75-9.75s9.75 4.365 9.75 9.75-4.365 9.75-9.75 9.75S2.25 17.385 2.25 12zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd" />
            </svg>
            <h3 className="font-bold text-slate-700">Abnormal Events Log</h3>
          </div>
          
          <div className="flex items-center gap-3">
              <span className="bg-slate-100 text-slate-500 text-xs px-2 py-1 rounded-full font-medium">
                  {events.length} records
              </span>
              
              {/* ✅ กดปุ่มแล้วเปิด Modal */}
              <button 
                onClick={() => setShowAllModal(true)}
                className="text-sm text-blue-600 hover:text-blue-800 font-medium hover:underline"
              >
                  View All
              </button>
          </div>
        </div>

        {/* Table Content (ตัวอย่างย่อใน Dashboard) */}
        <div className="flex-1 overflow-y-auto min-h-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 sticky top-0 z-10">
              <tr>
                <th className="p-3 font-semibold w-24">TIME</th>
                <th className="p-3 font-semibold">EVENT</th>
                <th className="p-3 font-semibold text-right">SENSOR VALUES</th> 
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.length === 0 ? (
                  <tr>
                      <td colSpan={3} className="p-8 text-center text-slate-400">
                          No abnormal events detected.
                      </td>
                  </tr>
              ) : (
                  events.map(e => (
                    <tr key={e.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-mono text-slate-600 align-top">{e.time}</td>
                      <td className="p-3 align-top">
                          <span className="text-red-600 font-medium bg-red-50 px-2 py-0.5 rounded text-xs">
                              {e.type}
                          </span>
                      </td>
                      <td className="p-3 text-right font-mono text-slate-600 text-xs align-top">
                          {e.value}
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ✅ Modal แสดงประวัติทั้งหมด (Full History) */}
      {showAllModal && (
        <div className="fixed inset-0 bg-black/60 z-[9999] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl h-[80vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="p-5 border-b flex justify-between items-center bg-slate-50 rounded-t-xl">
              <div>
                <h2 className="text-xl font-bold text-slate-800">All Abnormal Events History</h2>
                <p className="text-sm text-slate-500 mt-1">Total {events.length} records found in this session.</p>
              </div>
              <button 
                onClick={() => setShowAllModal(false)}
                className="p-2 hover:bg-slate-200 rounded-full text-slate-500 transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-6 h-6">
                  <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                </svg>
              </button>
            </div>

            {/* Modal Content (Table ใหญ่) */}
            <div className="flex-1 overflow-auto p-0">
               <table className="w-full text-left text-sm">
                <thead className="bg-slate-100 text-slate-600 sticky top-0 z-10 shadow-sm">
                  <tr>
                    <th className="p-4 font-semibold w-32 border-b">TIME</th>
                    <th className="p-4 font-semibold border-b">EVENT TYPE</th>
                    <th className="p-4 font-semibold text-right border-b">DETAILED VALUES</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {events.length === 0 ? (
                      <tr><td colSpan={3} className="p-10 text-center text-slate-400">No records found.</td></tr>
                  ) : (
                      events.map(e => (
                        <tr key={e.id} className="hover:bg-blue-50 transition-colors odd:bg-white even:bg-slate-50/50">
                          <td className="p-4 font-mono text-slate-700 font-medium">{e.time}</td>
                          <td className="p-4">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-700 border border-red-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse"></span>
                                {e.type}
                              </span>
                          </td>
                          <td className="p-4 text-right font-mono text-slate-600">
                              {e.value}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t bg-slate-50 rounded-b-xl flex justify-end">
              <button 
                onClick={() => setShowAllModal(false)}
                className="px-6 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-900 font-medium transition-colors shadow-sm"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}
    </>
  );
};