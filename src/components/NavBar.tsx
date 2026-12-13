'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

type DropdownName = 'rules' | 'history' | 'analytics' | null;

const PAGE_NAMES: Record<string, string> = {
  '/playoff-picture': 'Playoff Picture',
  '/rules': 'Rules',
  '/rules/flex': 'Flex Schedule',
  '/managers': 'Managers',
  '/seasons': 'Seasons',
  '/shotgun': 'Shotgun',
  '/highroller': 'High Roller',
  '/luck': 'Luck Index',
  '/clutchness': 'Clutchness',
  '/matrix': 'Supremacy Matrix',
  '/rivalries': 'Rivalries',
  '/allstar': 'All-Star',
  '/median': 'Median What-If',
};

function getPageName(path: string): string | null {
  if (PAGE_NAMES[path]) return PAGE_NAMES[path];
  if (path.startsWith('/managers/')) return 'Managers';
  if (path.startsWith('/median/')) return 'Median What-If';
  return null;
}

export default function NavBar() {
  const pathname = usePathname();
  const pageName = getPageName(pathname);

  // Desktop dropdown state
  const [open, setOpen] = useState<DropdownName>(null);

  // Mobile bottom sheet state
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState({ rules: true, history: true, analytics: true });

  // Bottom sheet drag-to-dismiss
  const [sheetDragY, setSheetDragY] = useState(0);
  const [isDraggingSheet, setIsDraggingSheet] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const sheetScrollRef = useRef<HTMLDivElement>(null);
  const currentDragY = useRef(0);
  const isNavigatingRef = useRef(false);

  // FAB one-time pulse
  const [fabPulse, setFabPulse] = useState(false);

  useEffect(() => {
    history.scrollRestoration = 'manual';
  }, []);

  useEffect(() => {
    if (!localStorage.getItem('fab-hint-shown')) {
      const t = setTimeout(() => {
        setFabPulse(true);
        localStorage.setItem('fab-hint-shown', '1');
      }, 1000);
      return () => clearTimeout(t);
    }
  }, []);


  useEffect(() => {
    const html = document.documentElement;
    if (sidebarOpen) {
      const scrollY = window.scrollY;
      html.dataset.scrollY = String(scrollY);
      html.style.overflow = 'hidden';
    } else {
      const scrollY = html.dataset.scrollY;
      html.style.overflow = '';
      delete html.dataset.scrollY;
      if (scrollY && !isNavigatingRef.current) window.scrollTo(0, parseInt(scrollY));
      isNavigatingRef.current = false;
    }
    return () => {
      html.style.overflow = '';
      delete html.dataset.scrollY;
    };
  }, [sidebarOpen]);

  // Native touch handlers — non-passive so we can preventDefault() and stop pull-to-refresh
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet || !sidebarOpen) return;

    let startY = 0;
    let active = false;

    const onTouchStart = (e: TouchEvent) => {
      startY = e.touches[0].clientY;
      active = false;
      currentDragY.current = 0;
    };

    const onTouchMove = (e: TouchEvent) => {
      const delta = e.touches[0].clientY - startY;
      const scrollTop = sheetScrollRef.current?.scrollTop ?? 0;
      if (!active && delta > 8 && scrollTop === 0) {
        active = true;
      }
      if (active) {
        e.preventDefault();
        const y = Math.max(0, delta);
        currentDragY.current = y;
        setSheetDragY(y);
        setIsDraggingSheet(true);
      }
    };

    const onTouchEnd = () => {
      if (active) {
        setIsDraggingSheet(false);
        if (currentDragY.current > 80) {
          setSidebarOpen(false);
          setSidebarExpanded({ rules: true, history: true, analytics: true });
          setSheetDragY(0);
        } else {
          setSheetDragY(0);
        }
        currentDragY.current = 0;
      }
      active = false;
    };

    sheet.addEventListener('touchstart', onTouchStart, { passive: true });
    sheet.addEventListener('touchmove', onTouchMove, { passive: false });
    sheet.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      sheet.removeEventListener('touchstart', onTouchStart);
      sheet.removeEventListener('touchmove', onTouchMove);
      sheet.removeEventListener('touchend', onTouchEnd);
    };
  }, [sidebarOpen]);

  const closeSidebar = () => {
    setSidebarOpen(false);
    setSidebarExpanded({ rules: true, history: true, analytics: true });
    setSheetDragY(0);
    setIsDraggingSheet(false);
  };

  useEffect(() => {
    closeSidebar();
  }, [pathname]);

  if (pathname === '/') return null;

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(href + '/');

  const inHistory = ['/managers', '/seasons', '/rivalries', '/allstar'].some(p => isActive(p));
  const inAnalytics = ['/playoff-picture', '/luck', '/clutchness', '/matrix', '/shotgun', '/highroller', '/median'].some(p => isActive(p));


  const desktopLinkClass = (active: boolean) =>
    `px-3 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap hover:text-emerald-400 ${active ? 'text-emerald-400' : 'text-slate-300'}`;
  const desktopDropdownItemClass = (active: boolean) =>
    `block px-4 py-2 text-sm transition-colors hover:bg-slate-800 hover:text-emerald-400 ${active ? 'text-emerald-400 bg-slate-800/60' : ''}`;

  const chevron = (rotated: boolean) => (
    <svg
      className={`w-4 h-4 shrink-0 transition-transform duration-200 ${rotated ? 'rotate-180' : ''}`}
      fill="none" stroke="currentColor" viewBox="0 0 24 24"
    >
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
    </svg>
  );

  return (
    <>
      <nav className="border-b border-slate-800 bg-slate-900 sticky top-0 z-50 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">

            {/* Mobile: 🏈 logo — left aligned */}
            <div className="md:hidden">
              <Link
                href="/"
                className="font-bold text-xl flex items-center gap-2"
                onClick={() => setOpen(null)}
              >
                <span className="text-2xl">🏈</span>
                <span className="text-emerald-500">Frodd</span>
                <span className="text-emerald-400">FFL</span>
              </Link>
            </div>

            {/* Mobile: hamburger — right aligned */}
            <button
              className="md:hidden text-slate-300 hover:text-white p-2 rounded-md transition-colors"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            {/* Desktop: logo + nav links */}
            <Link
              href="/"
              className="hidden md:flex font-bold text-xl items-center gap-2 shrink-0 mr-4"
              onClick={() => setOpen(null)}
            >
              <span className="text-2xl">🏈</span>
              <span className="text-emerald-500">Frodd</span>
              <span className="text-emerald-400">FFL</span>
            </Link>

            <div className="hidden md:flex items-center gap-1">
              <Link href="/dashboard" className={desktopLinkClass(isActive('/dashboard'))} onClick={() => setOpen(null)}>
                Dashboard
              </Link>
              <div className="relative pb-1" onMouseEnter={() => setOpen('rules')} onMouseLeave={() => setOpen(null)}>
                <button className={`${desktopLinkClass(isActive('/rules'))} flex items-center gap-1`}>
                  Rules {chevron(open === 'rules')}
                </button>
                {open === 'rules' && (
                  <div className="absolute top-full left-0 w-48 bg-slate-900 border border-slate-800 rounded-md shadow-xl z-[9999]">
                    <Link href="/rules" className={desktopDropdownItemClass(pathname === '/rules')} onClick={() => setOpen(null)}>League Rules</Link>
                    <Link href="/rules/flex" className={desktopDropdownItemClass(isActive('/rules/flex'))} onClick={() => setOpen(null)}>Flex Schedule</Link>
                  </div>
                )}
              </div>
              <div className="relative pb-1" onMouseEnter={() => setOpen('history')} onMouseLeave={() => setOpen(null)}>
                <button className={`${desktopLinkClass(inHistory)} flex items-center gap-1`}>
                  League History {chevron(open === 'history')}
                </button>
                {open === 'history' && (
                  <div className="absolute top-full left-0 w-48 bg-slate-900 border border-slate-800 rounded-md shadow-xl z-[9999]">
                    <Link href="/managers" className={desktopDropdownItemClass(isActive('/managers'))} onClick={() => setOpen(null)}>Managers</Link>
                    <Link href="/seasons" className={desktopDropdownItemClass(isActive('/seasons'))} onClick={() => setOpen(null)}>Seasons</Link>
                    <Link href="/rivalries" className={desktopDropdownItemClass(isActive('/rivalries'))} onClick={() => setOpen(null)}>Rivalries</Link>
                    <Link href="/allstar" className={desktopDropdownItemClass(isActive('/allstar'))} onClick={() => setOpen(null)}>All-Star</Link>
                  </div>
                )}
              </div>
              <div className="relative pb-1" onMouseEnter={() => setOpen('analytics')} onMouseLeave={() => setOpen(null)}>
                <button className={`${desktopLinkClass(inAnalytics)} flex items-center gap-1`}>
                  Analytics {chevron(open === 'analytics')}
                </button>
                {open === 'analytics' && (
                  <div className="absolute top-full left-0 w-48 bg-slate-900 border border-slate-800 rounded-md shadow-xl z-[9999]">
                    <Link href="/luck" className={desktopDropdownItemClass(isActive('/luck'))} onClick={() => setOpen(null)}>Luck Index</Link>
                    <Link href="/clutchness" className={desktopDropdownItemClass(isActive('/clutchness'))} onClick={() => setOpen(null)}>Clutchness</Link>
                    <Link href="/playoff-picture" className={desktopDropdownItemClass(isActive('/playoff-picture'))} onClick={() => setOpen(null)}>Playoff Picture</Link>
                    <Link href="/matrix" className={desktopDropdownItemClass(isActive('/matrix'))} onClick={() => setOpen(null)}>Supremacy Matrix</Link>
                    <Link href="/shotgun" className={desktopDropdownItemClass(isActive('/shotgun'))} onClick={() => setOpen(null)}>Shotgun</Link>
                    <Link href="/highroller" className={desktopDropdownItemClass(isActive('/highroller'))} onClick={() => setOpen(null)}>High Roller</Link>
                    <Link href="/median" className={desktopDropdownItemClass(isActive('/median'))} onClick={() => setOpen(null)}>Median What-If</Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

      </nav>
      <button
        className={`fixed bottom-6 left-4 z-[9997] md:hidden bg-slate-800 border border-slate-700 text-slate-100 rounded-full p-3.5 hover:bg-slate-700 transition-colors fab-glow ${fabPulse ? 'fab-pulse' : ''}`}
        onClick={() => setSidebarOpen(true)}
        aria-label="Open navigation"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* Mobile bottom sheet overlay — touch-none prevents scroll bleed */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 z-[9998] md:hidden touch-none" onClick={closeSidebar} />
      )}

      {/* Mobile bottom sheet */}
      <div
        ref={sheetRef}
        className={`fixed bottom-0 left-0 right-0 max-h-[80vh] bg-slate-900 border-t border-slate-700 rounded-t-2xl z-[9999] md:hidden flex flex-col ${
          isDraggingSheet ? '' : 'transition-transform duration-300 ease-in-out'
        } ${sidebarOpen && sheetDragY === 0 ? 'translate-y-0' : sidebarOpen ? '' : 'translate-y-full'}`}
        style={sidebarOpen && sheetDragY > 0 ? { transform: `translateY(${sheetDragY}px)` } : undefined}
      >
        {/* Drag handle visual */}
        <div className="flex justify-center pt-3 pb-2 shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-600" />
        </div>

        {/* Scrollable links */}
        <div ref={sheetScrollRef} className="overflow-y-auto overscroll-contain py-1 pb-8">
          <Link href="/dashboard" scroll={false}
            className={`block px-6 py-3.5 text-sm font-medium transition-colors hover:bg-slate-800 hover:text-emerald-400 ${isActive('/dashboard') ? 'text-emerald-400 bg-slate-800/60' : ''}`}
            onClick={() => { isNavigatingRef.current = true; closeSidebar(); }}
          >Dashboard</Link>

          <div className="border-t border-slate-800" />

          <button
            className={`w-full flex items-center justify-between px-6 py-3.5 text-sm font-medium hover:bg-slate-800 hover:text-emerald-400 transition-colors ${isActive('/rules') ? 'text-emerald-400' : 'text-slate-300'}`}
            onClick={() => setSidebarExpanded(s => ({ ...s, rules: !s.rules }))}
          >
            Rules {chevron(sidebarExpanded.rules)}
          </button>
          {sidebarExpanded.rules && (
            <div className="bg-slate-950/60">
              {[
                { href: '/rules', label: 'League Rules', active: pathname === '/rules' },
                { href: '/rules/flex', label: 'Flex Schedule', active: isActive('/rules/flex') },
              ].map(({ href, label, active }) => (
                <Link key={href} href={href} scroll={false}
                  className={`block px-10 py-3 text-sm transition-colors hover:text-emerald-400 ${active ? 'text-emerald-400 bg-emerald-400/5' : 'text-slate-400'}`}
                  onClick={() => { isNavigatingRef.current = true; closeSidebar(); }}
                >{label}</Link>
              ))}
            </div>
          )}

          <div className="border-t border-slate-800" />

          <button
            className={`w-full flex items-center justify-between px-6 py-3.5 text-sm font-medium hover:bg-slate-800 hover:text-emerald-400 transition-colors ${inHistory ? 'text-emerald-400' : 'text-slate-300'}`}
            onClick={() => setSidebarExpanded(s => ({ ...s, history: !s.history }))}
          >
            League History {chevron(sidebarExpanded.history)}
          </button>
          {sidebarExpanded.history && (
            <div className="bg-slate-950/60">
              {[
                { href: '/managers', label: 'Managers' },
                { href: '/seasons', label: 'Seasons' },
                { href: '/rivalries', label: 'Rivalries' },
                { href: '/allstar', label: 'All-Star' },
              ].map(({ href, label }) => (
                <Link key={href} href={href} scroll={false}
                  className={`block px-10 py-3 text-sm transition-colors hover:text-emerald-400 ${isActive(href) ? 'text-emerald-400 bg-emerald-400/5' : 'text-slate-400'}`}
                  onClick={() => { isNavigatingRef.current = true; closeSidebar(); }}
                >{label}</Link>
              ))}
            </div>
          )}

          <div className="border-t border-slate-800" />

          <button
            className={`w-full flex items-center justify-between px-6 py-3.5 text-sm font-medium hover:bg-slate-800 hover:text-emerald-400 transition-colors ${inAnalytics ? 'text-emerald-400' : 'text-slate-300'}`}
            onClick={() => setSidebarExpanded(s => ({ ...s, analytics: !s.analytics }))}
          >
            Analytics {chevron(sidebarExpanded.analytics)}
          </button>
          {sidebarExpanded.analytics && (
            <div className="bg-slate-950/60">
              {[
                { href: '/luck', label: 'Luck Index' },
                { href: '/clutchness', label: 'Clutchness' },
                { href: '/playoff-picture', label: 'Playoff Picture' },
                { href: '/matrix', label: 'Supremacy Matrix' },
                { href: '/shotgun', label: 'Shotgun' },
                { href: '/highroller', label: 'High Roller' },
                { href: '/median', label: 'Median What-If' },
              ].map(({ href, label }) => (
                <Link key={href} href={href} scroll={false}
                  className={`block px-10 py-3 text-sm transition-colors hover:text-emerald-400 ${isActive(href) ? 'text-emerald-400 bg-emerald-400/5' : 'text-slate-400'}`}
                  onClick={() => { isNavigatingRef.current = true; closeSidebar(); }}
                >{label}</Link>
              ))}
            </div>
          )}

          <div className="border-t border-slate-800" />
        </div>
      </div>
    </>
  );
}
