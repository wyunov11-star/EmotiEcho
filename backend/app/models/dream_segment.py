from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    ForeignKey,
    Integer,
    Text,
    UniqueConstraint
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

if TYPE_CHECKING:
    from app.models.dream import Dream
    from app.models.dream_emotion import DreamEmotion


class DreamSegment(Base):
    """Individual segments of a dream."""

    __tablename__ = "dream_segments"

    __table_args__ = (
        CheckConstraint(
            "segment_order >= 1",
            name="check_dream_segment_order"
        ),
        UniqueConstraint(
            "dream_id",
            "segment_order",
            name="unique_dream_segment_order"
        ),
    )

    id: Mapped[int] = mapped_column(
        Integer,
        primary_key=True,
        index=True
    )

    dream_id: Mapped[int] = mapped_column(
        ForeignKey("dreams.id"),
        nullable=False,
        index=True
    )

    segment_order: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    ai_content: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    confirmed_content: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    is_confirmed: Mapped[bool] = mapped_column(
        Boolean,
        default=False,
        nullable=False
    )

    dream: Mapped["Dream"] = relationship(
        back_populates="segments"
    )

    emotions: Mapped[list["DreamEmotion"]] = relationship(
        back_populates="segment",
        cascade="all, delete-orphan"
    )