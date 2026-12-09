import React from 'react';
import { Sparkles } from 'lucide-react';

export default function EmptyState({ icon: Icon = Sparkles, title, description, action }) {
  return (
    <div className="ch-card p-8 text-center flex flex-col items-center justify-center">
      <div className="w-14 h-14 rounded-full bg-[#FAF0F2] border border-[#EFDBE0] flex items-center justify-center mb-4">
        <Icon className="w-6 h-6 text-[#7A2E4D]" />
      </div>
      <h3 className="text-base font-bold text-[#30272D]">{title}</h3>
      {description && <p className="text-sm text-[#695862] mt-1.5 max-w-md">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
