from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.db.database import get_db
from app.models import DailyEvent, Emotion, EventEmotion
from app.schemas.daily_event import DailyEventCreate, DailyEventRead


router = APIRouter(
    prefix="/daily-events",
    tags=["Daily Events"]
)


def validate_event_emotions(
    event_data: DailyEventCreate,
    db: Session
):
    """Validate emotion IDs and prevent duplicates."""

    emotion_ids = [
        item.emotion_id
        for item in event_data.emotions
    ]

    if len(emotion_ids) != len(set(emotion_ids)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate emotions are not allowed in one event."
        )

    for emotion_id in emotion_ids:
        if db.get(Emotion, emotion_id) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Emotion with ID {emotion_id} not found."
            )


def get_event_with_emotions(
    event_id: int,
    db: Session
):
    """Retrieve an event with its associated emotions."""

    statement = (
        select(DailyEvent)
        .options(
            selectinload(DailyEvent.emotions)
            .selectinload(EventEmotion.emotion)
        )
        .where(DailyEvent.id == event_id)
    )

    return db.scalar(statement)


@router.post(
    "/",
    response_model=DailyEventRead,
    status_code=status.HTTP_201_CREATED
)
def create_daily_event(
    event_data: DailyEventCreate,
    db: Session = Depends(get_db)
):
    """Create a daily event with multiple emotions."""

    validate_event_emotions(event_data, db)

    daily_event = DailyEvent(
        event_time=event_data.event_time,
        title=event_data.title,
        description=event_data.description
    )

    for item in event_data.emotions:
        daily_event.emotions.append(
            EventEmotion(
                emotion_id=item.emotion_id,
                intensity=item.intensity
            )
        )

    db.add(daily_event)

    try:
        db.commit()
        db.refresh(daily_event)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Unable to create the daily event due to a data conflict."
        )

    return get_event_with_emotions(daily_event.id, db)


@router.get(
    "/",
    response_model=list[DailyEventRead]
)
def get_daily_events(
    db: Session = Depends(get_db)
):
    """Retrieve all daily events."""

    statement = (
        select(DailyEvent)
        .options(
            selectinload(DailyEvent.emotions)
            .selectinload(EventEmotion.emotion)
        )
        .order_by(DailyEvent.event_time.desc())
    )

    daily_events = db.scalars(statement).all()

    return daily_events


@router.get(
    "/{event_id}",
    response_model=DailyEventRead
)
def get_daily_event(
    event_id: int,
    db: Session = Depends(get_db)
):
    """Retrieve a specific daily event."""

    daily_event = get_event_with_emotions(event_id, db)

    if daily_event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Daily event not found."
        )

    return daily_event


@router.put(
    "/{event_id}",
    response_model=DailyEventRead
)
def update_daily_event(
    event_id: int,
    event_data: DailyEventCreate,
    db: Session = Depends(get_db)
):
    """Update a daily event and replace its emotion records."""

    daily_event = db.get(DailyEvent, event_id)

    if daily_event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Daily event not found."
        )

    validate_event_emotions(event_data, db)

    # Update basic event information
    daily_event.event_time = event_data.event_time
    daily_event.title = event_data.title
    daily_event.description = event_data.description

    # Build a mapping of existing emotion records
    existing_emotions = {
        record.emotion_id: record
        for record in daily_event.emotions
    }

    requested_emotions = {
        item.emotion_id: item
        for item in event_data.emotions
    }

    # Remove emotion records no longer selected
    for emotion_id, record in list(existing_emotions.items()):
        if emotion_id not in requested_emotions:
            daily_event.emotions.remove(record)

    # Update existing records or add new ones
    for emotion_id, item in requested_emotions.items():
        if emotion_id in existing_emotions:
            existing_emotions[emotion_id].intensity = item.intensity
        else:
            daily_event.emotions.append(
                EventEmotion(
                    emotion_id=emotion_id,
                    intensity=item.intensity
                )
            )

    try:
        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Unable to update the daily event due to a data conflict."
        )

    return get_event_with_emotions(event_id, db)


@router.delete(
    "/{event_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
def delete_daily_event(
    event_id: int,
    db: Session = Depends(get_db)
):
    """Delete a daily event and its associated emotion records."""

    daily_event = db.get(DailyEvent, event_id)

    if daily_event is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Daily event not found."
        )

    db.delete(daily_event)

    try:
        db.commit()

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Unable to delete the daily event due to a data conflict."
        )

    return None
