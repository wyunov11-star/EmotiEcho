from pydantic import BaseModel, ConfigDict, Field

from app.schemas.dream_emotion import (
    DreamEmotionCreate,
    DreamEmotionRead
)


class DreamSegmentBase(BaseModel):
    """Base schema for dream segment data."""

    segment_order: int = Field(
        ge=1
    )

    ai_content: str = Field(
        min_length=1
    )

    confirmed_content: str | None = None

    is_confirmed: bool = False


class DreamSegmentCreate(DreamSegmentBase):
    """Schema for creating a dream segment."""

    emotions: list[DreamEmotionCreate] = Field(
        default_factory=list
    )


class DreamSegmentRead(DreamSegmentBase):
    """Schema for returning dream segment data."""

    id: int

    emotions: list[DreamEmotionRead] = Field(
        default_factory=list
    )

    model_config = ConfigDict(
        from_attributes=True
    )