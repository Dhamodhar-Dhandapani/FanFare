"""
FanFare — Pydantic v2 Schemas
Request/Response validation models for the API layer.
"""

from datetime import datetime
from pydantic import BaseModel, Field, field_validator
from typing import Optional


# ─── Seat Tier Schemas ───────────────────────────────────────────────────────

class SeatTierOut(BaseModel):
    id: int
    tier_name: str
    base_price: float
    current_price: float
    total_allocated: int
    seats_booked: int
    seats_available: int
    occupancy_percent: float

    model_config = {"from_attributes": True}


# ─── Event Schemas ───────────────────────────────────────────────────────────

class EventOut(BaseModel):
    id: int
    name: str
    event_type: str
    venue: str
    date: datetime
    total_seats: int
    historical_rating: float
    social_buzz: float
    status: str
    image_url: Optional[str] = None
    seat_tiers: list[SeatTierOut] = []

    model_config = {"from_attributes": True}


class EventDetailOut(EventOut):
    """Extended event detail — same fields for now, extensible later."""
    pass


# ─── Booking Schemas ─────────────────────────────────────────────────────────

class BookingCreate(BaseModel):
    seat_tier_id: int = Field(..., gt=0, description="ID of the seat tier to book")
    quantity: int = Field(..., gt=0, le=10, description="Number of tickets (1-10)")

    @field_validator("quantity")
    @classmethod
    def validate_quantity(cls, v: int) -> int:
        if v < 1:
            raise ValueError("Quantity must be at least 1")
        if v > 10:
            raise ValueError("Maximum 10 tickets per booking")
        return v


class BookingOut(BaseModel):
    id: int
    seat_tier_id: int
    quantity: int
    price_paid_per_ticket: float
    total_price: float
    booked_at: datetime
    tier_name: str = ""
    event_name: str = ""

    model_config = {"from_attributes": True}


# ─── Price Simulation Schemas ────────────────────────────────────────────────

class PriceSimulationRequest(BaseModel):
    social_buzz_override: float = Field(
        0.5, ge=0.0, le=1.0,
        description="Override social media buzz factor (0.0 - 1.0)"
    )
    velocity_override: float = Field(
        0.0, ge=0.0, le=1.0,
        description="Override ticket booking velocity (0.0 - 1.0)"
    )


class SimulatedTierPrice(BaseModel):
    tier_id: int
    tier_name: str
    base_price: float
    simulated_price: float
    multiplier: float
    scarcity_factor: float
    seats_available: int
    total_allocated: int


class PriceSimulationResponse(BaseModel):
    event_id: int
    event_name: str
    tiers: list[SimulatedTierPrice]
    total_revenue_potential: float
    total_booked: int
    total_capacity: int
    occupancy_percent: float
