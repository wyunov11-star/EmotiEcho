from pydantic import BaseModel, ConfigDict, Field, field_validator


class EmotionBase(BaseModel):
    """Base schema for emotion data."""

    name: str = Field(
        min_length=1,
        max_length=50
    )

    sentiment_score: float = Field(
        ge=-1,
        le=1
    )

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        value = value.strip()

        if not value:
            raise ValueError("Emotion name cannot be empty.")

        return value


class EmotionCreate(EmotionBase):
    """Schema for creating an emotion."""
    pass


class EmotionUpdate(EmotionBase):
    """Schema for updating an emotion."""
    pass


class EmotionStatusUpdate(BaseModel):
    """Schema for updating emotion active status."""

    is_active: bool


class EmotionRead(EmotionBase):
    """Schema for returning emotion data."""

    id: int
    is_active: bool

    model_config = ConfigDict(
        from_attributes=True
    )
