from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    ForeignKey,
    Integer,
    UniqueConstraint
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.daily_event import DailyEvent
    from app.models.emotion import Emotion


class EventEmotion(Base):
    """Emotion records associated with daily events."""

    __tablename__ = "event_emotions"

    __table_args__ = (
        CheckConstraint(
            "intensity >= 0 AND intensity <= 10",
            name="check_event_emotion_intensity"
        ),
        UniqueConstraint(
            "event_id",
            "emotion_id",
            name="unique_event_emotion"
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    event_id: Mapped[int] = mapped_column(
        ForeignKey("daily_events.id"),
        nullable=False
    )

    emotion_id: Mapped[int] = mapped_column(
        ForeignKey("emotions.id"),
        nullable=False
    )

    intensity: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    event: Mapped["DailyEvent"] = relationship(
        back_populates="emotions"
    )

    emotion: Mapped["Emotion"] = relationship(
        back_populates="event_emotions"
    )