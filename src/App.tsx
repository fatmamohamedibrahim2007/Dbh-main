import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import {
  EMPTY_HTI_DB,
  type HtiDatabaseState,
  type HtiSummary,
  type PortalPage,
} from './types/institute';
import { fetchAllData, getEmployeeFullName } from './services/instituteApi';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { DepartmentsView } from './components/DepartmentsView';
import { TeachingStaffView } from './components/TeachingStaffView';
import { StudentsView } from './components/StudentsView';
import { FacilitiesView } from './components/FacilitiesView';
import { AdminConsoleView } from './components/AdminConsoleView';

export function App() {
  const [db, setDb] = useState<HtiDatabaseState>(EMPTY_HTI_DB);
  const [summary, setSummary] = useState<HtiSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activePage, setActivePage] = useState<PortalPage>('home');
  const [selectedAdId, setSelectedAdId] = useState<number | null>(null);

  const reloadAll = useCallback(async () => {
    setError(null);
    try {
      const result = await fetchAllData();
      setDb(result.db);
      setSummary(result.summary);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'تعذر تحميل البيانات من خادم قاعدة البيانات.';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reloadAll().catch(() => {
      // Error already stored in state
    });
  }, [reloadAll]);

  const handleNavigate = (page: PortalPage, adId?: number) => {
    if (adId !== undefined) {
      setSelectedAdId(adId);
    }
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const mainAdmin = db.administrations[0] ?? null;
  const mainAdminEmp = mainAdmin?.Employee_ID
    ? db.employees.find((e) => e.Employee_ID === mainAdmin.Employee_ID)
    : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#0F172A]">
      <Navbar
        brandName={mainAdmin?.Admin_Name || 'البوابة الأكاديمية — HTI'}
        activePage={activePage}
        onNavigate={(page) => handleNavigate(page)}
      />

      <main className="flex-1">
        {loading ? (
          <div className="max-w-7xl mx-auto px-4 py-24 flex flex-col items-center justify-center gap-4 text-[#0F4C5C]">
            <Loader2 className="w-8 h-8 animate-spin" />
            <p className="text-sm font-medium text-[#475569]">
              جاري تحميل البيانات الحية من قاعدة بيانات HTI...
            </p>
          </div>
        ) : error && db.departments.length === 0 && db.academicDepartments.length === 0 ? (
          <div className="max-w-xl mx-auto px-4 py-20">
            <div className="bg-white rounded-xl border border-red-200 p-8 text-center space-y-4">
              <AlertCircle className="w-10 h-10 text-red-600 mx-auto" />
              <h1 className="text-lg font-bold text-[#0F172A]">تعذر الاتصال بخادم قاعدة البيانات</h1>
              <p className="text-sm text-red-700 break-words">{error}</p>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  reloadAll().catch(() => {});
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F4C5C] text-white text-sm font-semibold hover:bg-[#0A3642] cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>إعادة المحاولة</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {error && (
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
                <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  <span className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => reloadAll().catch(() => {})}
                    className="font-semibold underline cursor-pointer shrink-0"
                  >
                    إعادة التحديث
                  </button>
                </div>
              </div>
            )}

            {activePage === 'home' && (
              <HomeView db={db} summary={summary} onNavigate={handleNavigate} />
            )}

            {activePage === 'departments' && (
              <DepartmentsView
                db={db}
                selectedAdId={selectedAdId}
                onSelectAd={setSelectedAdId}
                onNavigate={(page) => handleNavigate(page)}
              />
            )}

            {activePage === 'staff' && <TeachingStaffView db={db} />}

            {activePage === 'students' && (
              <StudentsView db={db} onNavigate={(page) => handleNavigate(page)} />
            )}

            {activePage === 'facilities' && <FacilitiesView db={db} />}

            {activePage === 'admin' && (
              <AdminConsoleView db={db} summary={summary} onReload={reloadAll} />
            )}
          </>
        )}
      </main>

      <Footer
        administration={mainAdmin}
        responsibleEmployeeName={getEmployeeFullName(mainAdminEmp)}
        onNavigate={(page) => handleNavigate(page)}
      />
    </div>
  );
}

export default App;
