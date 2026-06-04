"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "../utils/supabase"; 
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine
} from "recharts";

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    if (data.isProjection) return null;
    return (
      <div className="bg-white p-4 border border-slate-200 rounded-xl shadow-xl max-w-xs">
        <p className="font-bold text-slate-800 border-b pb-2 mb-2">{label}</p>
        <p className="text-blue-600 font-bold text-lg">{data.weight} kg</p>
        {data.calories > 0 && <p className="text-emerald-600 font-semibold">{data.calories} kcal</p>}
        {data.comment && (
          <div className="mt-2 text-sm text-slate-600 italic bg-slate-50 p-2 rounded-md">
            "{data.comment}"
          </div>
        )}
      </div>
    );
  }
  return null;
};

export default function Dashboard() {
  const [isMounted, setIsMounted] = useState(false);
  const [isLoading, setIsLoading] = useState(true); 
  const [logs, setLogs] = useState<any[]>([]);
  const [currentDate, setCurrentDate] = useState(new Date()); 
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedFullDate, setSelectedFullDate] = useState(""); 
  const [selectedDisplayDate, setSelectedDisplayDate] = useState(""); 
  const [selectedDbDate, setSelectedDbDate] = useState(""); 

  const [weightTimeframe, setWeightTimeframe] = useState("Months");
  const [isGraphExpanded, setIsGraphExpanded] = useState(false); 

  const [formData, setFormData] = useState({
    weight: "", calories: "", workout: "", water: false, slept7: false, wokeUp5: false, ran: false, feeling: "", food: "", comment: ""
  });

  // --- LOCKED IN STANDARDS ---
  const HEIGHT_M = 1.60;
  const TARGET_WEIGHT = 56.3; 

  useEffect(() => {
    setIsMounted(true);
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from('daily_logs')
      .select('*')
      .order('log_date', { ascending: true });

    if (error) {
      console.error("Error fetching logs:", error);
    } else if (data) {
      const formattedLogs = data.map(row => {
        const dateObj = new Date(row.log_date);
        return {
          dbDate: row.log_date,
          date: dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
          displayDate: dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          weight: row.current_weight,
          calories: row.calories_consumed,
          workout: row.workout_done,
          water: row.water_4l,
          slept7: row.slept_7h,
          wokeUp5: row.woke_up_5am,
          ran: row.ran_today,
          feeling: row.feeling,
          food: row.food_eaten,
          comment: row.general_comment
        };
      });
      setLogs(formattedLogs);
    }
    setIsLoading(false);
  };

  const currentYear = currentDate.getFullYear();
  const currentMonthIndex = currentDate.getMonth();
  const currentMonthName = currentDate.toLocaleString('default', { month: 'short' });
  const fullMonthName = currentDate.toLocaleString('default', { month: 'long' });
  
  const daysInMonth = new Date(currentYear, currentMonthIndex + 1, 0).getDate();
  const firstDayOfMonth = new Date(currentYear, currentMonthIndex, 1).getDay(); 
  const emptyDays = Array.from({ length: firstDayOfMonth }, (_, i) => i);
  const monthDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const prevMonth = () => setCurrentDate(new Date(currentYear, currentMonthIndex - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(currentYear, currentMonthIndex + 1, 1));

  // --- CALCULATION LOGIC ---
  const latestWeight = logs.length > 0 ? logs[logs.length - 1].weight : 0;
  
  const kgToLose = latestWeight > 0 ? (latestWeight - TARGET_WEIGHT) : 0;
  const gap = kgToLose > 0 ? kgToLose.toFixed(1) : "0.0";
  const currentBMI = latestWeight > 0 ? (latestWeight / (HEIGHT_M * HEIGHT_M)).toFixed(1) : "0.0";
  
  const targetWeeklyLoss = 0.5;
  const targetDailyLoss = parseFloat((targetWeeklyLoss / 7).toFixed(3)); 
  
  const weeksToTarget = kgToLose > 0 ? Math.ceil(kgToLose / targetWeeklyLoss) : 0;
  
  let exactTargetDate = "Goal Met!";
  if (weeksToTarget > 0) {
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + (weeksToTarget * 7)); 
    exactTargetDate = futureDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  
  const projectedTargetDate = `In ${weeksToTarget} Wks`;

  let paceStatus = null;
  if (logs.length >= 2) {
    const latestLog = logs[logs.length - 1];
    const prevLog = logs[logs.length - 2];
    
    const latestDate = new Date(latestLog.dbDate);
    const prevDate = new Date(prevLog.dbDate);
    const diffDays = Math.round(Math.abs(latestDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays > 0) {
      const expectedLoss = diffDays * targetDailyLoss;
      const actualLoss = prevLog.weight - latestLog.weight;
      const variance = actualLoss - expectedLoss;
      
      if (variance >= -0.01) { 
        paceStatus = {
          label: "Trending:",
          value: "On Track 🚀",
          subtext: variance > 0.05 ? `(Ahead by ${variance.toFixed(2)}kg)` : `(Perfect Pace)`,
          colorClass: "bg-emerald-50 border-emerald-100 text-emerald-600",
          valClass: "text-emerald-700"
        };
      } else {
        paceStatus = {
          label: "Trending:",
          value: "Lagging ⚠️",
          subtext: `(Missed by ${Math.abs(variance).toFixed(2)}kg)`,
          colorClass: "bg-orange-50 border-orange-100 text-orange-600",
          valClass: "text-orange-700"
        };
      }
    }
  }

  // Slice logs based on timeframe selection
  const getFilteredData = () => {
    let filtered = [...logs];
    if (weightTimeframe === "Days") filtered = logs.slice(-7); // Last 7 days logged
    if (weightTimeframe === "Weeks") filtered = logs.slice(-28); // Last 28 days logged
    // Months keeps the entire array intact
    
    if (latestWeight > 0 && kgToLose > 0) {
        return [...filtered, { displayDate: projectedTargetDate, weight: TARGET_WEIGHT, isProjection: true }];
    }
    return filtered;
  };
  
  const chartData = getFilteredData();

  const openModalForDate = (day: number) => {
    const fullDate = `${currentMonthName} ${day}, ${currentYear}`;
    const displayDate = `${currentMonthName} ${day}`;
    const dbDateStr = `${currentYear}-${String(currentMonthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    
    setSelectedFullDate(fullDate);
    setSelectedDisplayDate(displayDate);
    setSelectedDbDate(dbDateStr);

    const existingLog = logs.find(log => log.dbDate === dbDateStr);
    
    if (existingLog) {
      setFormData({
        weight: existingLog.weight?.toString() || "",
        calories: existingLog.calories?.toString() || "",
        workout: existingLog.workout || "", 
        water: existingLog.water || false, 
        slept7: existingLog.slept7 || false, 
        wokeUp5: existingLog.wokeUp5 || false, 
        ran: existingLog.ran || false, 
        feeling: existingLog.feeling || "", 
        food: existingLog.food || "", 
        comment: existingLog.comment || ""
      });
    } else {
      setFormData({ weight: "", calories: "", workout: "", water: false, slept7: false, wokeUp5: false, ran: false, feeling: "", food: "", comment: "" });
    }
    setIsModalOpen(true);
  };

  const handleSaveLog = async () => {
    const newWeight = parseFloat(formData.weight) || latestWeight;
    const newCalories = parseInt(formData.calories) || 0;

    const { error } = await supabase.from('daily_logs').upsert({
      log_date: selectedDbDate,
      current_weight: newWeight,
      calories_consumed: newCalories,
      workout_done: formData.workout,
      water_4l: formData.water,
      slept_7h: formData.slept7,
      woke_up_5am: formData.wokeUp5,
      ran_today: formData.ran,
      feeling: formData.feeling,
      food_eaten: formData.food,
      general_comment: formData.comment
    }, { onConflict: 'log_date' }); 

    if (error) {
      console.error("Error saving log:", error);
      alert("Failed to save log.");
    } else {
      await fetchLogs(); 
      setIsModalOpen(false);
    }
  };

  if (!isMounted) return <div className="min-h-screen bg-gray-50 flex items-center justify-center font-bold text-xl text-slate-500">Initializing...</div>;

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8 font-sans text-slate-800">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* --- HEADER --- */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-end">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">My Fitness Tracker</h1>
            
            <div className="flex flex-wrap items-center gap-3 mt-3">
              <p className="text-gray-500 font-medium">Current BMI: <span className="font-bold text-blue-600 text-lg">{currentBMI}</span></p>
              
              <div className="flex items-center space-x-2 bg-slate-100 px-3 py-1.5 rounded-md border border-slate-200 shadow-sm">
                <span className="text-sm font-bold text-slate-700">Height: 160 cm</span>
                <span className="text-slate-300">|</span>
                <span className="text-sm font-bold text-slate-700">Target: {TARGET_WEIGHT} kg</span>
              </div>

              {kgToLose > 0 && (
                <div className="flex items-center space-x-2 bg-red-50 px-3 py-1.5 rounded-md border border-red-100 shadow-sm">
                  <span className="text-sm text-red-500 font-medium">To Lose:</span>
                  <span className="text-sm font-bold text-red-700">{gap} kg</span>
                </div>
              )}

              {kgToLose > 0 && (
                <div className="flex items-center space-x-2 bg-indigo-50 px-3 py-1.5 rounded-md border border-indigo-100 shadow-sm">
                  <span className="text-sm text-indigo-500 font-medium">Target Pace:</span>
                  <span className="text-sm font-bold text-indigo-700">
                    {targetDailyLoss}kg/day • {targetWeeklyLoss}kg/wk
                  </span>
                </div>
              )}

              {paceStatus && (
                <div className={`flex items-center space-x-2 px-3 py-1.5 rounded-md border shadow-sm ${paceStatus.colorClass}`}>
                  <span className="text-sm font-medium">{paceStatus.label}</span>
                  <span className={`text-sm font-bold ${paceStatus.valClass}`}>{paceStatus.value}</span>
                  <span className="text-xs font-semibold opacity-80">{paceStatus.subtext}</span>
                </div>
              )}

              {kgToLose > 0 && (
                <div className="flex items-center space-x-2 bg-emerald-50 px-3 py-1.5 rounded-md border border-emerald-100 shadow-sm">
                  <span className="text-sm text-emerald-600 font-medium">Goal ETA:</span>
                  <span className="text-sm font-bold text-emerald-700">{weeksToTarget} wks ({exactTargetDate})</span>
                </div>
              )}
            </div>
          </div>
          {isLoading && <span className="text-sm font-bold text-blue-500 animate-pulse mt-4 md:mt-0">Syncing with cloud...</span>}
        </header>

        {/* --- CHARTS WIDGET --- */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-xl shadow-sm lg:col-span-2 border border-slate-100 flex flex-col">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold">Weight Progress</h2>
              
              <div className="flex items-center space-x-4">
                {/* WIDGET TIMEFRAME BUTTONS */}
                <div className="flex space-x-1 bg-slate-100 p-1 rounded-lg">
                  {["Days", "Weeks", "Months"].map(time => (
                    <button 
                      key={time} onClick={() => setWeightTimeframe(time)}
                      className={`px-3 py-1 text-sm rounded-md transition-all ${weightTimeframe === time ? "bg-white shadow-sm font-bold text-blue-600" : "text-slate-500 hover:text-slate-700"}`}
                    >
                      {time}
                    </button>
                  ))}
                </div>
                <button onClick={() => setIsGraphExpanded(true)} className="bg-slate-900 text-white p-2 rounded-lg text-sm hover:bg-slate-800 transition">⛶ Expand</button>
              </div>
            </div>
            
            <div className="flex-1 min-h-[300px] w-full">
              {logs.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="displayDate" tick={{fontSize: 12, fill: '#64748b'}} />
                    <YAxis domain={["dataMin - 2", "dataMax + 2"]} tick={{fontSize: 12, fill: '#64748b'}} />
                    <Tooltip content={<CustomTooltip />} />
                    <ReferenceLine y={TARGET_WEIGHT} stroke="#ef4444" strokeDasharray="5 5" label={{ position: 'top', value: `Goal (${TARGET_WEIGHT}kg)`, fill: '#ef4444', fontSize: 14, fontWeight: 'bold' }} />
                    <Line connectNulls type="monotone" dataKey="weight" stroke="#3b82f6" strokeWidth={4} activeDot={{ r: 8 }} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-400">No logs yet. Add one below!</div>
              )}
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
            <h2 className="text-xl font-bold mb-6">Daily Calories</h2>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={logs}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="displayDate" />
                  <YAxis />
                  <Tooltip cursor={{fill: 'transparent'}} />
                  <Bar dataKey="calories" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* --- DYNAMIC CALENDAR --- */}
        <div className="bg-white p-6 rounded-xl shadow-sm">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold">{fullMonthName} {currentYear}</h2>
            <div className="flex space-x-2">
              <button onClick={prevMonth} className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg font-bold transition">&larr; Prev</button>
              <button onClick={nextMonth} className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg font-bold transition">Next &rarr;</button>
            </div>
          </div>
          
          <div className="grid grid-cols-7 gap-2 md:gap-4">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
              <div key={day} className="text-center font-bold text-gray-400 text-sm">{day}</div>
            ))}
            
            {emptyDays.map(empty => (
              <div key={`empty-${empty}`} className="p-4 rounded-lg bg-transparent border border-transparent"></div>
            ))}
            
            {monthDays.map(day => {
              const dbDateStr = `${currentYear}-${String(currentMonthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const hasData = logs.some(log => log.dbDate === dbDateStr);
              
              return (
                <div 
                  key={day} onClick={() => openModalForDate(day)}
                  className={`p-2 md:p-4 border rounded-lg hover:border-blue-500 hover:shadow-md cursor-pointer transition flex flex-col items-center justify-center min-h-[80px] md:min-h-[100px] ${hasData ? 'bg-blue-50 border-blue-200' : 'bg-white'}`}
                >
                  <span className="font-bold text-lg">{day}</span>
                  <span className={`text-xs font-semibold mt-1 px-2 py-1 rounded ${hasData ? 'text-blue-600 bg-blue-100' : 'text-gray-400 bg-gray-100'}`}>
                    {hasData ? 'Edit Log' : 'Add Log +'}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* --- BIG EXPANDED MODAL (NOW WITH TIMEFRAME BUTTONS) --- */}
      {isGraphExpanded && (
        <div className="fixed inset-0 bg-slate-900/95 flex flex-col p-8 z-50 transition-opacity">
          <div className="flex justify-between items-center mb-8 w-full max-w-7xl mx-auto">
             <h2 className="text-3xl font-bold text-white">Detailed Weight Tracking</h2>
             
             <div className="flex items-center space-x-6">
               {/* MODAL TIMEFRAME BUTTONS */}
               <div className="flex space-x-1 bg-slate-800 p-1 rounded-lg">
                  {["Days", "Weeks", "Months"].map(time => (
                    <button 
                      key={time} onClick={() => setWeightTimeframe(time)}
                      className={`px-4 py-2 text-sm rounded-md transition-all ${weightTimeframe === time ? "bg-white shadow-sm font-bold text-slate-900" : "text-slate-400 hover:text-slate-200"}`}
                    >
                      {time}
                    </button>
                  ))}
                </div>
                
               <button onClick={() => setIsGraphExpanded(false)} className="text-slate-400 hover:text-white text-4xl font-light leading-none">&times;</button>
             </div>
          </div>
          
          <div className="flex-1 bg-white p-8 rounded-2xl shadow-2xl w-full max-w-7xl mx-auto">
             <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="displayDate" tick={{fontSize: 12, fill: '#64748b'}} />
                  <YAxis domain={["dataMin - 2", "dataMax + 2"]} tick={{fontSize: 12, fill: '#64748b'}} />
                  <Tooltip content={<CustomTooltip />} />
                  <ReferenceLine y={TARGET_WEIGHT} stroke="#ef4444" strokeDasharray="5 5" label={{ position: 'top', value: `Goal Weight (${TARGET_WEIGHT}kg)`, fill: '#ef4444', fontSize: 14, fontWeight: 'bold' }} />
                  <Line connectNulls type="monotone" dataKey="weight" stroke="#3b82f6" strokeWidth={4} activeDot={{ r: 8 }} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* --- DAILY LOGGING POPUP --- */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 md:p-8 shadow-2xl">
            <div className="flex justify-between items-center mb-6 border-b pb-4">
              <h2 className="text-2xl font-bold text-slate-800">Log for {selectedFullDate}</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-red-500 text-3xl font-bold leading-none">&times;</button>
            </div>
            
            <div className="space-y-6">
              
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-5 rounded-xl border border-slate-200">
                <div>
                  <label className="block font-bold text-slate-700 mb-2">Weight Today (kg)</label>
                  <input type="number" step="0.1" className="w-full p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 text-xl font-bold text-blue-600" value={formData.weight} onChange={(e) => setFormData({...formData, weight: e.target.value})} />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-2">Total Calories</label>
                  <input type="number" className="w-full p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 text-xl font-bold text-emerald-600" value={formData.calories} onChange={(e) => setFormData({...formData, calories: e.target.value})} />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-indigo-50/50 p-5 rounded-xl border border-indigo-100">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" className="w-5 h-5 text-indigo-600 rounded cursor-pointer" checked={formData.water} onChange={(e) => setFormData({...formData, water: e.target.checked})} />
                  <span className="font-semibold text-sm text-slate-700">4L Water</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" className="w-5 h-5 text-indigo-600 rounded cursor-pointer" checked={formData.slept7} onChange={(e) => setFormData({...formData, slept7: e.target.checked})} />
                  <span className="font-semibold text-sm text-slate-700">Slept 7h+</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" className="w-5 h-5 text-indigo-600 rounded cursor-pointer" checked={formData.wokeUp5} onChange={(e) => setFormData({...formData, wokeUp5: e.target.checked})} />
                  <span className="font-semibold text-sm text-slate-700">Woke 5 AM</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" className="w-5 h-5 text-indigo-600 rounded cursor-pointer" checked={formData.ran} onChange={(e) => setFormData({...formData, ran: e.target.checked})} />
                  <span className="font-semibold text-sm text-slate-700">Ran Today</span>
                </label>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-2">1. Workout done today?</label>
                  <input type="text" className="w-full p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500" value={formData.workout} onChange={(e) => setFormData({...formData, workout: e.target.value})} />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-2">2. What did you eat today?</label>
                  <textarea className="w-full p-3 border border-gray-200 rounded-lg h-20 resize-none" value={formData.food} onChange={(e) => setFormData({...formData, food: e.target.value})}></textarea>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-2">3. How did you feel today?</label>
                  <input type="text" className="w-full p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500" value={formData.feeling} onChange={(e) => setFormData({...formData, feeling: e.target.value})} />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-2">4. General Comment</label>
                  <textarea className="w-full p-3 border border-gray-200 rounded-lg h-20 resize-none" value={formData.comment} onChange={(e) => setFormData({...formData, comment: e.target.value})}></textarea>
                </div>
              </div>

              <button onClick={handleSaveLog} className="w-full bg-slate-900 text-white py-4 rounded-xl font-bold text-lg hover:bg-slate-800 transition shadow-lg mt-4">
                {isLoading ? "Saving..." : `Save ${selectedDisplayDate} Log`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}