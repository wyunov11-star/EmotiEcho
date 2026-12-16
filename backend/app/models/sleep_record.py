
from typing import TYPE_CHECKING
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.dream import Dream


class SleepRecord(Base):
    """Sleep records."""

    __tablename__ = "sleep_records"

    __table_args__ = (
        CheckConstraint(
            "sleep_end > sleep_start",
            name="check_sleep_time_order"
        ),
        CheckConstraint(
            "sleep_quality IS NULL OR (sleep_quality >= 0 AND sleep_quality <= 10)",
            name="check_sleep_quality_range"
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    sleep_start: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False
    )

    sleep_end: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False
    )

    sleep_quality: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True
    )

    notes: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    dreams: Mapped[list["Dream"]] = relationship(
        back_populates="sleep_record"
    )
