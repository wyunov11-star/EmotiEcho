from typing import TYPE_CHECKING

from sqlalchemy import Boolean, CheckConstraint, Float, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.event_emotion import EventEmotion
    from app.models.dream_emotion import DreamEmotion
    from app.models.daytime_review import DaytimeReview


class Emotion(Base):
    """Available emotion categories."""

    __tablename__ = "emotions"

    __table_args__ = (
        CheckConstraint(
            "sentiment_score >= -1 AND sentiment_score <= 1",
            name="check_emotion_sentiment_score"
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    name: Mapped[str] = mapped_column(
        String(50),
        unique=True,
        nullable=False
    )

    sentiment_score: Mapped[float] = mapped_column(
        Float,
        nullable=False
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        nullable=False
    )

    event_emotions: Mapped[list["EventEmotion"]] = relationship(
        back_populates="emotion"
    )

    dream_emotions: Mapped[list["DreamEmotion"]] = relationship(
        back_populates="emotion"
    )

    daytime_reviews: Mapped[list["DaytimeReview"]] = relationship(
        back_populates="main_emotion"
    )
