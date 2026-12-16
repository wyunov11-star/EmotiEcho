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
    from app.models.dream_segment import DreamSegment
    from app.models.emotion import Emotion


class DreamEmotion(Base):
    """Emotion records associated with dream segments."""

    __tablename__ = "dream_emotions"

    __table_args__ = (
        CheckConstraint(
            "intensity >= 0 AND intensity <= 10",
            name="check_dream_emotion_intensity"
        ),
        UniqueConstraint(
            "segment_id",
            "emotion_id",
            name="unique_segment_emotion"
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    segment_id: Mapped[int] = mapped_column(
        ForeignKey("dream_segments.id"),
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

    segment: Mapped["DreamSegment"] = relationship(
        back_populates="emotions"
    )

    emotion: Mapped["Emotion"] = relationship(
        back_populates="dream_emotions"
    )