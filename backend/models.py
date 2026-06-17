"""
FanFare — SQLAlchemy ORM Models
Event, SeatTier, and Booking tables with relationships.
"""

from datetime import datetime, timezone
from sqlalchemy import (
    Column, Integer, String, Float, DateTime, ForeignKey, Enum as SAEnum, CheckConstraint
)
from sqlalchemy.orm import relationship
from database import Base
import enum


class EventType(str, enum.Enum):
    FOOTBALL = "football"
    CRICKET = "cricket"
    CONCERT = "concert"


class EventStatus(str, enum.Enum):
    OPEN = "open"
    CLOSED = "closed"


class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String(255), nullable=False)
    event_type = Column(SAEnum(EventType), nullable=False)
    venue = Column(String(255), nullable=False, default="Main Stadium")
    date = Column(DateTime(timezone=True), nullable=False)
    total_seats = Column(Integer, nullable=False)
    historical_rating = Column(Float, nullable=False, default=0.5)  # F_fanbase: 0.0 - 1.0
    social_buzz = Column(Float, nullable=False, default=0.5)        # S_social:  0.0 - 1.0
    status = Column(SAEnum(EventStatus), nullable=False, default=EventStatus.OPEN)
    image_url = Column(String(512), nullable=True)

    # Relationships
    seat_tiers = relationship("SeatTier", back_populates="event", lazy="selectin")

    __table_args__ = (
        CheckConstraint("historical_rating >= 0.0 AND historical_rating <= 1.0", name="ck_historical_rating_range"),
        CheckConstraint("social_buzz >= 0.0 AND social_buzz <= 1.0", name="ck_social_buzz_range"),
    )


class SeatTier(Base):
    __tablename__ = "seat_tiers"

    id = Column(Integer, primary_key=True, autoincrement=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False)
    tier_name = Column(String(100), nullable=False)  # e.g. "VIP", "Premium", "Standard", "General"
    base_price = Column(Float, nullable=False)
    current_price = Column(Float, nullable=False)  # Dynamically recalculated
    total_allocated = Column(Integer, nullable=False)
    seats_booked = Column(Integer, nullable=False, default=0)

    # Relationships
    event = relationship("Event", back_populates="seat_tiers")
    bookings = relationship("Booking", back_populates="seat_tier", lazy="selectin")

    __table_args__ = (
        CheckConstraint("seats_booked >= 0", name="ck_seats_booked_non_negative"),
        CheckConstraint("seats_booked <= total_allocated", name="ck_seats_booked_max"),
        CheckConstraint("base_price > 0", name="ck_base_price_positive"),
    )

    @property
    def seats_available(self) -> int:
        return self.total_allocated - self.seats_booked

    @property
    def occupancy_percent(self) -> float:
        if self.total_allocated == 0:
            return 100.0
        return round((self.seats_booked / self.total_allocated) * 100, 1)


class Booking(Base):
    __tablename__ = "bookings"

    id = Column(Integer, primary_key=True, autoincrement=True)
    seat_tier_id = Column(Integer, ForeignKey("seat_tiers.id", ondelete="CASCADE"), nullable=False)
    quantity = Column(Integer, nullable=False)
    price_paid_per_ticket = Column(Float, nullable=False)
    total_price = Column(Float, nullable=False)
    booked_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))

    # Relationships
    seat_tier = relationship("SeatTier", back_populates="bookings")

    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_quantity_positive"),
        CheckConstraint("price_paid_per_ticket > 0", name="ck_price_positive"),
    )
