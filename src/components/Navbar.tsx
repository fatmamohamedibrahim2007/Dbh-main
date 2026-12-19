import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { PortalPage } from '../types/institute';
import { SmartImage } from './SmartImage';

interface NavbarProps {
  brandName: string;
  activePage: PortalPage;
  onNavigate: (page: PortalPage) => void;
}

const NAV_LINKS: Array<{ id: PortalPage; label: string }> = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'departments', label: 'الأقسام العلمية' },
  { id: 'staff', label: 'الموظفون والهيئة' },
  { id: 'students', label: 'الطلاب والشؤون' },
  { id: 'facilities', label: 'القاعات والمرافق' },
];

export const Navbar: React.FC<NavbarProps> = ({
  brandName,
  activePage,
  onNavigate,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (page: PortalPage) => {
    onNavigate(page);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E2E7EB]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="flex items-center gap-3 text-right whitespace-nowrap shrink-0 cursor-pointer group"
        >
          <div className="w-10 h-10 rounded-lg border border-[#E2E7EB] bg-white p-0.5 overflow-hidden shrink-0">
            <SmartImage
              src="/images/hti-logo.jpg"
              alt="شعار HTI"
              className="w-full h-full object-contain"
            />
          </div>
          <span className="text-base sm:text-lg font-bold text-[#0F172A] tracking-tight group-hover:text-[#0F4C5C] transition-colors truncate max-w-[210px] sm:max-w-none">
            {brandName}
          </span>
        </button>

        <nav className="hidden lg:flex items-center gap-7 text-sm font-medium" aria-label="التنقل الرئيسي">
          {NAV_LINKS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'text-[#0F4C5C] font-semibold' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {item.label}
                {isActive && <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#0F4C5C]" />}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('admin')}
            className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activePage === 'admin'
                ? 'bg-[#0F4C5C] text-white'
                : 'bg-[#0F172A] text-white hover:bg-[#0F4C5C]'
            }`}
          >
            إدارة البيانات
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden p-2 rounded-lg text-[#334155] hover:bg-[#F1F4F6] transition-colors cursor-pointer"
            aria-label="فتح القائمة"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="lg:hidden bg-white border-b border-[#E2E7EB] px-4 py-3 space-y-1">
          {NAV_LINKS.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full text-right px-3 py-2.5 rounded-lg text-sm font-medium transition-colors block cursor-pointer ${
                  isActive
                    ? 'bg-[#EBF4F6] text-[#0F4C5C] font-semibold'
                    : 'text-[#334155] hover:bg-[#F1F4F6]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
};
