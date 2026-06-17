/**
 * FanFare — Customer Portal Component
 * Event detail page with real-time pricing, availability meters, and booking.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  MapPin,
  Calendar,
  Users,
  TrendingUp,
  TrendingDown,
  Minus,
  ShoppingCart,
  CheckCircle2,
  AlertTriangle,
  X,
  Zap,
  Ticket,
} from 'lucide-react';
import { getEvent, createBooking } from '../services/api';

const REFRESH_INTERVAL = 5000; // 5 seconds

function useCountdown(targetDate) {
  const [timeLeft, setTimeLeft] = useState({});

  useEffect(() => {
    function calc() {
      const now = new Date();
      const target = new Date(targetDate);
      const diff = target - now;
      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, expired: true });
        return;
      }
      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
        seconds: Math.floor((diff % (1000 * 60)) / 1000),
        expired: false,
      });
    }
    calc();
    const interval = setInterval(calc, 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  return timeLeft;
}

function CountdownUnit({ value, label }) {
  return (
    <div className="flex flex-col items-center">
      <div className="glass-card px-3 py-2 min-w-[52px] text-center border-glow">
        <span className="text-2xl font-display font-bold text-accent-light">
          {String(value).padStart(2, '0')}
        </span>
      </div>
      <span className="text-[10px] uppercase tracking-widest text-surface-200/40 mt-1.5">
        {label}
      </span>
    </div>
  );
}

function PriceIndicator({ current, base }) {
  const ratio = current / base;
  if (ratio > 1.05) {
    return (
      <span className="inline-flex items-center gap-0.5 text-red-400 text-xs font-semibold">
        <TrendingUp className="w-3 h-3" />
        {((ratio - 1) * 100).toFixed(0)}% surge
      </span>
    );
  }
  if (ratio < 0.95) {
    return (
      <span className="inline-flex items-center gap-0.5 text-green-400 text-xs font-semibold">
        <TrendingDown className="w-3 h-3" />
        {((1 - ratio) * 100).toFixed(0)}% drop
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 text-surface-200/40 text-xs">
      <Minus className="w-3 h-3" />
      Base price
    </span>
  );
}

export default function CustomerPortal() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [quantities, setQuantities] = useState({});
  const [bookingInProgress, setBookingInProgress] = useState(null);
  const [bookingResult, setBookingResult] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const prevPrices = useRef({});

  const fetchEvent = useCallback(async () => {
    try {
      const data = await getEvent(id);
      // Track price changes for animations
      if (event) {
        const newPriceMap = {};
        data.seat_tiers.forEach((t) => {
          newPriceMap[t.id] = t.current_price;
        });
        prevPrices.current = event.seat_tiers.reduce((acc, t) => {
          acc[t.id] = t.current_price;
          return acc;
        }, {});
      }
      setEvent(data);
      setError(null);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load event');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchEvent();
    const interval = setInterval(fetchEvent, REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchEvent]);

  const handleQuantityChange = (tierId, delta) => {
    setQuantities((prev) => {
      const current = prev[tierId] || 1;
      const newQty = Math.max(1, Math.min(10, current + delta));
      return { ...prev, [tierId]: newQty };
    });
  };

  const handleBook = async (tier) => {
    const qty = quantities[tier.id] || 1;
    setBookingInProgress(tier.id);
    try {
      const result = await createBooking(tier.id, qty);
      setBookingResult(result);
      setShowModal(true);
      await fetchEvent(); // Refresh prices
    } catch (err) {
      const detail = err.response?.data?.detail || 'Booking failed';
      setBookingResult({ error: detail });
      setShowModal(true);
    } finally {
      setBookingInProgress(null);
    }
  };

  const countdown = useCountdown(event?.date || new Date());

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="space-y-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-card h-32 shimmer" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="glass-card p-8 text-center">
          <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">Error</h2>
          <p className="text-surface-200/60 mb-6">{error || 'Event not found'}</p>
          <button onClick={() => navigate('/')} className="btn-ghost">
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const isClosed = event.status === 'closed' || countdown.expired;
  const totalBooked = event.seat_tiers.reduce((s, t) => s + t.seats_booked, 0);
  const totalAlloc = event.seat_tiers.reduce((s, t) => s + t.total_allocated, 0);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 animate-fade-in">
      {/* Back button */}
      <button
        onClick={() => navigate('/')}
        className="flex items-center gap-2 text-surface-200/60 hover:text-accent-light transition-colors mb-6 text-sm"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Events
      </button>

      {/* Hero Header */}
      <div className="glass-card p-8 mb-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-72 h-72 bg-gradient-radial from-accent/5 to-transparent" />
        <div className="relative">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6">
            <div className="flex-1">
              <span
                className={`badge-${event.event_type} mb-3 inline-flex`}
              >
                {event.event_type}
              </span>
              <h1 className="text-3xl md:text-4xl font-display font-bold text-surface-50 mb-3">
                {event.name}
              </h1>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-surface-200/60">
                  <MapPin className="w-4 h-4 text-accent/60" />
                  <span>{event.venue}</span>
                </div>
                <div className="flex items-center gap-2 text-surface-200/60">
                  <Calendar className="w-4 h-4 text-accent/60" />
                  <span>
                    {new Date(event.date).toLocaleDateString('en-US', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-surface-200/60">
                  <Users className="w-4 h-4 text-accent/60" />
                  <span>
                    {totalBooked.toLocaleString()} / {totalAlloc.toLocaleString()} tickets sold
                  </span>
                </div>
              </div>
            </div>

            {/* Countdown Timer */}
            <div className="flex-shrink-0">
              {isClosed ? (
                <div className="glass-card px-6 py-4 text-center border-red-500/30">
                  <span className="text-red-400 font-bold text-lg">Event Closed</span>
                </div>
              ) : (
                <div>
                  <div className="flex items-center gap-1 mb-3 justify-center">
                    <Clock className="w-3.5 h-3.5 text-accent/60" />
                    <span className="text-xs uppercase tracking-widest text-surface-200/40">
                      Time Remaining
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CountdownUnit value={countdown.days} label="Days" />
                    <span className="text-accent/40 text-xl font-light mt-[-18px]">:</span>
                    <CountdownUnit value={countdown.hours} label="Hours" />
                    <span className="text-accent/40 text-xl font-light mt-[-18px]">:</span>
                    <CountdownUnit value={countdown.minutes} label="Mins" />
                    <span className="text-accent/40 text-xl font-light mt-[-18px]">:</span>
                    <CountdownUnit value={countdown.seconds} label="Secs" />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Overall occupancy bar */}
          <div className="mt-6">
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs text-surface-200/40">Overall Occupancy</span>
              <span className="text-xs font-semibold text-accent">
                {totalAlloc > 0 ? ((totalBooked / totalAlloc) * 100).toFixed(1) : 0}%
              </span>
            </div>
            <div className="progress-bar">
              <div
                className="progress-fill"
                style={{
                  width: `${totalAlloc > 0 ? Math.min(100, (totalBooked / totalAlloc) * 100) : 0}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Seat Tiers */}
      <div className="mb-4 flex items-center gap-2">
        <Ticket className="w-5 h-5 text-accent" />
        <h2 className="text-xl font-display font-bold">Select Your Tickets</h2>
        <div className="flex-1 h-px bg-surface-700/50 ml-3" />
        <span className="text-xs text-surface-200/30 flex items-center gap-1">
          <Zap className="w-3 h-3" />
          Prices refresh every 5s
        </span>
      </div>

      <div className="grid gap-4">
        {event.seat_tiers.map((tier, index) => {
          const qty = quantities[tier.id] || 1;
          const soldOut = tier.seats_available <= 0;
          const isBooking = bookingInProgress === tier.id;
          const prevPrice = prevPrices.current[tier.id];
          const priceChanged = prevPrice && prevPrice !== tier.current_price;

          return (
            <div
              key={tier.id}
              className={`glass-card p-6 animate-slide-up ${
                soldOut ? 'opacity-50' : ''
              }`}
              style={{ animationDelay: `${index * 80}ms` }}
              id={`tier-card-${tier.id}`}
            >
              <div className="flex flex-col md:flex-row md:items-center gap-4">
                {/* Tier Info */}
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-lg font-display font-bold text-surface-50">
                      {tier.tier_name}
                    </h3>
                    <PriceIndicator current={tier.current_price} base={tier.base_price} />
                  </div>

                  {/* Availability */}
                  <div className="mb-3">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-xs text-surface-200/50">
                        {tier.seats_available.toLocaleString()} of{' '}
                        {tier.total_allocated.toLocaleString()} available
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          tier.occupancy_percent > 90
                            ? 'text-red-400'
                            : tier.occupancy_percent > 70
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                        }`}
                      >
                        {tier.occupancy_percent}% filled
                      </span>
                    </div>
                    <div className="progress-bar">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.min(100, tier.occupancy_percent)}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Base price */}
                  <span className="text-xs text-surface-200/30">
                    Base: ${tier.base_price.toFixed(2)}
                  </span>
                </div>

                {/* Price + Booking */}
                <div className="flex items-center gap-4 md:gap-6">
                  {/* Dynamic Price */}
                  <div className="text-right">
                    <span className="text-xs text-surface-200/40 block">Current Price</span>
                    <span
                      className={`price-tag text-3xl transition-all duration-500 ${
                        priceChanged ? 'animate-scale-in' : ''
                      }`}
                    >
                      ${tier.current_price.toFixed(2)}
                    </span>
                  </div>

                  {/* Quantity Selector */}
                  {!isClosed && !soldOut && (
                    <div className="flex items-center gap-0 border border-surface-700/50 rounded-xl overflow-hidden">
                      <button
                        onClick={() => handleQuantityChange(tier.id, -1)}
                        className="px-3 py-2 text-surface-200/60 hover:text-accent hover:bg-surface-800/50 transition-colors"
                        disabled={qty <= 1}
                      >
                        −
                      </button>
                      <span className="px-3 py-2 text-sm font-semibold min-w-[36px] text-center border-x border-surface-700/50">
                        {qty}
                      </span>
                      <button
                        onClick={() => handleQuantityChange(tier.id, 1)}
                        className="px-3 py-2 text-surface-200/60 hover:text-accent hover:bg-surface-800/50 transition-colors"
                        disabled={qty >= Math.min(10, tier.seats_available)}
                      >
                        +
                      </button>
                    </div>
                  )}

                  {/* Book Button */}
                  {!isClosed && !soldOut && (
                    <button
                      onClick={() => handleBook(tier)}
                      disabled={isBooking}
                      className="btn-accent whitespace-nowrap flex items-center gap-2"
                    >
                      {isBooking ? (
                        <span className="animate-spin w-4 h-4 border-2 border-surface-950/30 border-t-surface-950 rounded-full" />
                      ) : (
                        <ShoppingCart className="w-4 h-4" />
                      )}
                      {isBooking ? 'Booking...' : `$${(tier.current_price * qty).toFixed(2)}`}
                    </button>
                  )}

                  {soldOut && (
                    <span className="text-red-400 font-semibold text-sm uppercase tracking-wide">
                      Sold Out
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Booking Result Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="glass-card p-8 max-w-md w-full animate-scale-in border-glow relative">
            <button
              onClick={() => {
                setShowModal(false);
                setBookingResult(null);
              }}
              className="absolute top-4 right-4 text-surface-200/40 hover:text-accent transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {bookingResult?.error ? (
              <>
                <div className="w-16 h-16 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center mx-auto mb-4">
                  <AlertTriangle className="w-8 h-8 text-red-400" />
                </div>
                <h3 className="text-xl font-display font-bold text-center mb-2">
                  Booking Failed
                </h3>
                <p className="text-surface-200/60 text-center text-sm">
                  {bookingResult.error}
                </p>
              </>
            ) : (
              <>
                <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                </div>
                <h3 className="text-xl font-display font-bold text-center mb-2">
                  Booking Confirmed!
                </h3>
                <div className="space-y-3 mt-6">
                  <div className="flex justify-between text-sm">
                    <span className="text-surface-200/50">Event</span>
                    <span className="font-medium">{bookingResult.event_name}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-surface-200/50">Tier</span>
                    <span className="font-medium">{bookingResult.tier_name}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-surface-200/50">Tickets</span>
                    <span className="font-medium">{bookingResult.quantity}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-surface-200/50">Price per ticket</span>
                    <span className="font-medium">
                      ${bookingResult.price_paid_per_ticket?.toFixed(2)}
                    </span>
                  </div>
                  <div className="border-t border-surface-700/50 pt-3 flex justify-between">
                    <span className="font-semibold">Total Paid</span>
                    <span className="price-tag text-xl">
                      ${bookingResult.total_price?.toFixed(2)}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-surface-200/30 text-center mt-4">
                  Booking #{bookingResult.id} •{' '}
                  {new Date(bookingResult.booked_at).toLocaleString()}
                </p>
              </>
            )}

            <button
              onClick={() => {
                setShowModal(false);
                setBookingResult(null);
              }}
              className="btn-ghost w-full mt-6"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
