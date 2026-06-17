/**
 * FanFare — Admin Dashboard Component
 * Simulation controls, real-time stats, and dynamic pricing visualizer.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  DollarSign,
  Users,
  BarChart3,
  Sliders,
  TrendingUp,
  Zap,
  RefreshCw,
  ChevronDown,
  Ticket,
  Globe,
  Gauge,
} from 'lucide-react';
import { getEvents, simulatePrices, getStats } from '../services/api';

function StatCard({ icon: Icon, label, value, sub, color = 'text-accent-light' }) {
  return (
    <div className="stat-card animate-slide-up">
      <div className="flex items-center gap-2 mb-1">
        <Icon className={`w-4 h-4 ${color}`} />
        <span className="stat-label">{label}</span>
      </div>
      <span className={`stat-value ${color}`}>{value}</span>
      {sub && <span className="text-xs text-surface-200/40 mt-0.5">{sub}</span>}
    </div>
  );
}

function MultiplierBar({ tierName, multiplier, maxMultiplier = 3.5 }) {
  const percent = Math.min(100, (multiplier / maxMultiplier) * 100);
  const barColor =
    multiplier > 2.5
      ? 'from-red-500 to-red-400'
      : multiplier > 1.5
      ? 'from-amber-500 to-yellow-400'
      : 'from-emerald-500 to-emerald-400';

  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-surface-200/60 w-28 truncate">{tierName}</span>
      <div className="flex-1 h-6 rounded-lg bg-surface-800/50 overflow-hidden relative">
        <div
          className={`h-full rounded-lg bg-gradient-to-r ${barColor} transition-all duration-700 ease-out flex items-center justify-end pr-2`}
          style={{ width: `${percent}%` }}
        >
          <span className="text-[10px] font-bold text-surface-950">
            {multiplier.toFixed(2)}×
          </span>
        </div>
      </div>
      <span className="text-xs font-mono text-surface-200/40 w-10 text-right">
        /{maxMultiplier}×
      </span>
    </div>
  );
}

export default function AdminDashboard() {
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [stats, setStats] = useState(null);
  const [socialBuzz, setSocialBuzz] = useState(0.5);
  const [velocity, setVelocity] = useState(0.0);
  const [simulation, setSimulation] = useState(null);
  const [simulating, setSimulating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      const [eventsData, statsData] = await Promise.all([getEvents(), getStats()]);
      setEvents(eventsData);
      setStats(statsData);
      if (!selectedEventId && eventsData.length > 0) {
        setSelectedEventId(eventsData[0].id);
      }
    } catch (err) {
      console.error('Failed to fetch admin data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const handleSimulate = async () => {
    if (!selectedEventId) return;
    setSimulating(true);
    try {
      const result = await simulatePrices(selectedEventId, socialBuzz, velocity);
      setSimulation(result);
    } catch (err) {
      console.error('Simulation failed:', err);
    } finally {
      setSimulating(false);
    }
  };

  const selectedEvent = events.find((e) => e.id === selectedEventId);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-card h-24 shimmer" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
          <Sliders className="w-5 h-5 text-surface-950" />
        </div>
        <div>
          <h1 className="text-2xl font-display font-bold">Admin Dashboard</h1>
          <p className="text-xs text-surface-200/40">
            Simulate pricing inputs and monitor real-time metrics
          </p>
        </div>
      </div>

      {/* Global Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatCard
            icon={DollarSign}
            label="Total Revenue"
            value={`$${stats.total_revenue.toLocaleString()}`}
            sub="Lifetime"
          />
          <StatCard
            icon={Ticket}
            label="Tickets Sold"
            value={stats.total_tickets_sold.toLocaleString()}
            sub={`${stats.total_bookings} bookings`}
            color="text-emerald-400"
          />
          <StatCard
            icon={Users}
            label="Occupancy"
            value={`${stats.occupancy_percent}%`}
            sub={`${stats.total_booked.toLocaleString()} / ${stats.total_capacity.toLocaleString()}`}
            color="text-blue-400"
          />
          <StatCard
            icon={Activity}
            label="Active Events"
            value={stats.total_events}
            sub="Across all types"
            color="text-purple-400"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Controls Panel */}
        <div className="lg:col-span-1 space-y-6">
          {/* Event Selector */}
          <div className="glass-card p-6">
            <h3 className="text-sm font-semibold text-surface-200/60 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Globe className="w-4 h-4 text-accent" />
              Select Event
            </h3>

            {/* Custom dropdown */}
            <div className="relative">
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-surface-700/50 bg-surface-800/50 text-sm text-surface-50 hover:border-accent/40 transition-colors"
                id="event-selector"
              >
                <span className="truncate">
                  {selectedEvent?.name || 'Choose an event...'}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-surface-200/40 transition-transform duration-200 ${
                    dropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {dropdownOpen && (
                <div className="absolute top-full left-0 right-0 mt-2 glass-card border border-surface-700/50 overflow-hidden z-20 max-h-64 overflow-y-auto animate-scale-in">
                  {events.map((ev) => (
                    <button
                      key={ev.id}
                      onClick={() => {
                        setSelectedEventId(ev.id);
                        setDropdownOpen(false);
                        setSimulation(null);
                      }}
                      className={`w-full px-4 py-3 text-left text-sm hover:bg-accent/10 transition-colors flex items-center gap-3 ${
                        ev.id === selectedEventId
                          ? 'bg-accent/10 text-accent-light'
                          : 'text-surface-200/70'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          ev.event_type === 'football'
                            ? 'bg-emerald-400'
                            : ev.event_type === 'cricket'
                            ? 'bg-blue-400'
                            : 'bg-purple-400'
                        }`}
                      />
                      <span className="truncate">{ev.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Simulation Sliders */}
          <div className="glass-card p-6">
            <h3 className="text-sm font-semibold text-surface-200/60 uppercase tracking-wider mb-5 flex items-center gap-2">
              <Gauge className="w-4 h-4 text-accent" />
              Simulation Controls
            </h3>

            {/* Social Buzz Slider */}
            <div className="mb-6">
              <div className="flex justify-between items-center mb-2">
                <label className="text-sm text-surface-200/70 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-blue-400" />
                  Social Popularity
                </label>
                <span className="text-sm font-mono font-semibold text-accent-light">
                  {socialBuzz.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={socialBuzz}
                onChange={(e) => setSocialBuzz(parseFloat(e.target.value))}
                className="range-slider w-full"
                id="social-buzz-slider"
              />
              <div className="flex justify-between text-[10px] text-surface-200/30 mt-1">
                <span>No Buzz</span>
                <span>Viral</span>
              </div>
            </div>

            {/* Velocity Slider */}
            <div className="mb-6">
              <div className="flex justify-between items-center mb-2">
                <label className="text-sm text-surface-200/70 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  Ticket Filling Speed
                </label>
                <span className="text-sm font-mono font-semibold text-accent-light">
                  {velocity.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={velocity}
                onChange={(e) => setVelocity(parseFloat(e.target.value))}
                className="range-slider w-full"
                id="velocity-slider"
              />
              <div className="flex justify-between text-[10px] text-surface-200/30 mt-1">
                <span>Stagnant</span>
                <span>Lightning Fast</span>
              </div>
            </div>

            {/* Simulate Button */}
            <button
              onClick={handleSimulate}
              disabled={simulating || !selectedEventId}
              className="btn-accent w-full flex items-center justify-center gap-2"
              id="simulate-button"
            >
              {simulating ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <BarChart3 className="w-4 h-4" />
              )}
              {simulating ? 'Simulating...' : 'Run Simulation'}
            </button>
          </div>
        </div>

        {/* Right: Results Panel */}
        <div className="lg:col-span-2 space-y-6">
          {simulation ? (
            <>
              {/* Simulation Header */}
              <div className="glass-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-display font-bold flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-accent" />
                    Price Simulation Results
                  </h3>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="text-xs text-surface-200/40 block">Revenue Potential</span>
                      <span className="text-lg font-display font-bold text-emerald-400">
                        ${simulation.total_revenue_potential.toLocaleString()}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-surface-200/40 block">Occupancy</span>
                      <span className="text-lg font-display font-bold text-blue-400">
                        {simulation.occupancy_percent}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Multiplier Bars */}
                <div className="space-y-3">
                  {simulation.tiers.map((tier) => (
                    <MultiplierBar
                      key={tier.tier_id}
                      tierName={tier.tier_name}
                      multiplier={tier.multiplier}
                    />
                  ))}
                </div>
              </div>

              {/* Detailed Table */}
              <div className="glass-card overflow-hidden">
                <div className="p-4 border-b border-surface-700/30">
                  <h3 className="text-sm font-semibold text-surface-200/60 uppercase tracking-wider">
                    Tier Breakdown — {simulation.event_name}
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-surface-700/30">
                        <th className="px-4 py-3 text-left text-xs uppercase tracking-wider text-surface-200/40 font-medium">
                          Tier
                        </th>
                        <th className="px-4 py-3 text-right text-xs uppercase tracking-wider text-surface-200/40 font-medium">
                          Base Price
                        </th>
                        <th className="px-4 py-3 text-right text-xs uppercase tracking-wider text-surface-200/40 font-medium">
                          Simulated
                        </th>
                        <th className="px-4 py-3 text-right text-xs uppercase tracking-wider text-surface-200/40 font-medium">
                          Multiplier
                        </th>
                        <th className="px-4 py-3 text-right text-xs uppercase tracking-wider text-surface-200/40 font-medium">
                          Scarcity
                        </th>
                        <th className="px-4 py-3 text-right text-xs uppercase tracking-wider text-surface-200/40 font-medium">
                          Available
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {simulation.tiers.map((tier) => (
                        <tr
                          key={tier.tier_id}
                          className="border-b border-surface-700/20 hover:bg-accent/5 transition-colors"
                        >
                          <td className="px-4 py-3 font-medium text-surface-50">
                            {tier.tier_name}
                          </td>
                          <td className="px-4 py-3 text-right text-surface-200/60 font-mono">
                            ${tier.base_price.toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono">
                            <span className="price-tag text-base">
                              ${tier.simulated_price.toFixed(2)}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono">
                            <span
                              className={`font-semibold ${
                                tier.multiplier > 2
                                  ? 'text-red-400'
                                  : tier.multiplier > 1.3
                                  ? 'text-amber-400'
                                  : 'text-emerald-400'
                              }`}
                            >
                              {tier.multiplier.toFixed(3)}×
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-surface-200/60">
                            {tier.scarcity_factor.toFixed(2)}×
                          </td>
                          <td className="px-4 py-3 text-right text-surface-200/60">
                            {tier.seats_available.toLocaleString()}{' '}
                            <span className="text-surface-200/30">
                              / {tier.total_allocated.toLocaleString()}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            /* Empty state */
            <div className="glass-card p-12 text-center">
              <div className="w-20 h-20 rounded-2xl bg-surface-800/50 border border-surface-700/30 flex items-center justify-center mx-auto mb-6">
                <BarChart3 className="w-10 h-10 text-surface-200/20" />
              </div>
              <h3 className="text-lg font-display font-bold text-surface-200/40 mb-2">
                No Simulation Running
              </h3>
              <p className="text-sm text-surface-200/30 max-w-sm mx-auto">
                Select an event, adjust the Social Popularity and Ticket Filling Speed
                sliders, then hit "Run Simulation" to see dynamic pricing in action.
              </p>
            </div>
          )}

          {/* Live Event Prices */}
          {selectedEvent && (
            <div className="glass-card overflow-hidden">
              <div className="p-4 border-b border-surface-700/30 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-surface-200/60 uppercase tracking-wider flex items-center gap-2">
                  <Activity className="w-4 h-4 text-emerald-400" />
                  Live Prices — {selectedEvent.name}
                </h3>
                <span className="text-[10px] text-surface-200/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Auto-refreshing
                </span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-surface-700/20">
                {selectedEvent.seat_tiers.map((tier) => (
                  <div key={tier.id} className="p-4 text-center">
                    <span className="text-xs text-surface-200/40 block mb-1">
                      {tier.tier_name}
                    </span>
                    <span className="price-tag text-xl block">${tier.current_price.toFixed(2)}</span>
                    <span className="text-[10px] text-surface-200/30 block mt-1">
                      {tier.seats_available.toLocaleString()} left
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
