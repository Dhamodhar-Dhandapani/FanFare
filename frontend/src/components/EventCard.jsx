/**
 * FanFare — Event Card Component
 * Display card for event listings with type badge, countdown, and pricing.
 */

import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  MapPin,
  Users,
  TrendingUp,
  Clock,
  Trophy,
  Music,
} from 'lucide-react';

const TYPE_CONFIG = {
  football: {
    badge: 'badge-football',
    icon: Trophy,
    gradient: 'from-emerald-500/20 to-emerald-700/5',
  },
  cricket: {
    badge: 'badge-cricket',
    icon: Trophy,
    gradient: 'from-blue-500/20 to-blue-700/5',
  },
  concert: {
    badge: 'badge-concert',
    icon: Music,
    gradient: 'from-purple-500/20 to-purple-700/5',
  },
};

function getCountdown(eventDate) {
  const now = new Date();
  const target = new Date(eventDate);
  const diff = target - now;

  if (diff <= 0) return { text: 'Event Ended', urgent: true, expired: true };

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  if (days > 0) {
    return { text: `${days}d ${hours}h`, urgent: days < 2, expired: false };
  }
  if (hours > 0) {
    return { text: `${hours}h ${minutes}m`, urgent: true, expired: false };
  }
  return { text: `${minutes}m`, urgent: true, expired: false };
}

export default function EventCard({ event }) {
  const navigate = useNavigate();
  const config = TYPE_CONFIG[event.event_type] || TYPE_CONFIG.football;
  const TypeIcon = config.icon;
  const countdown = getCountdown(event.date);

  // Find the cheapest current price
  const cheapestPrice = event.seat_tiers.length
    ? Math.min(...event.seat_tiers.map((t) => t.current_price))
    : 0;

  // Total availability
  const totalBooked = event.seat_tiers.reduce((s, t) => s + t.seats_booked, 0);
  const totalSeats = event.seat_tiers.reduce((s, t) => s + t.total_allocated, 0);
  const occupancyPercent = totalSeats > 0 ? (totalBooked / totalSeats) * 100 : 0;

  const isClosed = event.status === 'closed' || countdown.expired;

  return (
    <div
      onClick={() => !isClosed && navigate(`/event/${event.id}`)}
      className={`glass-card overflow-hidden cursor-pointer group relative ${
        isClosed ? 'opacity-50 cursor-not-allowed' : ''
      }`}
      role="button"
      tabIndex={0}
      id={`event-card-${event.id}`}
    >
      {/* Top gradient accent */}
      <div
        className={`absolute inset-0 bg-gradient-to-br ${config.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`}
      />

      <div className="relative p-6">
        {/* Header row: badge + countdown */}
        <div className="flex items-center justify-between mb-4">
          <span className={config.badge}>
            <TypeIcon className="w-3 h-3" />
            {event.event_type}
          </span>
          <span
            className={`flex items-center gap-1 text-xs font-medium ${
              countdown.urgent ? 'text-red-400' : 'text-surface-200/60'
            }`}
          >
            <Clock className="w-3 h-3" />
            {countdown.text}
          </span>
        </div>

        {/* Event name */}
        <h3 className="text-lg font-display font-bold text-surface-50 mb-3 group-hover:text-accent-light transition-colors duration-300 line-clamp-2">
          {event.name}
        </h3>

        {/* Meta info */}
        <div className="space-y-2 mb-5">
          <div className="flex items-center gap-2 text-sm text-surface-200/60">
            <MapPin className="w-3.5 h-3.5 text-accent/60" />
            <span className="truncate">{event.venue}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-surface-200/60">
            <Calendar className="w-3.5 h-3.5 text-accent/60" />
            <span>
              {new Date(event.date).toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>
        </div>

        {/* Occupancy bar */}
        <div className="mb-4">
          <div className="flex justify-between items-center mb-1.5">
            <span className="text-xs text-surface-200/50 flex items-center gap-1">
              <Users className="w-3 h-3" />
              {totalBooked.toLocaleString()} / {totalSeats.toLocaleString()} sold
            </span>
            <span className="text-xs font-semibold text-accent">
              {occupancyPercent.toFixed(1)}%
            </span>
          </div>
          <div className="progress-bar">
            <div
              className="progress-fill"
              style={{ width: `${Math.min(100, occupancyPercent)}%` }}
            />
          </div>
        </div>

        {/* Footer: price + CTA */}
        <div className="flex items-end justify-between">
          <div>
            <span className="text-xs text-surface-200/40 block">From</span>
            <span className="price-tag text-2xl">
              ${cheapestPrice.toFixed(2)}
            </span>
          </div>
          {!isClosed ? (
            <div className="flex items-center gap-1 text-xs text-accent font-medium group-hover:gap-2 transition-all duration-300">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>View Prices</span>
            </div>
          ) : (
            <span className="text-xs text-red-400/80 font-medium uppercase">
              Closed
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
