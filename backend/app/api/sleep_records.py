from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models import SleepRecord, Dream
from app.schemas.sleep_record import (
    SleepRecordCreate,
    SleepRecordRead
)


router = APIRouter(
    prefix="/sleep-records",
    tags=["Sleep Records"]
)


def validate_sleep_time_overlap(
    db: Session,
    sleep_start,
    sleep_end,
    exclude_sleep_id: int | None = None
):
    """Reject sleep periods that overlap existing records.

    Two records overlap when:
    existing.sleep_start < new.sleep_end
    and existing.sleep_end > new.sleep_start.

    Records that only touch at their boundaries are allowed.
    """

    statement = select(SleepRecord.id).where(
        SleepRecord.sleep_start < sleep_end,
        SleepRecord.sleep_end > sleep_start
    )

    if exclude_sleep_id is not None:
        statement = statement.where(
            SleepRecord.id != exclude_sleep_id
        )

    overlapping_id = db.scalar(statement.limit(1))

    if overlapping_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "The sleep period overlaps with an existing "
                "sleep record."
            )
        )


@router.post(
    "/",
    response_model=SleepRecordRead,
    status_code=status.HTTP_201_CREATED
)
def create_sleep_record(
    sleep_data: SleepRecordCreate,
    db: Session = Depends(get_db)
):
    """Create a sleep record."""

    validate_sleep_time_overlap(
        db,
        sleep_data.sleep_start,
        sleep_data.sleep_end
    )

    sleep_record = SleepRecord(
        sleep_start=sleep_data.sleep_start,
        sleep_end=sleep_data.sleep_end,
        sleep_quality=sleep_data.sleep_quality,
        notes=sleep_data.notes
    )

    db.add(sleep_record)

    try:
        db.commit()
        db.refresh(sleep_record)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Unable to create the sleep record due to "
                "a data conflict."
            )
        )

    return sleep_record


@router.get(
    "/",
    response_model=list[SleepRecordRead]
)
def get_sleep_records(
    db: Session = Depends(get_db)
):
    """Retrieve all sleep records."""

    statement = (
        select(SleepRecord)
        .order_by(
            SleepRecord.sleep_start.desc(),
            SleepRecord.id.desc()
        )
    )

    sleep_records = db.scalars(statement).all()

    return sleep_records


@router.get(
    "/{sleep_id}",
    response_model=SleepRecordRead
)
def get_sleep_record(
    sleep_id: int,
    db: Session = Depends(get_db)
):
    """Retrieve a specific sleep record."""

    sleep_record = db.get(SleepRecord, sleep_id)

    if sleep_record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sleep record not found."
        )

    return sleep_record


@router.put(
    "/{sleep_id}",
    response_model=SleepRecordRead
)
def update_sleep_record(
    sleep_id: int,
    sleep_data: SleepRecordCreate,
    db: Session = Depends(get_db)
):
    """Update an existing sleep record."""

    sleep_record = db.get(SleepRecord, sleep_id)

    if sleep_record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sleep record not found."
        )

    # Check whether dreams are associated with this sleep record.
    associated_dream = db.scalar(
        select(Dream.id)
        .where(Dream.sleep_record_id == sleep_id)
        .limit(1)
    )

    # Do not allow the wake-up date to change when dreams exist.
    if (
        associated_dream is not None
        and sleep_data.sleep_end.date() != sleep_record.sleep_end.date()
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Cannot change the wake-up date because "
                "one or more dreams are associated with "
                "this sleep record."
            )
        )

    # Only check overlap when the sleep period changes.
    time_changed = (
        sleep_data.sleep_start != sleep_record.sleep_start
        or sleep_data.sleep_end != sleep_record.sleep_end
    )

    if time_changed:
        validate_sleep_time_overlap(
            db,
            sleep_data.sleep_start,
            sleep_data.sleep_end,
            exclude_sleep_id=sleep_id
        )

    sleep_record.sleep_start = sleep_data.sleep_start
    sleep_record.sleep_end = sleep_data.sleep_end
    sleep_record.sleep_quality = sleep_data.sleep_quality
    sleep_record.notes = sleep_data.notes

    try:
        db.commit()
        db.refresh(sleep_record)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Unable to update the sleep record due to "
                "a data conflict."
            )
        )

    return sleep_record


@router.delete(
    "/{sleep_id}",
    status_code=status.HTTP_204_NO_CONTENT
)
def delete_sleep_record(
    sleep_id: int,
    db: Session = Depends(get_db)
):
    """Delete a sleep record if no dreams are associated with it."""

    sleep_record = db.get(SleepRecord, sleep_id)

    if sleep_record is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sleep record not found."
        )

    # Check whether any dreams are associated with this sleep record.
    associated_dream = db.scalar(
        select(Dream.id)
        .where(Dream.sleep_record_id == sleep_id)
        .limit(1)
    )

    if associated_dream is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Cannot delete this sleep record because "
                "one or more dreams are associated with it."
            )
        )

    try:
        db.delete(sleep_record)
        db.commit()

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Unable to delete the sleep record due to "
                "a data conflict."
            )
        )

    return None
