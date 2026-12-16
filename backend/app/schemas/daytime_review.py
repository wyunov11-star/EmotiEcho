from datetime import date

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.emotion import EmotionRead


class DaytimeReviewBase(BaseModel):
    """Base schema for daytime review data."""

    review_date: date

    main_emotion_id: int

    intensity: int = Field(
        ge=0,
        le=10
    )

    notes: str | None = Field(
        default=None,
        max_length=1000
    )


class DaytimeReviewCreate(DaytimeReviewBase):
    """Schema for creating a daytime review."""

    pass


class DaytimeReviewRead(DaytimeReviewBase):
    """Schema for returning daytime review data."""

    id: int

    main_emotion: EmotionRead

    model_config = ConfigDict(
        from_attributes=True
    )
