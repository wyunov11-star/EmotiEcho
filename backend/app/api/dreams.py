from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.db.database import get_db
from app.models import (
    Dream,
    DreamSegment,
    DreamEmotion,
    Emotion,
    SleepRecord
)
from app.schemas.dream import DreamCreate, DreamRead


router = APIRouter(
    prefix="/dreams",
    tags=["Dreams"]
)


def get_dream_statement(dream_id: int | None = None):
    """Build a query that loads all related dream data."""

    statement = (
        select(Dream)
        .options(
            selectinload(Dream.segments)
            .selectinload(DreamSegment.emotions)
            .selectinload(DreamEmotion.emotion)
        )
    )

    if dream_id is not None:
        statement = statement.where(Dream.id == dream_id)

    return statement


def sort_dream_segments(dream):
    """Sort dream segments by segment_order."""

    dream.segments.sort(
        key=lambda segment: segment.segment_order
    )

    return dream


def validate_dream_data(
    dream_data: DreamCreate,
    db: Session
):
    """Validate sleep record, segment orders, and referenced emotions."""

    # Check whether the referenced sleep record exists.
    sleep_record = db.get(
        SleepRecord,
        dream_data.sleep_record_id
    )

    if sleep_record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sleep record not found."
        )

    # The dream date must match the sleep record's wake-up date.
    sleep_date = sleep_record.sleep_end.date()

    if dream_data.dream_date != sleep_date:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                "Dream date must match the wake-up date "
                "of the associated sleep record."
            )
        )

    # Check for duplicate segment orders.
    segment_orders = [
        segment.segment_order
        for segment in dream_data.segments
    ]

    if len(segment_orders) != len(set(segment_orders)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate segment orders are not allowed in one dream."
        )

    # Check for duplicate emotions within each segment.
    emotion_ids = set()

    for segment in dream_data.segments:
        segment_emotion_ids = [
            emotion.emotion_id
            for emotion in segment.emotions
        ]

        if len(segment_emotion_ids) != len(set(segment_emotion_ids)):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Duplicate emotions are not allowed in one segment."
            )

        emotion_ids.update(segment_emotion_ids)

    # Check whether all referenced emotions exist.
    if emotion_ids:
        existing_emotion_ids = set(
            db.scalars(
                select(Emotion.id).where(
                    Emotion.id.in_(emotion_ids)
                )
            ).all()
        )

        missing_emotion_ids = emotion_ids - existing_emotion_ids

        if missing_emotion_ids:
            missing_ids = sorted(missing_emotion_ids)

            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Emotion IDs not found: {missing_ids}."
            )


def add_dream_segments(
    dream: Dream,
    dream_data: DreamCreate
):
    """Add segments and their associated emotions to a dream."""

    for segment_data in dream_data.segments:
        segment = DreamSegment(
            segment_order=segment_data.segment_order,
            ai_content=segment_data.ai_content,
            confirmed_content=segment_data.confirmed_content,
            is_confirmed=segment_data.is_confirmed
        )

        for emotion_data in segment_data.emotions:
            segment.emotions.append(
                DreamEmotion(
                    emotion_id=emotion_data.emotion_id,
                    intensity=emotion_data.intensity
                )
            )

        dream.segments.append(segment)


@router.post(
    "/",
    response_model=DreamRead,
    status_code=status.HTTP_201_CREATED
)
def create_dream(
    dream_data: DreamCreate,
    db: Session = Depends(get_db)
):
    """Create a dream record with its sleep record, segments, and emotions."""

    validate_dream_data(dream_data, db)

    dream = Dream(
        dream_date=dream_data.dream_date,
        sleep_record_id=dream_data.sleep_record_id,
        content=dream_data.content
    )

    add_dream_segments(dream, dream_data)

    db.add(dream)

    try:
        db.commit()

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Unable to create the dream due to a data conflict."
        )

    result = db.scalar(
        get_dream_statement(dream.id)
    )

    return sort_dream_segments(result)


@router.get(
    "/",
    response_model=list[DreamRead]
)
def get_dreams(
    db: Session = Depends(get_db)
):
    """Retrieve all dream records."""

    statement = (
        get_dream_statement()
        .order_by(
            Dream.dream_date.desc(),
            Dream.id.desc()
        )
    )

    dreams = db.scalars(statement).all()

    return [
        sort_dream_segments(dream)
        for dream in dreams
    ]


@router.get(
    "/{dream_id}",
    response_model=DreamRead
)
def get_dream(
    dream_id: int,
    db: Session = Depends(get_db)
):
    """Retrieve a specific dream record."""

    dream = db.scalar(
        get_dream_statement(dream_id)
    )

    if dream is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dream not found."
        )

    return sort_dream_segments(dream)


@router.put(
    "/{dream_id}",
    response_model=DreamRead
)
def update_dream(
    dream_id: int,
    dream_data: DreamCreate,
    db: Session = Depends(get_db)
):
    """Update a dream and replace its sleep record, segments, and emotions."""

    dream = db.get(Dream, dream_id)

    if dream is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dream not found."
        )

    validate_dream_data(dream_data, db)

    # Update the main dream information and sleep record.
    dream.dream_date = dream_data.dream_date
    dream.sleep_record_id = dream_data.sleep_record_id
    dream.content = dream_data.content

    # Remove old segments and their emotions.
    dream.segments.clear()

    try:
        # Flush deletions before inserting replacement segments.
        db.flush()

        add_dream_segments(dream, dream_data)

        db.commit()

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Unable to update the dream due to a data conflict."
        )

    result = db.scalar(
        get_dream_statement(dream_id)
    )

    return sort_dream_segments(result)


@router.delete(
    "/{dream_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
def delete_dream(
    dream_id: int,
    db: Session = Depends(get_db)
):
    """Delete a dream and its associated segments and emotions."""

    dream = db.get(Dream, dream_id)

    if dream is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dream not found."
        )

    try:
        db.delete(dream)
        db.commit()

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Unable to delete the dream due to a data conflict."
        )

    return None
