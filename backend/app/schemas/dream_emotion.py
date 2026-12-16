from pydantic import BaseModel, ConfigDict, Field

from app.schemas.emotion import EmotionRead


class DreamEmotionBase(BaseModel):
    """Base schema for dream emotion data."""

    emotion_id: int

    intensity: int = Field(
        ge=0,
        le=10
    )


class DreamEmotionCreate(DreamEmotionBase):
    """Schema for adding an emotion to a dream segment."""
    pass


class DreamEmotionRead(DreamEmotionBase):
    """Schema for returning dream emotion data."""

    id: int
    emotion: EmotionRead

    model_config = ConfigDict(
        from_attributes=True
    )