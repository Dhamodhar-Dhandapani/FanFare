/**
 * FanFare — Navbar Component
 * Sticky navigation bar with animated branding and route links.
 */

import { NavLink } from 'react-router-dom';
import { Ticket, LayoutDashboard, Zap } from 'lucide-react';

export default function Navbar() {
  const linkClass = ({ isActive }) =>
    `flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 ${
      isActive
        ? 'bg-accent/15 text-accent-light border border-accent/25'
        : 'text-surface-200/70 hover:text-accent-light hover:bg-surface-800/50'
    }`;

  return (
    <nav className="sticky top-0 z-50 border-b border-surface-700/50 backdrop-blur-xl bg-surface-950/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand */}
          <NavLink to="/" className="flex items-center gap-3 group">
            <div className="relative">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20 group-hover:shadow-amber-500/40 transition-shadow duration-300">
                <Zap className="w-5 h-5 text-surface-950" />
              </div>
              <div className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-green-400 border-2 border-surface-950 animate-pulse" />
            </div>
            <div>
              <span className="text-xl font-display font-bold text-gradient">
                FanFare
              </span>
              <span className="block text-[10px] uppercase tracking-[0.2em] text-surface-200/40 -mt-1">
                Dynamic Pricing
              </span>
            </div>
          </NavLink>

          {/* Navigation Links */}
          <div className="flex items-center gap-2">
            <NavLink to="/" end className={linkClass}>
              <Ticket className="w-4 h-4" />
              <span>Events</span>
            </NavLink>
            <NavLink to="/admin" className={linkClass}>
              <LayoutDashboard className="w-4 h-4" />
              <span>Admin Dashboard</span>
            </NavLink>
          </div>
        </div>
      </div>
    </nav>
  );
}
