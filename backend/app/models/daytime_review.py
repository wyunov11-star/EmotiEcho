from typing import TYPE_CHECKING
from datetime import date

from sqlalchemy import (
    CheckConstraint,
    Date,
    ForeignKey,
    Integer,
    String
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.emotion import Emotion


class DaytimeReview(Base):
    """Daily daytime emotion review."""

    __tablename__ = "daytime_reviews"

    __table_args__ = (
        CheckConstraint(
            "intensity >= 0 AND intensity <= 10",
            name="check_daytime_review_intensity"
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    review_date: Mapped[date] = mapped_column(
        Date,
        unique=True,
        nullable=False,
        index=True
    )

    main_emotion_id: Mapped[int] = mapped_column(
        ForeignKey("emotions.id"),
        nullable=False
    )

    intensity: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    notes: Mapped[str | None] = mapped_column(
        String(1000),
        nullable=True
    )

    main_emotion: Mapped["Emotion"] = relationship(
        back_populates="daytime_reviews"
    )
