from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.dream_segment import (
    DreamSegmentCreate,
    DreamSegmentRead
)


class DreamBase(BaseModel):
    """Base schema for dream data."""

    dream_date: date

    content: str = Field(
        min_length=1
    )


class DreamCreate(DreamBase):
    """Schema for creating a dream."""

    sleep_record_id: int

    segments: list[DreamSegmentCreate] = Field(
        default_factory=list
    )


class DreamRead(DreamBase):
    """Schema for returning dream data."""

    id: int
    sleep_record_id: int
    created_at: datetime

    segments: list[DreamSegmentRead] = Field(
        default_factory=list
    )

    model_config = ConfigDict(
        from_attributes=True
    )
