import calendar
from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy.orm import Session, selectinload

from app.models.dream import Dream
from app.models.dream_segment import DreamSegment
from app.models.dream_emotion import DreamEmotion


def _get_dreams_in_range(
    db: Session,
    start_date: date,
    end_date: date
) -> list[Dream]:
    """Get dreams within a date range, including their segments and emotions."""

    return (
        db.query(Dream)
        .options(
            selectinload(Dream.segments)
            .selectinload(DreamSegment.emotions)
            .selectinload(DreamEmotion.emotion)
        )
        .filter(
            Dream.dream_date >= start_date,
            Dream.dream_date <= end_date
        )
        .order_by(Dream.dream_date, Dream.id)
        .all()
    )


def _serialize_dream(dream: Dream) -> dict:
    """Convert a dream and its segments into statistical data."""

    segments = sorted(
        dream.segments,
        key=lambda segment: segment.segment_order
    )

    segment_data = []
    all_intensities = []

    for segment in segments:
        emotions = sorted(
            segment.emotions,
            key=lambda item: item.emotion_id
        )

        emotion_data = []

        for item in emotions:
            all_intensities.append(item.intensity)

            emotion_data.append({
                "emotion_id": item.emotion_id,
                "emotion_name": item.emotion.name,
                "sentiment_score": item.emotion.sentiment_score,
                "intensity": item.intensity,
            })

        segment_data.append({
            "segment_id": segment.id,
            "segment_order": segment.segment_order,
            "ai_content": segment.ai_content,
            "confirmed_content": segment.confirmed_content,
            "is_confirmed": segment.is_confirmed,
            "emotions": emotion_data,
        })

    return {
        "dream_id": dream.id,
        "dream_date": dream.dream_date,
        "segment_count": len(segments),
        "emotion_count": len(all_intensities),
        "average_intensity": (
            sum(all_intensities) / len(all_intensities)
            if all_intensities
            else None
        ),
        "segments": segment_data,
    }


def _calculate_statistics(
    dreams: list[Dream],
    target_date: date | None = None
) -> dict:
    """Calculate aggregated statistics for a collection of dreams."""

    dream_details = [
        _serialize_dream(dream)
        for dream in dreams
    ]

    segment_count = sum(
        dream["segment_count"]
        for dream in dream_details
    )

    emotion_count = sum(
        dream["emotion_count"]
        for dream in dream_details
    )

    all_intensities = []
    emotion_groups = defaultdict(
        lambda: {
            "emotion_name": None,
            "sentiment_score": None,
            "count": 0,
            "total_intensity": 0,
        }
    )

    for dream in dreams:
        for segment in dream.segments:
            for item in segment.emotions:
                all_intensities.append(item.intensity)

                group = emotion_groups[item.emotion_id]
                group["emotion_name"] = item.emotion.name
                group["sentiment_score"] = item.emotion.sentiment_score
                group["count"] += 1
                group["total_intensity"] += item.intensity

    emotion_distribution = [
        {
            "emotion_id": emotion_id,
            "emotion_name": group["emotion_name"],
            "sentiment_score": group["sentiment_score"],
            "count": group["count"],
            "average_intensity": (
                group["total_intensity"] / group["count"]
            ),
        }
        for emotion_id, group in sorted(emotion_groups.items())
    ]

    result = {
        "dream_count": len(dreams),
        "segment_count": segment_count,
        "emotion_count": emotion_count,
        "average_intensity": (
            sum(all_intensities) / len(all_intensities)
            if all_intensities
            else None
        ),
        "emotion_distribution": emotion_distribution,
        "dreams": dream_details,
    }

    if target_date is not None:
        result["date"] = target_date

    return result


def get_daily_dream_statistics(
    db: Session,
    target_date: date
) -> dict:
    """Get dream statistics for a specific date."""

    dreams = _get_dreams_in_range(
        db,
        target_date,
        target_date
    )

    return _calculate_statistics(
        dreams,
        target_date
    )


def get_weekly_dream_statistics(
    db: Session,
    target_date: date
) -> dict:
    """Get dream statistics for the week containing target_date."""

    days_since_sunday = (target_date.weekday() + 1) % 7

    week_start = target_date - timedelta(
        days=days_since_sunday
    )

    week_end = week_start + timedelta(days=6)

    dreams = _get_dreams_in_range(
        db,
        week_start,
        week_end
    )

    dreams_by_date = defaultdict(list)

    for dream in dreams:
        dreams_by_date[dream.dream_date].append(dream)

    days = [
        _calculate_statistics(
            dreams_by_date[week_start + timedelta(days=offset)],
            week_start + timedelta(days=offset)
        )
        for offset in range(7)
    ]

    summary = _calculate_statistics(dreams)

    return {
        "week_start": week_start,
        "week_end": week_end,
        "total_dreams": summary["dream_count"],
        "total_segments": summary["segment_count"],
        "total_emotions": summary["emotion_count"],
        "average_intensity": summary["average_intensity"],
        "emotion_distribution": summary["emotion_distribution"],
        "days": days,
    }


def get_monthly_dream_statistics(
    db: Session,
    target_date: date
) -> dict:
    """Get dream statistics for the month containing target_date."""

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

    dreams = _get_dreams_in_range(
        db,
        month_start,
        month_end
    )

    dreams_by_date = defaultdict(list)

    for dream in dreams:
        dreams_by_date[dream.dream_date].append(dream)

    days = [
        _calculate_statistics(
            dreams_by_date[month_start + timedelta(days=offset)],
            month_start + timedelta(days=offset)
        )
        for offset in range(last_day)
    ]

    summary = _calculate_statistics(dreams)

    return {
        "month_start": month_start,
        "month_end": month_end,
        "total_days": last_day,
        "total_dreams": summary["dream_count"],
        "total_segments": summary["segment_count"],
        "total_emotions": summary["emotion_count"],
        "average_intensity": summary["average_intensity"],
        "emotion_distribution": summary["emotion_distribution"],
        "days": days,
    }
