from collections import defaultdict
from datetime import date, datetime, time, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.daily_event import DailyEvent
from app.models.event_emotion import EventEmotion
from app.models.daytime_review import DaytimeReview
from app.models.dream import Dream
from app.models.dream_segment import DreamSegment
from app.models.dream_emotion import DreamEmotion


def _create_emotion_group():
    return {
        "emotion_id": None,
        "emotion_name": None,
        "count": 0,
        "total_intensity": 0,
    }


def _serialize_emotion_groups(groups):
    """Convert grouped emotion records into average-intensity data."""

    result = []

    for emotion_id, group in sorted(groups.items()):
        count = group["count"]

        if count == 0:
            continue

        result.append({
            "emotion_id": emotion_id,
            "emotion_name": group["emotion_name"],
            "count": count,
            "average_intensity": round(
                group["total_intensity"] / count,
                2
            ),
        })

    return result


def _add_emotion_record(groups, emotion, intensity):
    """Add one emotion record to its corresponding group."""

    if emotion is None or intensity is None:
        return

    group = groups[emotion.id]

    group["emotion_id"] = emotion.id
    group["emotion_name"] = emotion.name
    group["count"] += 1
    group["total_intensity"] += intensity


def get_long_term_emotion_intensity_trend(
    db: Session,
    start_date: date,
    end_date: date
) -> dict:
    """Get separate long-term emotion intensity trends by data source.

    Data sources:
    - Daily events
    - Daytime reviews
    - Nighttime dreams

    Missing dates or emotions remain absent from the corresponding
    emotion records. They should be displayed as null, not zero.
    """

    if start_date > end_date:
        raise ValueError("start_date must not be later than end_date")

    start_datetime = datetime.combine(start_date, time.min)
    end_datetime = datetime.combine(
        end_date + timedelta(days=1),
        time.min
    )

    daily_groups = defaultdict(
        lambda: defaultdict(_create_emotion_group)
    )

    review_data = {}

    nighttime_groups = defaultdict(
        lambda: defaultdict(_create_emotion_group)
    )

    # 1. Retrieve daily event emotion records.
    event_statement = (
        select(DailyEvent)
        .where(
            DailyEvent.event_time >= start_datetime,
            DailyEvent.event_time < end_datetime
        )
        .options(
            selectinload(DailyEvent.emotions)
            .selectinload(EventEmotion.emotion)
        )
        .order_by(DailyEvent.event_time, DailyEvent.id)
    )

    daily_events = list(db.scalars(event_statement).all())

    for event in daily_events:
        event_date = event.event_time.date()

        for record in event.emotions:
            _add_emotion_record(
                daily_groups[event_date],
                record.emotion,
                record.intensity
            )

    # 2. Retrieve daytime review records.
    review_statement = (
        select(DaytimeReview)
        .where(
            DaytimeReview.review_date >= start_date,
            DaytimeReview.review_date <= end_date
        )
        .options(
            selectinload(DaytimeReview.main_emotion)
        )
        .order_by(DaytimeReview.review_date)
    )

    daytime_reviews = list(db.scalars(review_statement).all())

    for review in daytime_reviews:
        emotion = review.main_emotion

        if emotion is None:
            continue

        review_data[review.review_date] = {
            "emotion_id": emotion.id,
            "emotion_name": emotion.name,
            "intensity": review.intensity,
        }

    # 3. Retrieve nighttime dream emotion records.
    dream_statement = (
        select(Dream)
        .where(
            Dream.dream_date >= start_date,
            Dream.dream_date <= end_date
        )
        .options(
            selectinload(Dream.segments)
            .selectinload(DreamSegment.emotions)
            .selectinload(DreamEmotion.emotion)
        )
        .order_by(Dream.dream_date, Dream.id)
    )

    dreams = list(db.scalars(dream_statement).all())

    for dream in dreams:
        dream_date = dream.dream_date

        for segment in dream.segments:
            for record in segment.emotions:
                _add_emotion_record(
                    nighttime_groups[dream_date],
                    record.emotion,
                    record.intensity
                )

    # 4. Build a continuous date sequence.
    days = []
    current_date = start_date

    while current_date <= end_date:
        days.append({
            "date": current_date,
            "daily_event_emotions": _serialize_emotion_groups(
                daily_groups[current_date]
            ),
            "daytime_review": review_data.get(current_date),
            "nighttime_dream_emotions": _serialize_emotion_groups(
                nighttime_groups[current_date]
            ),
        })

        current_date += timedelta(days=1)

    return {
        "start_date": start_date,
        "end_date": end_date,
        "days": days,
    }
