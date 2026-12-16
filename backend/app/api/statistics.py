from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.db.database import get_db

from app.services.emotion_statistics import (
    get_daily_emotion_statistics,
    get_weekly_emotion_statistics,
    get_monthly_emotion_statistics,
)

from app.services.sleep_statistics import (
    get_daily_sleep_statistics,
    get_weekly_sleep_statistics,
    get_monthly_sleep_statistics,
)

from app.services.dream_statistics import (
    get_daily_dream_statistics,
    get_weekly_dream_statistics,
    get_monthly_dream_statistics,
)

from app.services.chart_statistics import (
    get_daily_chart_statistics,
    get_emotion_trend,
    get_emotion_calendar,
)

from app.services.emotion_trend_statistics import (
    get_long_term_emotion_intensity_trend,
)


router = APIRouter(
    prefix="/statistics",
    tags=["Statistics"]
)


# ============================================================
# Emotion Statistics
# ============================================================

@router.get("/emotions/daily")
def daily_emotion_statistics(
    target_date: date = Query(
        ...,
        description="Target date in YYYY-MM-DD format"
    ),
    db: Session = Depends(get_db)
):
    """Get daily emotion statistics."""

    return get_daily_emotion_statistics(
        db,
        target_date
    )


@router.get("/emotions/weekly")
def weekly_emotion_statistics(
    target_date: date = Query(
        ...,
        description="Any date within the target week"
    ),
    db: Session = Depends(get_db)
):
    """Get weekly emotion statistics."""

    return get_weekly_emotion_statistics(
        db,
        target_date
    )


@router.get("/emotions/monthly")
def monthly_emotion_statistics(
    target_date: date = Query(
        ...,
        description="Any date within the target month"
    ),
    db: Session = Depends(get_db)
):
    """Get monthly emotion statistics."""

    return get_monthly_emotion_statistics(
        db,
        target_date
    )


# ============================================================
# Sleep Statistics
# ============================================================

@router.get("/sleep/daily")
def daily_sleep_statistics(
    target_date: date = Query(
        ...,
        description="Target wake-up date in YYYY-MM-DD format"
    ),
    db: Session = Depends(get_db)
):
    """Get daily sleep statistics."""

    return get_daily_sleep_statistics(
        db,
        target_date
    )


@router.get("/sleep/weekly")
def weekly_sleep_statistics(
    target_date: date = Query(
        ...,
        description="Any date within the target week"
    ),
    db: Session = Depends(get_db)
):
    """Get weekly sleep statistics."""

    return get_weekly_sleep_statistics(
        db,
        target_date
    )


@router.get("/sleep/monthly")
def monthly_sleep_statistics(
    target_date: date = Query(
        ...,
        description="Any date within the target month"
    ),
    db: Session = Depends(get_db)
):
    """Get monthly sleep statistics."""

    return get_monthly_sleep_statistics(
        db,
        target_date
    )


# ============================================================
# Dream Statistics
# ============================================================

@router.get("/dreams/daily")
def daily_dream_statistics(
    target_date: date = Query(
        ...,
        description="Target dream date in YYYY-MM-DD format"
    ),
    db: Session = Depends(get_db)
):
    """Get daily dream statistics."""

    return get_daily_dream_statistics(
        db,
        target_date
    )


@router.get("/dreams/weekly")
def weekly_dream_statistics(
    target_date: date = Query(
        ...,
        description="Any date within the target week"
    ),
    db: Session = Depends(get_db)
):
    """Get weekly dream statistics."""

    return get_weekly_dream_statistics(
        db,
        target_date
    )


@router.get("/dreams/monthly")
def monthly_dream_statistics(
    target_date: date = Query(
        ...,
        description="Any date within the target month"
    ),
    db: Session = Depends(get_db)
):
    """Get monthly dream statistics."""

    return get_monthly_dream_statistics(
        db,
        target_date
    )


# ============================================================
# Daily Chart Statistics
# ============================================================

@router.get("/charts/daily")
def daily_chart_statistics(
    target_date: date = Query(
        ...,
        description="Target date in YYYY-MM-DD format"
    ),
    db: Session = Depends(get_db)
):
    """Get all four daily chart datasets."""

    return get_daily_chart_statistics(
        db,
        target_date
    )


# ============================================================
# Long-term Emotion Sentiment Trend
# ============================================================

@router.get("/charts/trend")
def emotion_trend(
    start_date: date = Query(
        ...,
        description="Start date in YYYY-MM-DD format"
    ),
    end_date: date = Query(
        ...,
        description="End date in YYYY-MM-DD format"
    ),
    db: Session = Depends(get_db)
):
    """Get daytime and nighttime sentiment trends."""

    if start_date > end_date:
        raise HTTPException(
            status_code=422,
            detail="start_date must not be later than end_date"
        )

    return get_emotion_trend(
        db,
        start_date,
        end_date
    )


# ============================================================
# Long-term Emotion Intensity Trend
# ============================================================

@router.get("/charts/emotion-intensity-trend")
def emotion_intensity_trend(
    start_date: date = Query(
        ...,
        description="Start date in YYYY-MM-DD format"
    ),
    end_date: date = Query(
        ...,
        description="End date in YYYY-MM-DD format"
    ),
    db: Session = Depends(get_db)
):
    """Get separate emotion intensity trends for all three data sources."""

    if start_date > end_date:
        raise HTTPException(
            status_code=422,
            detail="start_date must not be later than end_date"
        )

    return get_long_term_emotion_intensity_trend(
        db,
        start_date,
        end_date
    )


# ============================================================
# Monthly Emotion Calendar
# ============================================================

@router.get("/charts/calendar")
def emotion_calendar(
    year: int = Query(
        ...,
        ge=1,
        le=9999,
        description="Calendar year"
    ),
    month: int = Query(
        ...,
        ge=1,
        le=12,
        description="Calendar month (1-12)"
    ),
    db: Session = Depends(get_db)
):
    """Get daytime and nighttime sentiment for each day."""

    return get_emotion_calendar(
        db,
        year,
        month
    )
