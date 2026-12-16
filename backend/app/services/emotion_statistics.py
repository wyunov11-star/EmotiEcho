import calendar
from datetime import date, datetime, time, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.daily_event import DailyEvent
from app.models.daytime_review import DaytimeReview
from app.models.event_emotion import EventEmotion


def calculate_weighted_sentiment(emotions):
    """Calculate intensity-weighted sentiment from emotion records.

    Supports:
    - (sentiment_score, intensity) tuples
    - EventEmotion ORM objects
    """

    emotion_records = list(emotions)

    if not emotion_records:
        return None

    weighted_sum = 0.0
    total_intensity = 0

    for item in emotion_records:
        if isinstance(item, tuple):
            sentiment_score, intensity = item
        else:
            if item.emotion is None:
                continue

            sentiment_score = item.emotion.sentiment_score
            intensity = item.intensity

        if sentiment_score is None or intensity is None:
            continue

        weighted_sum += sentiment_score * intensity
        total_intensity += intensity

    if total_intensity == 0:
        return None

    return weighted_sum / total_intensity


def calculate_event_sentiment(daily_event: DailyEvent):
    """Calculate the sentiment score of one daily event."""

    return daily_event.sentiment_score


def calculate_daily_sentiment(daily_events):
    """Calculate the arithmetic mean of valid daily event scores."""

    event_scores = []

    for event in daily_events:
        score = calculate_event_sentiment(event)

        if score is not None:
            event_scores.append(score)

    if not event_scores:
        return None

    return sum(event_scores) / len(event_scores)


def calculate_daytime_review_sentiment(
    daytime_review: DaytimeReview | None,
    daily_events
):
    """Calculate the daytime sentiment for a date.

    Use the average sentiment of valid daily events
    when available. Otherwise, fall back to the main
    emotion selected in the daytime review.
    """

    event_sentiment = calculate_daily_sentiment(daily_events)

    if event_sentiment is not None:
        return event_sentiment

    if daytime_review is None or daytime_review.main_emotion is None:
        return None

    return daytime_review.main_emotion.sentiment_score


def build_emotion_summary(daily_events):
    """Build an emotion summary from all daily event emotion records."""

    emotion_data = {}

    for event in daily_events:
        for record in event.emotions:
            emotion = record.emotion

            if emotion is None:
                continue

            emotion_id = emotion.id

            if emotion_id not in emotion_data:
                emotion_data[emotion_id] = {
                    "emotion_id": emotion_id,
                    "emotion_name": emotion.name,
                    "count": 0,
                    "total_intensity": 0,
                    "sentiment_score": emotion.sentiment_score
                }

            emotion_data[emotion_id]["count"] += 1
            emotion_data[emotion_id]["total_intensity"] += record.intensity

    summary = []

    for item in emotion_data.values():
        count = item["count"]

        summary.append({
            "emotion_id": item["emotion_id"],
            "emotion_name": item["emotion_name"],
            "count": count,
            "average_intensity": round(
                item["total_intensity"] / count,
                2
            ),
            "sentiment_score": item["sentiment_score"]
        })

    return sorted(
        summary,
        key=lambda item: item["emotion_name"]
    )


def get_daily_emotion_statistics(
    db: Session,
    target_date: date
):
    """Get emotion statistics for one calendar day."""

    start_datetime = datetime.combine(target_date, time.min)
    end_datetime = start_datetime + timedelta(days=1)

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
        .order_by(DailyEvent.event_time)
    )

    daily_events = list(
        db.scalars(event_statement).all()
    )

    review_statement = (
        select(DaytimeReview)
        .where(DaytimeReview.review_date == target_date)
        .options(
            selectinload(DaytimeReview.main_emotion)
        )
    )

    daytime_review = db.scalars(
        review_statement
    ).first()

    event_sentiment = calculate_daily_sentiment(daily_events)

    main_emotion_sentiment = None

    if (
        daytime_review is not None
        and daytime_review.main_emotion is not None
    ):
        main_emotion_sentiment = (
            daytime_review.main_emotion.sentiment_score
        )

    daytime_review_sentiment = calculate_daytime_review_sentiment(
        daytime_review,
        daily_events
    )

    final_sentiment = daytime_review_sentiment

    main_emotion = None
    intensity = None

    if daytime_review is not None:
        if daytime_review.main_emotion is not None:
            main_emotion = daytime_review.main_emotion.name

        intensity = daytime_review.intensity

    return {
        "date": target_date,
        "event_count": len(daily_events),
        "event_sentiment": event_sentiment,
        "daytime_review_sentiment": daytime_review_sentiment,
        "main_emotion_sentiment": main_emotion_sentiment,
        "final_sentiment": final_sentiment,
        "main_emotion": main_emotion,
        "intensity": intensity,
        "emotion_summary": build_emotion_summary(daily_events)
    }


def get_weekly_emotion_statistics(
    db: Session,
    target_date: date
):
    """Get Sunday-to-Saturday emotion statistics."""

    # Python weekday: Monday = 0, Sunday = 6.
    days_since_sunday = (target_date.weekday() + 1) % 7

    week_start = target_date - timedelta(days=days_since_sunday)
    week_end = week_start + timedelta(days=6)

    days = []
    valid_sentiments = []

    for day_offset in range(7):
        current_date = week_start + timedelta(days=day_offset)

        daily_statistics = get_daily_emotion_statistics(
            db,
            current_date
        )

        days.append(daily_statistics)

        sentiment = daily_statistics["final_sentiment"]

        if sentiment is not None:
            valid_sentiments.append(sentiment)

    valid_day_count = len(valid_sentiments)

    weekly_average_sentiment = None

    if valid_day_count > 0:
        weekly_average_sentiment = (
            sum(valid_sentiments) / valid_day_count
        )

    return {
        "week_start": week_start,
        "week_end": week_end,
        "days": days,
        "valid_day_count": valid_day_count,
        "weekly_average_sentiment": weekly_average_sentiment
    }


def get_monthly_emotion_statistics(
    db: Session,
    target_date: date
):
    """Get emotion statistics for the month containing target_date."""

    year = target_date.year
    month = target_date.month

    total_days = calendar.monthrange(year, month)[1]

    month_start = date(year, month, 1)
    month_end = date(year, month, total_days)

    days = []
    valid_sentiments = []

    for day_number in range(1, total_days + 1):
        current_date = date(year, month, day_number)

        daily_statistics = get_daily_emotion_statistics(
            db,
            current_date
        )

        days.append(daily_statistics)

        sentiment = daily_statistics["final_sentiment"]

        if sentiment is not None:
            valid_sentiments.append(sentiment)

    valid_day_count = len(valid_sentiments)

    monthly_average_sentiment = None

    if valid_day_count > 0:
        monthly_average_sentiment = (
            sum(valid_sentiments) / valid_day_count
        )

    return {
        "month_start": month_start,
        "month_end": month_end,
        "total_days": total_days,
        "days": days,
        "valid_day_count": valid_day_count,
        "monthly_average_sentiment": monthly_average_sentiment
    }