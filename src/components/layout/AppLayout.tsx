import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';

export const AppLayout: React.FC = () => {
  return (
    <div className="min-h-screen bg-surface-muted flex">
      {/* Fixed Left Sidebar Container */}
      <Sidebar />

      {/* Main Fluid Right Content Container */}
      <div className="flex-1 pl-64 flex flex-col min-h-screen">
        {/* Sticky Top Navbar */}
        <Navbar />

        {/* Dynamic Nested Page Content with Padding */}
        <main className="flex-1 overflow-y-auto p-8 focus:outline-none">
          <div className="max-w-6xl mx-auto animate-slide-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
