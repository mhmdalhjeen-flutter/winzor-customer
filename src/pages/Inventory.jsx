import React from 'react';
import { Package, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const Inventory = () => {
  const navigate = useNavigate();

  return (
    <div className="space-y-6 pb-10 text-right" dir="rtl">
      <section className="flex items-center gap-3 px-2">
        <button type="button" onClick={() => navigate(-1)} className="bg-white p-2 rounded-xl shadow-sm border border-gray-100">
          <ChevronRight size={20} />
        </button>
        <h1 className="text-xl font-black text-gray-800">مخزن جوائزي</h1>
      </section>

      <div className="py-20 text-center space-y-4">
        <Package size={64} className="mx-auto text-gray-200" />
        <p className="text-gray-400 font-bold text-sm">مخزنك فارغ حالياً</p>
        <p className="text-gray-400 font-bold text-xs px-8">
          الجوائز التي تربحها من المسابقات والسحوبات ستظهر هنا
        </p>
      </div>
    </div>
  );
};

export default Inventory;
