from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator


class SleepRecordBase(BaseModel):
    """Base schema for sleep record data."""

    sleep_start: datetime

    sleep_end: datetime

    sleep_quality: int | None = Field(
        default=None,
        ge=0,
        le=10
    )

    notes: str | None = None

    @model_validator(mode="after")
    def validate_sleep_time(self):
        if self.sleep_end <= self.sleep_start:
            raise ValueError(
                "Sleep end time must be later than sleep start time."
            )

        return self


class SleepRecordCreate(SleepRecordBase):
    """Schema for creating a sleep record."""
    pass


class SleepRecordRead(SleepRecordBase):
    """Schema for returning sleep record data."""

    id: int

    model_config = ConfigDict(
        from_attributes=True
    )