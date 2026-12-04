import React, { useState } from 'react';
import { ArrowLeft, ChevronRight, Menu, X } from 'lucide-react';
import AdminRouteGuard from './AdminRouteGuard.jsx';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * DashboardLayout component:
 * - Wraps all admin content inside AdminRouteGuard (verifies Firestore role before rendering)
 * - Provides a persistent 256px desktop sidebar + responsive mobile drawer
 * - Renders contextual section breadcrumbs and main workspace viewport
 */
export default function DashboardLayout({
  navItems = [],
  activeTab,
  onTabChange,
  sidebarExtras = null,
  headerActions = null,
  sectionTitle,
  children,
}) {
  const { profile, user } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [tabHistory, setTabHistory] = useState([]);

  const currentNav = navItems.find((item) => item.id === activeTab);
  const resolvedTitle = sectionTitle || currentNav?.label || 'Dashboard';

  const handleSelectTab = (tabId) => {
    if (tabId !== activeTab) {
      setTabHistory((prev) => [...prev, activeTab]);
      if (onTabChange) onTabChange(tabId);
    }
    setMobileNavOpen(false);
  };

  const handleGoBack = () => {
    if (tabHistory.length > 0) {
      const previousTab = tabHistory[tabHistory.length - 1];
      setTabHistory((prev) => prev.slice(0, -1));
      if (onTabChange) onTabChange(previousTab);
    } else if (activeTab !== 'active' && onTabChange) {
      onTabChange('active');
    }
  };

  const canGoBack = tabHistory.length > 0 || activeTab !== 'active';

  return (
    <AdminRouteGuard>
      <div className="min-h-[calc(100vh-64px)] bg-[#070B14] text-slate-100 flex flex-col lg:flex-row">
        {/* Mobile Sidebar Toggle Bar */}
        <div className="lg:hidden px-4 py-3 border-b border-white/[0.08] bg-[#0B1120]/90 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            {canGoBack && (
              <button
                type="button"
                onClick={handleGoBack}
                className="p-1.5 rounded-lg bg-[#141E33] border border-white/[0.08] text-slate-200 hover:text-white cursor-pointer"
                aria-label="Go back to previous dashboard section"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            )}
            <span>Fleet Operations</span>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-white font-semibold">{resolvedTitle}</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="p-2 rounded-lg bg-[#141E33] border border-white/[0.08] text-slate-200 hover:bg-[#1B2844] cursor-pointer"
            aria-label="Toggle dashboard sidebar"
          >
            {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>

        {/* Left Sidebar (260px desktop) */}
        <aside
          className={`${
            mobileNavOpen ? 'flex' : 'hidden'
          } lg:flex lg:w-[260px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#0A101E] p-4 flex-col justify-between`}
        >
          <div>
            <p className="px-3 text-xs font-semibold text-slate-500 mb-2.5">
              Fleet Operations
            </p>
            <nav className="grid grid-cols-2 lg:grid-cols-1 gap-1.5" aria-label="Admin sections">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-cyan-500/12 text-cyan-300 border border-cyan-400/30 shadow-sm shadow-cyan-500/10'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {Icon && (
                        <Icon
                          className={`w-4 h-4 ${active ? 'text-cyan-400' : 'text-slate-500'}`}
                        />
                      )}
                      <span>{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && (
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          active ? 'text-cyan-200' : 'text-slate-500'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            {sidebarExtras && (
              <div className="mt-6 pt-5 border-t border-white/[0.07]">
                {sidebarExtras}
              </div>
            )}
          </div>

          <div className="hidden lg:block pt-4 border-t border-white/[0.07] px-2 space-y-1">
            <p className="text-xs font-medium text-slate-200 truncate">
              {profile?.name || 'Admin Operator'}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {profile?.email || user?.email || 'OpenStreetMap · Spark Plan'}
            </p>
          </div>
        </aside>

        {/* Main Content Viewport */}
        <div className="flex-1 flex flex-col min-w-0 transit-grid-bg">
          {/* Contextual Breadcrumb Sub-header */}
          <div className="hidden lg:flex items-center justify-between px-7 py-3.5 border-b border-white/[0.06] bg-[#0B1120]/50 backdrop-blur-sm">
            <div className="flex items-center gap-2.5 text-xs text-slate-400">
              {canGoBack && (
                <button
                  type="button"
                  onClick={handleGoBack}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#141E33] border border-white/[0.08] hover:border-cyan-400/30 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  aria-label="Go back to previous dashboard section"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              )}
              <span>Fleet Operations</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
              <span className="text-sm font-semibold text-white">{resolvedTitle}</span>
            </div>
            {headerActions && <div className="flex items-center gap-2">{headerActions}</div>}
          </div>

          <main className="flex-1 p-5 sm:p-7 overflow-y-auto space-y-6">
            {children}
          </main>
        </div>
      </div>
    </AdminRouteGuard>
  );
}
