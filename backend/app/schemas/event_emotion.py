from pydantic import BaseModel, ConfigDict, Field

from app.schemas.emotion import EmotionRead


class EventEmotionBase(BaseModel):
    """Base schema for event emotion data."""

    emotion_id: int

    intensity: int = Field(
        ge=0,
        le=10
    )


class EventEmotionCreate(EventEmotionBase):
    """Schema for adding an emotion to a daily event."""
    pass


class EventEmotionRead(EventEmotionBase):
    """Schema for returning event emotion data."""

    id: int
    emotion: EmotionRead

    model_config = ConfigDict(
        from_attributes=True
    )