'use client';

import React from 'react';
import Link from 'next/link';

interface PurchaseCapacityCardProps {
  isDark?: boolean;
}

export default function PurchaseCapacityCard({ isDark = true }: PurchaseCapacityCardProps) {
  return (
    <Link
      href="/finance/affordability"
      className={`group block w-full rounded-3xl border p-4 sm:p-5 transition-all hover:scale-[1.005] ${
        isDark
          ? 'border-white/10 bg-[#1f2430] text-white shadow-xl hover:border-emerald-500/40'
          : 'border-slate-200 bg-white text-slate-900 shadow-sm hover:border-emerald-300'
      }`}
    >
      {/* Header */}
      <div className="flex items-center gap-3">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
            isDark
              ? 'bg-emerald-500/15 text-emerald-400'
              : 'bg-emerald-50 text-emerald-600'
          }`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="23"
            height="23"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 7h12l2 14H4L6 7Z" />
            <path d="M9 9V6a3 3 0 0 1 6 0v3" />
          </svg>
        </div>

        <div className="min-w-0 flex-1">
          <p className={`text-sm font-semibold ${isDark ? 'text-slate-300' : 'text-gray-800'}`}>
            Kharedari ki Gunjaish
          </p>
          <h3
            dir="rtl"
            className={`mt-0.5 text-lg font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}
          >
            خریداری کی گنجائش
          </h3>
        </div>

        <span
          className={`text-base transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
            isDark ? 'text-slate-400 group-hover:text-emerald-400' : 'text-gray-400 group-hover:text-emerald-600'
          }`}
        >
          ↗
        </span>
      </div>

      {/* Action */}
      <div
        className={`mt-4 flex items-center justify-between gap-3 border-t pt-3 ${
          isDark ? 'border-white/10' : 'border-gray-100'
        }`}
      >
        <p dir="rtl" className={`text-xs ${isDark ? 'text-slate-400' : 'text-gray-500'}`}>
          اپنی خریداری کی گنجائش معلوم کریں
        </p>

        <span className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition group-hover:bg-emerald-500 active:scale-95">
          Check krein
          <span dir="rtl">چیک کریں</span>
          <span>←</span>
        </span>
      </div>
    </Link>
  );
}
