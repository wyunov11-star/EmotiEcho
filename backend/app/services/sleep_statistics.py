
import calendar
from datetime import date, datetime, time, timedelta

from sqlalchemy.orm import Session

from app.models.sleep_record import SleepRecord


def calculate_sleep_duration(sleep_record: SleepRecord) -> float:
    """Calculate sleep duration in hours."""
    duration = sleep_record.sleep_end - sleep_record.sleep_start
    return duration.total_seconds() / 3600


def get_daily_sleep_statistics(
    db: Session,
    target_date: date
) -> dict:
    """Get sleep statistics for a specific wake-up date."""

    start_time = datetime.combine(target_date, time.min)
    end_time = datetime.combine(target_date + timedelta(days=1), time.min)

    records = (
        db.query(SleepRecord)
        .filter(
            SleepRecord.sleep_end >= start_time,
            SleepRecord.sleep_end < end_time
        )
        .order_by(SleepRecord.sleep_end)
        .all()
    )

    durations = [
        calculate_sleep_duration(record)
        for record in records
    ]

    qualities = [
        record.sleep_quality
        for record in records
        if record.sleep_quality is not None
    ]

    total_duration = sum(durations) if durations else None

    average_duration = (
        total_duration / len(durations)
        if durations
        else None
    )

    average_quality = (
        sum(qualities) / len(qualities)
        if qualities
        else None
    )

    return {
        "date": target_date,
        "record_count": len(records),
        "total_sleep_duration": total_duration,
        "average_sleep_duration": average_duration,
        "average_sleep_quality": average_quality,
        "records": [
            {
                "id": record.id,
                "sleep_start": record.sleep_start,
                "sleep_end": record.sleep_end,
                "sleep_duration": calculate_sleep_duration(record),
                "sleep_quality": record.sleep_quality,
            }
            for record in records
        ],
    }


def get_weekly_sleep_statistics(
    db: Session,
    target_date: date
) -> dict:
    """Get sleep statistics for the week containing target_date."""

    days_since_sunday = (target_date.weekday() + 1) % 7

    week_start = target_date - timedelta(days=days_since_sunday)
    week_end = week_start + timedelta(days=6)

    days = [
        get_daily_sleep_statistics(
            db,
            week_start + timedelta(days=offset)
        )
        for offset in range(7)
    ]

    valid_durations = [
        day["average_sleep_duration"]
        for day in days
        if day["average_sleep_duration"] is not None
    ]

    valid_qualities = [
        day["average_sleep_quality"]
        for day in days
        if day["average_sleep_quality"] is not None
    ]

    return {
        "week_start": week_start,
        "week_end": week_end,
        "valid_sleep_days": len(valid_durations),
        "weekly_average_sleep_duration": (
            sum(valid_durations) / len(valid_durations)
            if valid_durations
            else None
        ),
        "weekly_average_sleep_quality": (
            sum(valid_qualities) / len(valid_qualities)
            if valid_qualities
            else None
        ),
        "days": days,
    }


def get_monthly_sleep_statistics(
    db: Session,
    target_date: date
) -> dict:
    """Get sleep statistics for the month containing target_date."""

    month_start = date(
        target_date.year,
        target_date.month,
        1
    )

    last_day = calendar.monthrange(
        target_date.year,
        target_date.month
    )[1]

    month_end = date(
        target_date.year,
        target_date.month,
        last_day
    )

    days = [
        get_daily_sleep_statistics(
            db,
            month_start + timedelta(days=offset)
        )
        for offset in range(last_day)
    ]

    valid_durations = [
        day["average_sleep_duration"]
        for day in days
        if day["average_sleep_duration"] is not None
    ]

    valid_qualities = [
        day["average_sleep_quality"]
        for day in days
        if day["average_sleep_quality"] is not None
    ]

    return {
        "month_start": month_start,
        "month_end": month_end,
        "total_days": last_day,
        "valid_sleep_days": len(valid_durations),
        "monthly_average_sleep_duration": (
            sum(valid_durations) / len(valid_durations)
            if valid_durations
            else None
        ),
        "monthly_average_sleep_quality": (
            sum(valid_qualities) / len(valid_qualities)
            if valid_qualities
            else None
        ),
        "days": days,
    }
