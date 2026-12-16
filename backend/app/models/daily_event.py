
from typing import TYPE_CHECKING
from datetime import datetime

from sqlalchemy import DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.event_emotion import EventEmotion


class DailyEvent(Base):
    """Daily life event records."""

    __tablename__ = "daily_events"

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    event_time: Mapped[datetime] = mapped_column(
        DateTime,
        nullable=False,
        index=True
    )

    title: Mapped[str] = mapped_column(
        String(200),
        nullable=False
    )

    description: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    emotions: Mapped[list["EventEmotion"]] = relationship(
        back_populates="event",
        cascade="all, delete-orphan"
    )

    @property
    def sentiment_score(self) -> float | None:
        """
        Calculate the intensity-weighted sentiment score
        of this daily event.
        """

        weighted_sum = 0.0
        total_intensity = 0

        for record in self.emotions:
            if record.emotion is None:
                continue

            sentiment = record.emotion.sentiment_score
            intensity = record.intensity

            if sentiment is None or intensity is None:
                continue

            weighted_sum += sentiment * intensity
            total_intensity += intensity

        if total_intensity == 0:
            return None

        return weighted_sum / total_intensity
