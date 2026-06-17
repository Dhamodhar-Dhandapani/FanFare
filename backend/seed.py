"""
FanFare — Database Seeder
Creates 6 events with 3-4 seat tiers each for demonstration.
Run: python seed.py
"""

import asyncio
from datetime import datetime, timezone, timedelta
from database import async_session_factory, init_db
from models import Event, SeatTier, EventType, EventStatus


async def seed():
    """Seed the database with sample events and seat tiers."""
    await init_db()

    now = datetime.now(timezone.utc)

    events_data = [
        {
            "name": "Premier League Final",
            "event_type": EventType.FOOTBALL,
            "venue": "Wembley Stadium, London",
            "date": now + timedelta(days=3, hours=6),
            "total_seats": 90000,
            "historical_rating": 0.92,
            "social_buzz": 0.85,
            "status": EventStatus.OPEN,
            "image_url": None,
            "tiers": [
                {"tier_name": "VIP Box", "base_price": 450.00, "total_allocated": 5000},
                {"tier_name": "Premium", "base_price": 250.00, "total_allocated": 15000},
                {"tier_name": "Standard", "base_price": 120.00, "total_allocated": 35000},
                {"tier_name": "General", "base_price": 55.00, "total_allocated": 35000},
            ],
        },
        {
            "name": "Champions League Semi-Final",
            "event_type": EventType.FOOTBALL,
            "venue": "Santiago Bernabéu, Madrid",
            "date": now + timedelta(days=7, hours=3),
            "total_seats": 81044,
            "historical_rating": 0.95,
            "social_buzz": 0.78,
            "status": EventStatus.OPEN,
            "image_url": None,
            "tiers": [
                {"tier_name": "VIP Box", "base_price": 500.00, "total_allocated": 4000},
                {"tier_name": "Premium", "base_price": 280.00, "total_allocated": 12000},
                {"tier_name": "Standard", "base_price": 150.00, "total_allocated": 30044},
                {"tier_name": "General", "base_price": 65.00, "total_allocated": 35000},
            ],
        },
        {
            "name": "El Clásico — Barcelona vs Real Madrid",
            "event_type": EventType.FOOTBALL,
            "venue": "Camp Nou, Barcelona",
            "date": now + timedelta(days=14, hours=5),
            "total_seats": 99354,
            "historical_rating": 0.98,
            "social_buzz": 0.92,
            "status": EventStatus.OPEN,
            "image_url": None,
            "tiers": [
                {"tier_name": "VIP Box", "base_price": 520.00, "total_allocated": 6000},
                {"tier_name": "Premium", "base_price": 300.00, "total_allocated": 18000},
                {"tier_name": "Standard", "base_price": 160.00, "total_allocated": 40354},
                {"tier_name": "General", "base_price": 70.00, "total_allocated": 35000},
            ],
        },
        {
            "name": "IPL Final 2026",
            "event_type": EventType.CRICKET,
            "venue": "Narendra Modi Stadium, Ahmedabad",
            "date": now + timedelta(days=5, hours=8),
            "total_seats": 132000,
            "historical_rating": 0.88,
            "social_buzz": 0.90,
            "status": EventStatus.OPEN,
            "image_url": None,
            "tiers": [
                {"tier_name": "VIP Pavilion", "base_price": 400.00, "total_allocated": 8000},
                {"tier_name": "Premium Stand", "base_price": 200.00, "total_allocated": 24000},
                {"tier_name": "Standard", "base_price": 80.00, "total_allocated": 50000},
                {"tier_name": "General", "base_price": 30.00, "total_allocated": 50000},
            ],
        },
        {
            "name": "ICC Cricket World Cup Final",
            "event_type": EventType.CRICKET,
            "venue": "Lord's Cricket Ground, London",
            "date": now + timedelta(days=10, hours=4),
            "total_seats": 30000,
            "historical_rating": 0.94,
            "social_buzz": 0.82,
            "status": EventStatus.OPEN,
            "image_url": None,
            "tiers": [
                {"tier_name": "VIP Pavilion", "base_price": 480.00, "total_allocated": 2000},
                {"tier_name": "Premium", "base_price": 260.00, "total_allocated": 6000},
                {"tier_name": "Standard", "base_price": 130.00, "total_allocated": 12000},
                {"tier_name": "General", "base_price": 50.00, "total_allocated": 10000},
            ],
        },
        {
            "name": "Coldplay — Music of the Spheres World Tour",
            "event_type": EventType.CONCERT,
            "venue": "MetLife Stadium, New Jersey",
            "date": now + timedelta(days=2, hours=10),
            "total_seats": 82500,
            "historical_rating": 0.89,
            "social_buzz": 0.95,
            "status": EventStatus.OPEN,
            "image_url": None,
            "tiers": [
                {"tier_name": "Front Row VIP", "base_price": 500.00, "total_allocated": 3000},
                {"tier_name": "Floor Standing", "base_price": 220.00, "total_allocated": 15000},
                {"tier_name": "Lower Bowl", "base_price": 140.00, "total_allocated": 30000},
                {"tier_name": "Upper Bowl", "base_price": 60.00, "total_allocated": 34500},
            ],
        },
    ]

    async with async_session_factory() as session:
        async with session.begin():
            for event_data in events_data:
                tiers_data = event_data.pop("tiers")
                event = Event(**event_data)
                session.add(event)
                await session.flush()  # Get the event ID

                for tier_data in tiers_data:
                    tier = SeatTier(
                        event_id=event.id,
                        base_price=tier_data["base_price"],
                        current_price=tier_data["base_price"],  # Start at base
                        tier_name=tier_data["tier_name"],
                        total_allocated=tier_data["total_allocated"],
                        seats_booked=0,
                    )
                    session.add(tier)

    print("[OK] Database seeded successfully with 6 events and 24 seat tiers.")


if __name__ == "__main__":
    asyncio.run(seed())
