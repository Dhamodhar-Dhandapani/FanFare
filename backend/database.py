"""
FanFare — Database Configuration
Async SQLAlchemy engine with aiosqlite for local development.
Architected to swap to PostgreSQL by changing DATABASE_URL only.
"""

import os
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./fanfare.db")

engine = create_async_engine(
    DATABASE_URL,
    echo=False,
    # SQLite requires these for proper async concurrency
    connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {},
)

async_session_factory = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    """Declarative base for all ORM models."""
    pass


async def get_db():
    """FastAPI dependency that yields an async database session."""
    async with async_session_factory() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db():
    """Create all tables. Called once on application startup."""
    async with engine.begin() as conn:
        from models import Event, SeatTier, Booking  # noqa: F401
        await conn.run_sync(Base.metadata.create_all)
