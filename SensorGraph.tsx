import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine 
} from 'recharts';

interface SensorGraphProps {
  title: string;
  data: any[];
  color?: string;
}

export const SensorGraph = ({ title, data, color = "#2563eb" }: SensorGraphProps) => {
  const isAcc = title.toLowerCase().includes("accelerometer");
  const label = isAcc ? "Accelerometer" : "Gyroscope";
  const unit = isAcc ? "G" : "deg/s";
  
  const currentValue = data.length > 0 ? data[data.length - 1].value.toFixed(2) : "0.00";

  return (
    <div className="bg-white p-5 rounded-xl shadow-sm border h-full flex flex-col">
      
      {/* Header */}
      <div className="flex justify-between items-end mb-4 px-1">
        <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }}></div>
            <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wider">{label}</h3>
        </div>
        <div className="text-right leading-none">
            <span className="text-2xl font-mono font-bold text-slate-800">{currentValue}</span>
            <span className="text-xs text-slate-400 ml-1 font-medium uppercase">{unit}</span>
        </div>
      </div>

      {/* Graph Area */}
      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          {/* 1. ปรับ margin ให้พอดีๆ ไม่ต้องเยอะเวอร์ (ขวา 20, ซ้าย 10, ล่าง 30) */}
          <LineChart data={data} margin={{ top: 5, right: 20, left: 10, bottom: 30 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            
            <XAxis 
              dataKey="time" 
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 10, fill: '#94a3b8', fontFamily: 'monospace' }} 
              tickMargin={10} 
              
              // ✅ พระเอกของเรา: padding ซ้ายขวา 30 เพื่อกันที่ให้ตัวหนังสือหัวท้ายไม่ตกขอบ
              padding={{ left: 30, right: 30 }} 
              
              // ปรับ minTickGap เป็น 40-50 ให้พอดีๆ ไม่ถี่จนตาลาย
              minTickGap={50} 
              interval="preserveStartEnd"
            />

            <YAxis domain={['auto', 'auto']} hide={true} />

            <Tooltip 
              contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
              itemStyle={{ color: '#64748b', fontSize: '12px', fontFamily: 'monospace' }}
              formatter={(value: number) => [value.toFixed(2), unit]}
              labelStyle={{ color: '#94a3b8', marginBottom: '4px' }}
              cursor={{ stroke: '#cbd5e1', strokeWidth: 1 }}
            />

            {isAcc && <ReferenceLine y={1} stroke="#e2e8f0" strokeDasharray="3 3" />}

            <Line 
              type="monotone" 
              dataKey="value" 
              stroke={color} 
              strokeWidth={2} 
              dot={false} 
              isAnimationActive={false} 
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};