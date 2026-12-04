import React from 'react';

function SkeletonBar({ className = '' }) {
  return (
    <div
      className={`rounded-lg bg-[#141E33] animate-pulse ${className}`}
      aria-hidden="true"
    />
  );
}

/**
 * Geometry-matched skeleton for the Routes Management view (4-col form + 8-col table).
 */
export function RoutesManagementSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" aria-label="Loading routes management">
      {/* Form Skeleton */}
      <div className="lg:col-span-4 p-5 rounded-2xl tp-panel space-y-4 self-start">
        <SkeletonBar className="h-5 w-40" />
        <div className="space-y-2">
          <SkeletonBar className="h-3 w-20" />
          <SkeletonBar className="h-10 w-full rounded-xl" />
        </div>
        <div className="space-y-2">
          <SkeletonBar className="h-3 w-24" />
          <SkeletonBar className="h-10 w-full rounded-xl" />
        </div>
        <div className="space-y-2">
          <SkeletonBar className="h-3 w-28" />
          <SkeletonBar className="h-10 w-full rounded-xl" />
        </div>
        <SkeletonBar className="h-10 w-full rounded-xl mt-2" />
      </div>

      {/* Table Skeleton */}
      <div className="lg:col-span-8 rounded-2xl tp-panel overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
          <SkeletonBar className="h-4 w-24" />
          <SkeletonBar className="h-4 w-28" />
        </div>
        <div className="divide-y divide-white/[0.06]">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="px-4 py-3.5 flex items-center justify-between gap-4">
              <SkeletonBar className="h-4 w-44" />
              <SkeletonBar className="h-4 w-20" />
              <SkeletonBar className="h-4 w-28" />
              <SkeletonBar className="h-4 w-8" />
              <SkeletonBar className="h-6 w-16" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Geometry-matched skeleton for the Stops Management view (5-col form + list + 7-col map).
 */
export function StopsManagementSkeleton() {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6" aria-label="Loading stops management">
      <div className="xl:col-span-5 space-y-5">
        <div className="p-5 rounded-2xl tp-panel space-y-3.5">
          <SkeletonBar className="h-5 w-36" />
          <SkeletonBar className="h-10 w-full rounded-xl" />
          <div className="grid grid-cols-3 gap-3">
            <SkeletonBar className="col-span-2 h-10 rounded-xl" />
            <SkeletonBar className="h-10 rounded-xl" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <SkeletonBar className="h-10 rounded-xl" />
            <SkeletonBar className="h-10 rounded-xl" />
          </div>
          <SkeletonBar className="h-10 w-full rounded-xl" />
        </div>

        <div className="rounded-2xl tp-panel overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.08]">
            <SkeletonBar className="h-4 w-32" />
          </div>
          <div className="divide-y divide-white/[0.06]">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="space-y-1.5">
                  <SkeletonBar className="h-4 w-36" />
                  <SkeletonBar className="h-3 w-28" />
                </div>
                <SkeletonBar className="h-6 w-14" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Map Canvas Skeleton */}
      <div className="xl:col-span-7 h-[540px] rounded-xl tp-panel p-6 flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <SkeletonBar className="h-8 w-64" />
          <SkeletonBar className="h-8 w-20" />
        </div>
        <div className="flex items-center justify-center">
          <SkeletonBar className="h-10 w-48 rounded-xl" />
        </div>
        <div className="flex justify-end">
          <SkeletonBar className="h-4 w-40" />
        </div>
      </div>
    </div>
  );
}

/**
 * Geometry-matched skeleton for the Drivers Management view (4-col form + 8-col table).
 */
export function DriversManagementSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" aria-label="Loading drivers management">
      <div className="lg:col-span-4 p-5 rounded-2xl tp-panel space-y-3.5 self-start">
        <SkeletonBar className="h-5 w-44" />
        <SkeletonBar className="h-8 w-full" />
        <div className="space-y-2">
          <SkeletonBar className="h-3 w-24" />
          <SkeletonBar className="h-10 w-full rounded-xl" />
        </div>
        <div className="space-y-2">
          <SkeletonBar className="h-3 w-28" />
          <SkeletonBar className="h-10 w-full rounded-xl" />
        </div>
        <div className="space-y-2">
          <SkeletonBar className="h-3 w-32" />
          <SkeletonBar className="h-10 w-full rounded-xl" />
        </div>
        <div className="space-y-2">
          <SkeletonBar className="h-3 w-24" />
          <SkeletonBar className="h-10 w-full rounded-xl" />
        </div>
        <SkeletonBar className="h-10 w-full rounded-xl mt-2" />
      </div>

      <div className="lg:col-span-8 rounded-2xl tp-panel overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/[0.08]">
          <SkeletonBar className="h-4 w-36" />
        </div>
        <div className="divide-y divide-white/[0.06]">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="px-4 py-3.5 flex items-center justify-between gap-4">
              <SkeletonBar className="h-4 w-32" />
              <SkeletonBar className="h-4 w-20" />
              <SkeletonBar className="h-4 w-28" />
              <SkeletonBar className="h-4 w-40" />
              <SkeletonBar className="h-6 w-14" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Geometry-matched skeleton for the Active Buses Fleet Overview.
 */
export function ActiveBusesSkeleton() {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6" aria-label="Loading active buses">
      <div className="xl:col-span-7 space-y-4">
        <div className="flex items-center justify-between">
          <SkeletonBar className="h-5 w-48" />
          <SkeletonBar className="h-4 w-24" />
        </div>
        <SkeletonBar className="h-[420px] w-full rounded-xl" />
      </div>
      <div className="xl:col-span-5 space-y-4">
        <SkeletonBar className="h-[190px] w-full rounded-2xl" />
        <div className="rounded-2xl tp-panel overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
            <SkeletonBar className="h-4 w-32" />
            <SkeletonBar className="h-3 w-24" />
          </div>
          <div className="divide-y divide-white/[0.06]">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="p-4 flex items-center justify-between">
                <div className="space-y-2">
                  <SkeletonBar className="h-4 w-28" />
                  <SkeletonBar className="h-3 w-44" />
                </div>
                <div className="space-y-2 flex flex-col items-end">
                  <SkeletonBar className="h-3 w-24" />
                  <SkeletonBar className="h-3 w-16" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Geometry-matched skeleton for the Registered Passengers Directory view.
 */
export function PassengersManagementSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" aria-label="Loading registered passengers">
      <div className="lg:col-span-8 rounded-2xl tp-panel overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-4">
          <SkeletonBar className="h-4 w-48" />
          <SkeletonBar className="h-9 w-56 rounded-xl" />
        </div>
        <div className="divide-y divide-white/[0.06]">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="px-4 py-3.5 flex items-center justify-between gap-4">
              <SkeletonBar className="h-4 w-36" />
              <SkeletonBar className="h-4 w-44" />
              <SkeletonBar className="h-4 w-28" />
              <SkeletonBar className="h-4 w-24" />
              <SkeletonBar className="h-7 w-16 rounded-lg" />
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-4 p-5 rounded-2xl tp-panel space-y-4 self-start">
        <SkeletonBar className="h-5 w-36" />
        <SkeletonBar className="h-14 w-full rounded-xl" />
        <SkeletonBar className="h-10 w-full rounded-xl" />
        <SkeletonBar className="h-10 w-full rounded-xl" />
        <SkeletonBar className="h-10 w-full rounded-xl" />
      </div>
    </div>
  );
}

/**
 * Geometry-matched skeleton for AnalyticsView (4 summary cards + 2-column breakdown).
 */
export function AnalyticsViewSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading analytics view">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="p-5 rounded-2xl tp-panel space-y-3">
            <SkeletonBar className="h-3.5 w-32" />
            <SkeletonBar className="h-8 w-20" />
            <SkeletonBar className="h-3 w-40" />
          </div>
        ))}
      </div>

      <div className="tp-panel rounded-2xl p-5 space-y-3">
        <SkeletonBar className="h-4 w-44" />
        <SkeletonBar className="h-3 w-full rounded-full" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 tp-panel rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
            <SkeletonBar className="h-4 w-40" />
            <SkeletonBar className="h-7 w-44 rounded-lg" />
          </div>
          <div className="divide-y divide-white/[0.06]">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="px-4 py-3.5 flex items-center justify-between gap-4">
                <SkeletonBar className="h-4 w-36" />
                <SkeletonBar className="h-4 w-20" />
                <SkeletonBar className="h-4 w-28" />
                <SkeletonBar className="h-4 w-20" />
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-5 tp-panel rounded-2xl p-5 space-y-4">
          <SkeletonBar className="h-4 w-44" />
          <SkeletonBar className="h-36 w-full rounded-xl" />
          <div className="space-y-2.5 pt-2">
            {Array.from({ length: 4 }).map((_, idx) => (
              <SkeletonBar key={idx} className="h-10 w-full rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
