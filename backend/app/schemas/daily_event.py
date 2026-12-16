from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.event_emotion import (
    EventEmotionCreate,
    EventEmotionRead
)


class DailyEventBase(BaseModel):
    """Base schema for daily event data."""

    event_time: datetime

    title: str = Field(
        min_length=1,
        max_length=200
    )

    description: str = Field(
        min_length=1
    )


class DailyEventCreate(DailyEventBase):
    """Schema for creating a daily event."""

    emotions: list[EventEmotionCreate] = Field(
        default_factory=list
    )


class DailyEventRead(DailyEventBase):
    """Schema for returning daily event data."""

    id: int

    sentiment_score: float | None = None

    emotions: list[EventEmotionRead] = Field(
        default_factory=list
    )

    model_config = ConfigDict(
        from_attributes=True
    )