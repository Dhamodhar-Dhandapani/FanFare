"""
FanFare — FastAPI Application
Main entry point with all API routes, CORS, background tasks, and concurrency-safe booking.
"""

import asyncio
from datetime import datetime, timezone, timedelta
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select, update, func, text
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db, init_db, async_session_factory
from models import Event, SeatTier, Booking, EventStatus
from schemas import (
    EventOut,
    EventDetailOut,
    SeatTierOut,
    BookingCreate,
    BookingOut,
    PriceSimulationRequest,
    PriceSimulationResponse,
    SimulatedTierPrice,
)
from pricing import calculate_dynamic_price


# ─── Background Task: Auto-close expired events ─────────────────────────────

async def auto_close_expired_events():
    """Periodically checks for events past their date and marks them as CLOSED."""
    while True:
        try:
            async with async_session_factory() as session:
                async with session.begin():
                    now = datetime.now(timezone.utc)
                    stmt = (
                        update(Event)
                        .where(Event.date < now, Event.status == EventStatus.OPEN)
                        .values(status=EventStatus.CLOSED)
                    )
                    result = await session.execute(stmt)
                    if result.rowcount > 0:
                        print(f"[AUTO-CLOSE] Closed {result.rowcount} expired event(s).")
        except Exception as e:
            print(f"[WARNING] Error in auto-close task: {e}")
        await asyncio.sleep(60)  # Check every 60 seconds


# ─── Application Lifespan ────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize database and start background tasks on startup."""
    await init_db()
    # Start background auto-close task
    task = asyncio.create_task(auto_close_expired_events())
    print("[START] FanFare API started. Database initialized.")
    yield
    # Cleanup
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


# ─── FastAPI App ─────────────────────────────────────────────────────────────

app = FastAPI(
    title="FanFare — Dynamic Ticket Pricing API",
    description="Real-time dynamic pricing engine for sports events and concerts",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow the React dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Helpers ─────────────────────────────────────────────────────────────────

async def get_bookings_last_10_min(session: AsyncSession, seat_tier_id: int) -> int:
    """Count bookings for a seat tier in the last 10 minutes (for velocity calc)."""
    ten_minutes_ago = datetime.now(timezone.utc) - timedelta(minutes=10)
    result = await session.execute(
        select(func.coalesce(func.sum(Booking.quantity), 0)).where(
            Booking.seat_tier_id == seat_tier_id,
            Booking.booked_at >= ten_minutes_ago,
        )
    )
    return result.scalar_one()


async def recalculate_tier_price(session: AsyncSession, tier: SeatTier, event: Event) -> float:
    """Recalculate and persist the dynamic price for a single seat tier."""
    bookings_recent = await get_bookings_last_10_min(session, tier.id)

    price_data = calculate_dynamic_price(
        base_price=tier.base_price,
        historical_rating=event.historical_rating,
        social_buzz=event.social_buzz,
        seats_booked=tier.seats_booked,
        total_allocated=tier.total_allocated,
        event_date=event.date,
        bookings_last_10_min=bookings_recent,
    )

    new_price = price_data["dynamic_price"]

    # Persist updated price
    tier.current_price = new_price
    session.add(tier)

    return new_price


def build_seat_tier_out(tier: SeatTier) -> SeatTierOut:
    """Convert a SeatTier ORM object to Pydantic output model."""
    return SeatTierOut(
        id=tier.id,
        tier_name=tier.tier_name,
        base_price=tier.base_price,
        current_price=tier.current_price,
        total_allocated=tier.total_allocated,
        seats_booked=tier.seats_booked,
        seats_available=tier.seats_available,
        occupancy_percent=tier.occupancy_percent,
    )


def build_event_out(event: Event) -> EventOut:
    """Convert an Event ORM object to Pydantic output model."""
    return EventOut(
        id=event.id,
        name=event.name,
        event_type=event.event_type.value if hasattr(event.event_type, "value") else event.event_type,
        venue=event.venue,
        date=event.date,
        total_seats=event.total_seats,
        historical_rating=event.historical_rating,
        social_buzz=event.social_buzz,
        status=event.status.value if hasattr(event.status, "value") else event.status,
        image_url=event.image_url,
        seat_tiers=[build_seat_tier_out(t) for t in event.seat_tiers],
    )


# ─── API Routes ──────────────────────────────────────────────────────────────

@app.get("/api/events", response_model=list[EventOut], tags=["Events"])
async def list_events(db: AsyncSession = Depends(get_db)):
    """Fetch all events with dynamically recalculated prices."""
    result = await db.execute(select(Event).order_by(Event.date))
    events = result.scalars().all()

    # Recalculate prices for all tiers
    for event in events:
        if event.status == EventStatus.OPEN:
            for tier in event.seat_tiers:
                await recalculate_tier_price(db, tier, event)

    await db.commit()

    return [build_event_out(e) for e in events]


@app.get("/api/events/{event_id}", response_model=EventDetailOut, tags=["Events"])
async def get_event(event_id: int, db: AsyncSession = Depends(get_db)):
    """Fetch a single event with full seat tier details and recalculated prices."""
    result = await db.execute(select(Event).where(Event.id == event_id))
    event = result.scalar_one_or_none()

    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    # Auto-close if expired
    if event.status == EventStatus.OPEN:
        now = datetime.now(timezone.utc)
        event_date = event.date
        if event_date.tzinfo is None:
            event_date = event_date.replace(tzinfo=timezone.utc)
        if event_date < now:
            event.status = EventStatus.CLOSED
            await db.commit()

    # Recalculate prices
    if event.status == EventStatus.OPEN:
        for tier in event.seat_tiers:
            await recalculate_tier_price(db, tier, event)
        await db.commit()

    return build_event_out(event)


@app.post("/api/bookings", response_model=BookingOut, tags=["Bookings"])
async def create_booking(booking_in: BookingCreate, db: AsyncSession = Depends(get_db)):
    """
    Create a booking with concurrency-safe seat reservation.

    Uses an atomic UPDATE ... WHERE seats_booked + qty <= total_allocated
    to prevent overselling. This is the optimistic concurrency control pattern.
    """
    # 1. Fetch the seat tier
    result = await db.execute(
        select(SeatTier).where(SeatTier.id == booking_in.seat_tier_id)
    )
    tier = result.scalar_one_or_none()

    if tier is None:
        raise HTTPException(status_code=404, detail="Seat tier not found")

    # 2. Fetch the parent event
    result = await db.execute(select(Event).where(Event.id == tier.event_id))
    event = result.scalar_one_or_none()

    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    # 3. Check if event is still open
    if event.status == EventStatus.CLOSED:
        raise HTTPException(status_code=400, detail="This event is closed for bookings")

    # Auto-close check
    now = datetime.now(timezone.utc)
    event_date = event.date
    if event_date.tzinfo is None:
        event_date = event_date.replace(tzinfo=timezone.utc)
    if event_date < now:
        event.status = EventStatus.CLOSED
        await db.commit()
        raise HTTPException(status_code=400, detail="This event has expired and is now closed")

    # 4. Recalculate the price at the moment of booking
    bookings_recent = await get_bookings_last_10_min(db, tier.id)
    price_data = calculate_dynamic_price(
        base_price=tier.base_price,
        historical_rating=event.historical_rating,
        social_buzz=event.social_buzz,
        seats_booked=tier.seats_booked,
        total_allocated=tier.total_allocated,
        event_date=event.date,
        bookings_last_10_min=bookings_recent,
    )
    price_per_ticket = price_data["dynamic_price"]

    # 5. ATOMIC SEAT RESERVATION — Optimistic concurrency control
    # This single UPDATE ensures no overselling even under concurrent requests.
    # If another transaction already booked the remaining seats, rowcount will be 0.
    update_stmt = (
        update(SeatTier)
        .where(
            SeatTier.id == booking_in.seat_tier_id,
            SeatTier.seats_booked + booking_in.quantity <= SeatTier.total_allocated,
        )
        .values(
            seats_booked=SeatTier.seats_booked + booking_in.quantity,
            current_price=price_per_ticket,
        )
    )
    result = await db.execute(update_stmt)

    if result.rowcount == 0:
        raise HTTPException(
            status_code=409,
            detail=f"Not enough seats available. Requested {booking_in.quantity}, "
                   f"but only {tier.seats_available} remain.",
        )

    # 6. Create the booking record
    total_price = round(price_per_ticket * booking_in.quantity, 2)
    booking = Booking(
        seat_tier_id=booking_in.seat_tier_id,
        quantity=booking_in.quantity,
        price_paid_per_ticket=price_per_ticket,
        total_price=total_price,
        booked_at=now,
    )
    db.add(booking)
    await db.commit()
    await db.refresh(booking)

    # Refresh tier to get updated counts
    await db.refresh(tier)

    return BookingOut(
        id=booking.id,
        seat_tier_id=booking.seat_tier_id,
        quantity=booking.quantity,
        price_paid_per_ticket=booking.price_paid_per_ticket,
        total_price=booking.total_price,
        booked_at=booking.booked_at,
        tier_name=tier.tier_name,
        event_name=event.name,
    )


@app.post(
    "/api/events/{event_id}/simulate",
    response_model=PriceSimulationResponse,
    tags=["Admin"],
)
async def simulate_prices(
    event_id: int,
    simulation: PriceSimulationRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Admin endpoint: simulate price changes without persisting.
    Accepts overrides for social_buzz and velocity, returns calculated prices.
    """
    result = await db.execute(select(Event).where(Event.id == event_id))
    event = result.scalar_one_or_none()

    if event is None:
        raise HTTPException(status_code=404, detail="Event not found")

    simulated_tiers = []
    total_revenue = 0.0
    total_booked = 0
    total_capacity = 0

    for tier in event.seat_tiers:
        price_data = calculate_dynamic_price(
            base_price=tier.base_price,
            historical_rating=event.historical_rating,
            social_buzz=event.social_buzz,
            seats_booked=tier.seats_booked,
            total_allocated=tier.total_allocated,
            event_date=event.date,
            velocity_override=simulation.velocity_override,
            social_buzz_override=simulation.social_buzz_override,
        )

        simulated_tiers.append(SimulatedTierPrice(
            tier_id=tier.id,
            tier_name=tier.tier_name,
            base_price=tier.base_price,
            simulated_price=price_data["dynamic_price"],
            multiplier=price_data["multiplier"],
            scarcity_factor=price_data["omega_scarcity"],
            seats_available=tier.seats_available,
            total_allocated=tier.total_allocated,
        ))

        total_revenue += price_data["dynamic_price"] * tier.seats_available
        total_booked += tier.seats_booked
        total_capacity += tier.total_allocated

    occupancy = round((total_booked / max(1, total_capacity)) * 100, 1)

    return PriceSimulationResponse(
        event_id=event.id,
        event_name=event.name,
        tiers=simulated_tiers,
        total_revenue_potential=round(total_revenue, 2),
        total_booked=total_booked,
        total_capacity=total_capacity,
        occupancy_percent=occupancy,
    )


@app.get("/api/stats", tags=["Admin"])
async def get_stats(db: AsyncSession = Depends(get_db)):
    """Global statistics for the admin dashboard."""
    # Total bookings and revenue
    booking_stats = await db.execute(
        select(
            func.count(Booking.id).label("total_bookings"),
            func.coalesce(func.sum(Booking.total_price), 0).label("total_revenue"),
            func.coalesce(func.sum(Booking.quantity), 0).label("total_tickets_sold"),
        )
    )
    stats = booking_stats.one()

    # Total events
    event_count = await db.execute(
        select(func.count(Event.id))
    )

    # Total capacity and occupancy
    capacity_stats = await db.execute(
        select(
            func.coalesce(func.sum(SeatTier.total_allocated), 0).label("total_capacity"),
            func.coalesce(func.sum(SeatTier.seats_booked), 0).label("total_booked"),
        )
    )
    cap = capacity_stats.one()

    return {
        "total_bookings": stats.total_bookings,
        "total_revenue": round(float(stats.total_revenue), 2),
        "total_tickets_sold": int(stats.total_tickets_sold),
        "total_events": event_count.scalar_one(),
        "total_capacity": int(cap.total_capacity),
        "total_booked": int(cap.total_booked),
        "occupancy_percent": round(
            (int(cap.total_booked) / max(1, int(cap.total_capacity))) * 100, 1
        ),
    }


# ─── Health Check ────────────────────────────────────────────────────────────

@app.get("/api/health", tags=["System"])
async def health_check():
    return {"status": "healthy", "service": "FanFare API", "version": "1.0.0"}
