"""
FanFare — Dynamic Pricing Engine

Implements the multi-variable demand pricing formula:

    P_dynamic = P_base × (1 + α·F_fanbase + β·S_social + γ·V_velocity) × Θ_time × Ω_scarcity

All factors are bounded and normalized between 0 and 1.
Final price is clamped to [P_base, 3.5 × P_base].
"""

from datetime import datetime, timezone
from typing import Optional

# ─── Tunable Coefficients ────────────────────────────────────────────────────
ALPHA = 0.15   # Weight for fanbase/historical strength
BETA = 0.25    # Weight for social media buzz
GAMMA = 0.35   # Weight for booking velocity

# ─── Price Guards ────────────────────────────────────────────────────────────
MAX_MULTIPLIER = 3.5   # Ceiling: 3.5 × P_base
MIN_MULTIPLIER = 1.0   # Floor: never below P_base


def clamp(value: float, low: float, high: float) -> float:
    """Clamp a value between low and high bounds."""
    return max(low, min(high, value))


def compute_velocity(
    bookings_last_10_min: int,
    total_allocated: int,
    velocity_override: Optional[float] = None,
) -> float:
    """
    V_velocity: Ticket booking speed.
    Calculated as bookings in last 10 minutes divided by 10% of total capacity.
    Result is normalized to [0, 1].
    """
    if velocity_override is not None:
        return clamp(velocity_override, 0.0, 1.0)

    if total_allocated <= 0:
        return 0.0

    # 10% of capacity as the "hot" threshold
    threshold = total_allocated * 0.1
    if threshold <= 0:
        return 0.0

    raw_velocity = bookings_last_10_min / threshold
    return clamp(raw_velocity, 0.0, 1.0)


def compute_time_factor(
    event_date: datetime,
    seats_booked: int,
    total_allocated: int,
    now: Optional[datetime] = None,
) -> float:
    """
    Θ_time: Time-decay factor with demand-aware non-linear scaling.

    - If demand is high and event is within 24h: surge up to 1.5
    - If demand is low and event is within 6h: decay toward 0.85
    - Otherwise: 1.0
    - If event has passed: returns 0.0 (triggers closure)
    """
    if now is None:
        now = datetime.now(timezone.utc)

    # Ensure both datetimes are timezone-aware for comparison
    if event_date.tzinfo is None:
        event_date = event_date.replace(tzinfo=timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)

    hours_left = (event_date - now).total_seconds() / 3600.0

    # Event has passed
    if hours_left <= 0:
        return 0.0

    # Compute demand ratio
    demand_ratio = seats_booked / max(1, total_allocated)

    # Within 24 hours — non-linear scaling based on demand
    if hours_left < 24:
        # Normalized time urgency: 1.0 at event time, 0.0 at 24h before
        time_urgency = 1.0 - (hours_left / 24.0)

        if demand_ratio > 0.6:
            # High demand + approaching event = price surge
            # Scale from 1.0 up to 1.5 as urgency increases
            return 1.0 + (0.5 * time_urgency * demand_ratio)
        elif demand_ratio < 0.3 and hours_left < 6:
            # Low demand + very close to event = slight decay to fill seats
            # But never go below 0.85 (floor guard will catch the rest)
            decay = 0.15 * time_urgency * (1.0 - demand_ratio)
            return max(0.85, 1.0 - decay)

    return 1.0


def compute_scarcity(seats_booked: int, total_allocated: int) -> float:
    """
    Ω_scarcity: Capacity multiplier.
    Ω = total_allocated / available_seats
    Capped at 3.0 to prevent extreme spikes when only a few seats remain.
    """
    available = total_allocated - seats_booked
    if available <= 0:
        return 3.0  # Maximum scarcity — sold out

    raw_scarcity = total_allocated / available
    return clamp(raw_scarcity, 1.0, 3.0)


def calculate_dynamic_price(
    base_price: float,
    historical_rating: float,
    social_buzz: float,
    seats_booked: int,
    total_allocated: int,
    event_date: datetime,
    bookings_last_10_min: int = 0,
    velocity_override: Optional[float] = None,
    social_buzz_override: Optional[float] = None,
    now: Optional[datetime] = None,
) -> dict:
    """
    Master pricing function.

    P_dynamic = P_base × (1 + α·F + β·S + γ·V) × Θ × Ω

    Returns a dict with the final price and all intermediate factors for
    transparency/debugging in the admin dashboard.
    """
    # Normalize inputs to [0, 1]
    f_fanbase = clamp(historical_rating, 0.0, 1.0)
    s_social = clamp(social_buzz_override if social_buzz_override is not None else social_buzz, 0.0, 1.0)

    # Compute velocity
    v_velocity = compute_velocity(bookings_last_10_min, total_allocated, velocity_override)

    # Demand factor: (1 + α·F + β·S + γ·V)
    demand_factor = 1.0 + (ALPHA * f_fanbase) + (BETA * s_social) + (GAMMA * v_velocity)

    # Time factor
    theta_time = compute_time_factor(event_date, seats_booked, total_allocated, now)

    # Scarcity factor
    omega_scarcity = compute_scarcity(seats_booked, total_allocated)

    # If event is expired (theta = 0), price is base (event should be closed)
    if theta_time == 0.0:
        return {
            "dynamic_price": base_price,
            "base_price": base_price,
            "demand_factor": demand_factor,
            "f_fanbase": f_fanbase,
            "s_social": s_social,
            "v_velocity": v_velocity,
            "theta_time": 0.0,
            "omega_scarcity": omega_scarcity,
            "multiplier": 1.0,
            "event_expired": True,
        }

    # Raw dynamic price
    raw_price = base_price * demand_factor * theta_time * omega_scarcity

    # Floor guard: never below base price
    final_price = max(base_price, raw_price)

    # Ceiling guard: never above 3.5 × base price
    ceiling = base_price * MAX_MULTIPLIER
    final_price = min(ceiling, final_price)

    # Round to 2 decimal places for currency
    final_price = round(final_price, 2)

    multiplier = round(final_price / base_price, 3) if base_price > 0 else 1.0

    return {
        "dynamic_price": final_price,
        "base_price": base_price,
        "demand_factor": round(demand_factor, 4),
        "f_fanbase": round(f_fanbase, 4),
        "s_social": round(s_social, 4),
        "v_velocity": round(v_velocity, 4),
        "theta_time": round(theta_time, 4),
        "omega_scarcity": round(omega_scarcity, 4),
        "multiplier": multiplier,
        "event_expired": False,
    }
