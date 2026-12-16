from typing import TYPE_CHECKING
from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.dream_segment import DreamSegment
    from app.models.sleep_record import SleepRecord


class Dream(Base):
    """Original dream records."""

    __tablename__ = "dreams"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    dream_date: Mapped[date] = mapped_column(
        Date,
        nullable=False,
        index=True
    )

    sleep_record_id: Mapped[int] = mapped_column(
        ForeignKey("sleep_records.id", ondelete="RESTRICT"),
        nullable=False,
        index=True
    )

    content: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        default=datetime.now,
        nullable=False
    )

    sleep_record: Mapped["SleepRecord"] = relationship(
        back_populates="dreams"
    )

    segments: Mapped[list["DreamSegment"]] = relationship(
        back_populates="dream",
        cascade="all, delete-orphan"
    )
