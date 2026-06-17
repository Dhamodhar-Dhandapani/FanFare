/**
 * FanFare — App Root
 * Global router connecting Events listing, Customer Portal, and Admin Dashboard.
 */

import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useState, useEffect, useCallback } from 'react';
import Navbar from './components/Navbar';
import EventCard from './components/EventCard';
import CustomerPortal from './components/CustomerPortal';
import AdminDashboard from './components/AdminDashboard';
import { getEvents } from './services/api';
import { Ticket, Zap, AlertTriangle, RefreshCw } from 'lucide-react';

function EventsListing() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchEvents = useCallback(async () => {
    try {
      const data = await getEvents();
      setEvents(data);
      setError(null);
    } catch (err) {
      setError('Failed to connect to the FanFare API. Make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
    const interval = setInterval(fetchEvents, 8000);
    return () => clearInterval(interval);
  }, [fetchEvents]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="glass-card h-72 shimmer" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20">
        <div className="glass-card p-10 text-center">
          <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center mx-auto mb-5">
            <AlertTriangle className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-xl font-display font-bold mb-3">Connection Error</h2>
          <p className="text-surface-200/50 text-sm mb-6">{error}</p>
          <button onClick={fetchEvents} className="btn-accent inline-flex items-center gap-2">
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Page Header */}
      <div className="mb-8 animate-fade-in">
        <div className="flex items-center gap-3 mb-2">
          <Ticket className="w-7 h-7 text-accent" />
          <h1 className="text-3xl font-display font-bold">
            Live <span className="text-gradient">Events</span>
          </h1>
        </div>
        <p className="text-surface-200/50 text-sm flex items-center gap-2">
          <Zap className="w-3.5 h-3.5 text-accent/60" />
          Prices update dynamically based on demand, scarcity, and social trends
        </p>
      </div>

      {/* Event Grid */}
      {events.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <Ticket className="w-12 h-12 text-surface-200/20 mx-auto mb-4" />
          <h3 className="text-lg font-display font-bold text-surface-200/40">
            No Events Available
          </h3>
          <p className="text-sm text-surface-200/30 mt-2">
            Run the seed script to populate the database with sample events.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((event, index) => (
            <div
              key={event.id}
              className="animate-slide-up"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <EventCard event={event} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<EventsListing />} />
            <Route path="/event/:id" element={<CustomerPortal />} />
            <Route path="/admin" element={<AdminDashboard />} />
          </Routes>
        </main>
        {/* Footer */}
        <footer className="border-t border-surface-700/30 py-6 text-center">
          <p className="text-xs text-surface-200/30">
            FanFare — Dynamic Ticket Pricing Engine © {new Date().getFullYear()}
          </p>
        </footer>
      </div>
    </Router>
  );
}
