from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models import Emotion, EventEmotion, DreamEmotion, DaytimeReview
from app.schemas.emotion import (
    EmotionCreate,
    EmotionRead,
    EmotionUpdate,
    EmotionStatusUpdate,
)


router = APIRouter(
    prefix="/emotions",
    tags=["Emotions"]
)


@router.post(
    "/",
    response_model=EmotionRead,
    status_code=status.HTTP_201_CREATED
)
def create_emotion(
    emotion_data: EmotionCreate,
    db: Session = Depends(get_db)
):
    """Create a new emotion."""

    emotion = Emotion(
        name=emotion_data.name,
        sentiment_score=emotion_data.sentiment_score,
        is_active=True
    )

    db.add(emotion)

    try:
        db.commit()
        db.refresh(emotion)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An emotion with this name already exists."
        )

    return emotion


@router.get(
    "/",
    response_model=list[EmotionRead]
)
def get_emotions(
    include_inactive: bool = Query(default=False),
    db: Session = Depends(get_db)
):
    """Retrieve emotions."""

    statement = select(Emotion)

    if not include_inactive:
        statement = statement.where(Emotion.is_active.is_(True))

    statement = statement.order_by(Emotion.id)

    return db.scalars(statement).all()


@router.get(
    "/{emotion_id}",
    response_model=EmotionRead
)
def get_emotion(
    emotion_id: int,
    db: Session = Depends(get_db)
):
    """Retrieve a specific emotion."""

    emotion = db.get(Emotion, emotion_id)

    if emotion is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Emotion not found."
        )

    return emotion


@router.put(
    "/{emotion_id}",
    response_model=EmotionRead
)
def update_emotion(
    emotion_id: int,
    emotion_data: EmotionUpdate,
    db: Session = Depends(get_db)
):
    """Update an emotion."""

    emotion = db.get(Emotion, emotion_id)

    if emotion is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Emotion not found."
        )

    emotion.name = emotion_data.name
    emotion.sentiment_score = emotion_data.sentiment_score

    try:
        db.commit()
        db.refresh(emotion)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An emotion with this name already exists."
        )

    return emotion


@router.patch(
    "/{emotion_id}/status",
    response_model=EmotionRead
)
def update_emotion_status(
    emotion_id: int,
    status_data: EmotionStatusUpdate,
    db: Session = Depends(get_db)
):
    """Activate or deactivate an emotion."""

    emotion = db.get(Emotion, emotion_id)

    if emotion is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Emotion not found."
        )

    emotion.is_active = status_data.is_active

    db.commit()
    db.refresh(emotion)

    return emotion


@router.delete(
    "/{emotion_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
def delete_emotion(
    emotion_id: int,
    db: Session = Depends(get_db)
):
    """Delete an emotion if it is not being used."""

    emotion = db.get(Emotion, emotion_id)

    if emotion is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Emotion not found."
        )

    references = [
        (EventEmotion, EventEmotion.emotion_id),
        (DreamEmotion, DreamEmotion.emotion_id),
        (DaytimeReview, DaytimeReview.main_emotion_id)
    ]

    for model, column in references:
        count = db.scalar(
            select(func.count())
            .select_from(model)
            .where(column == emotion_id)
        )

        if count > 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "Cannot delete an emotion that is currently in use. "
                    "Deactivate it instead."
                )
            )

    db.delete(emotion)
    db.commit()

    return None
