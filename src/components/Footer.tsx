import React from 'react';
import { MapPin, Phone } from 'lucide-react';
import type { AdministrationRecord, PortalPage } from '../types/institute';
import { SmartImage } from './SmartImage';

interface FooterProps {
  administration: AdministrationRecord | null;
  responsibleEmployeeName: string;
  onNavigate: (page: PortalPage) => void;
}

export const Footer: React.FC<FooterProps> = ({
  administration,
  responsibleEmployeeName,
  onNavigate,
}) => {
  const go = (page: PortalPage) => {
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-[#0F172A] text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-10 border-b border-slate-800">
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-white p-1 shrink-0">
                <SmartImage
                  src="/images/hti-logo.jpg"
                  alt="شعار HTI"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white leading-snug">
                  {administration?.Admin_Name || 'المعهد التكنولوجي العالي (HTI)'}
                </h2>
                <p className="text-xs text-slate-400 font-latin tracking-wide mt-0.5">
                  {administration?.Admin_Type || 'HTI Database Portal'}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-sm text-slate-300/90">
              {administration?.Location && (
                <p className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#D9822B] shrink-0 mt-1" />
                  <span>{administration.Location}</span>
                </p>
              )}
              {administration?.Contact_No && (
                <p className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#D9822B] shrink-0" />
                  <span className="tabular-nums font-mono" dir="ltr">
                    {administration.Contact_No}
                  </span>
                </p>
              )}
              {responsibleEmployeeName !== 'غير محدد' && (
                <p className="text-xs text-slate-400">
                  المسؤول: <span className="text-slate-200 font-medium">{responsibleEmployeeName}</span>
                </p>
              )}
            </div>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-sm font-semibold text-white">الأقسام والكادر</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => go('home')} className="hover:text-white transition-colors cursor-pointer">
                  الرئيسية
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('departments')} className="hover:text-white transition-colors cursor-pointer">
                  الأقسام العلمية
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('staff')} className="hover:text-white transition-colors cursor-pointer">
                  الموظفون والهيئة
                </button>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-4 space-y-3">
            <h3 className="text-sm font-semibold text-white">العمليات والإدارة</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button type="button" onClick={() => go('students')} className="hover:text-white transition-colors cursor-pointer">
                  الطلاب والخريجون والمالية
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('facilities')} className="hover:text-white transition-colors cursor-pointer">
                  القاعات والمقررات والمرافق
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('admin')} className="text-[#E5A96F] hover:text-white transition-colors font-medium cursor-pointer">
                  إدارة جداول قاعدة البيانات (21 جدول)
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <p>
            © <span className="tabular-nums">{new Date().getFullYear()}</span> HTI Database Portal
          </p>
          <p className="font-latin text-slate-500">Connected to SQL Server · HTI</p>
        </div>
      </div>
    </footer>
  );
};
