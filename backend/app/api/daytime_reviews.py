from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.db.database import get_db
from app.models import DaytimeReview, Emotion
from app.schemas.daytime_review import (
    DaytimeReviewCreate,
    DaytimeReviewRead
)


router = APIRouter(
    prefix="/daytime-reviews",
    tags=["Daytime Reviews"]
)


def get_review_with_emotion(
    db: Session,
    review_id: int
):
    """Retrieve a daytime review with its main emotion."""

    statement = (
        select(DaytimeReview)
        .options(
            selectinload(DaytimeReview.main_emotion)
        )
        .where(
            DaytimeReview.id == review_id
        )
    )

    return db.scalar(statement)


@router.post(
    "/",
    response_model=DaytimeReviewRead,
    status_code=status.HTTP_201_CREATED
)
def create_daytime_review(
    review_data: DaytimeReviewCreate,
    db: Session = Depends(get_db)
):
    """Create a daytime emotional review."""

    emotion = db.get(
        Emotion,
        review_data.main_emotion_id
    )

    if emotion is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Main emotion not found."
        )

    review = DaytimeReview(
        review_date=review_data.review_date,
        main_emotion_id=review_data.main_emotion_id,
        intensity=review_data.intensity,
        notes=review_data.notes
    )

    db.add(review)

    try:
        db.commit()
        db.refresh(review)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A daytime review for this date already exists."
        )

    return get_review_with_emotion(
        db,
        review.id
    )


@router.get(
    "/",
    response_model=list[DaytimeReviewRead]
)
def get_daytime_reviews(
    db: Session = Depends(get_db)
):
    """Retrieve all daytime reviews."""

    statement = (
        select(DaytimeReview)
        .options(
            selectinload(DaytimeReview.main_emotion)
        )
        .order_by(
            DaytimeReview.review_date.desc()
        )
    )

    return db.scalars(statement).all()


@router.get(
    "/{review_id}",
    response_model=DaytimeReviewRead
)
def get_daytime_review(
    review_id: int,
    db: Session = Depends(get_db)
):
    """Retrieve a specific daytime review."""

    review = get_review_with_emotion(
        db,
        review_id
    )

    if review is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Daytime review not found."
        )

    return review


@router.put(
    "/{review_id}",
    response_model=DaytimeReviewRead
)
def update_daytime_review(
    review_id: int,
    review_data: DaytimeReviewCreate,
    db: Session = Depends(get_db)
):
    """Update an existing daytime emotional review."""

    review = db.get(
        DaytimeReview,
        review_id
    )

    if review is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Daytime review not found."
        )

    emotion = db.get(
        Emotion,
        review_data.main_emotion_id
    )

    if emotion is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Main emotion not found."
        )

    review.review_date = review_data.review_date
    review.main_emotion_id = review_data.main_emotion_id
    review.intensity = review_data.intensity
    review.notes = review_data.notes

    try:
        db.commit()
        db.refresh(review)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A daytime review for this date already exists."
        )

    return get_review_with_emotion(
        db,
        review.id
    )


@router.delete(
    "/{review_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
def delete_daytime_review(
    review_id: int,
    db: Session = Depends(get_db)
):
    """Delete an existing daytime emotional review."""

    review = db.get(
        DaytimeReview,
        review_id
    )

    if review is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Daytime review not found."
        )

    db.delete(review)
    db.commit()

    return None
