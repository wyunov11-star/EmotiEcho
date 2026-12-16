import calendar
from datetime import date, datetime, time, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.daily_event import DailyEvent
from app.models.dream import Dream
from app.models.dream_emotion import DreamEmotion
from app.models.dream_segment import DreamSegment
from app.models.event_emotion import EventEmotion
from app.models.sleep_record import SleepRecord
from app.services.emotion_statistics import (
    get_daily_emotion_statistics,
)


# ============================================================
# Shared sentiment calculation functions
# ============================================================

def calculate_weighted_sentiment(emotions):
    """Calculate intensity-weighted sentiment."""

    weighted_sum = 0.0
    total_intensity = 0

    for item in emotions:
        if isinstance(item, tuple):
            sentiment_score, intensity = item
        else:
            emotion = getattr(item, "emotion", None)

            if emotion is None:
                continue

            sentiment_score = emotion.sentiment_score
            intensity = item.intensity

        if sentiment_score is None or intensity is None:
            continue

        if intensity <= 0:
            continue

        weighted_sum += sentiment_score * intensity
        total_intensity += intensity

    if total_intensity == 0:
        return None

    return weighted_sum / total_intensity


def calculate_dream_segment_sentiment(segment):
    """Calculate the sentiment of one dream segment."""

    return calculate_weighted_sentiment(segment.emotions)


def calculate_dream_sentiment(dream):
    """Calculate the average sentiment of valid dream segments.

    Every valid segment has equal weight.
    """

    valid_sentiments = []

    for segment in dream.segments:
        sentiment = calculate_dream_segment_sentiment(segment)

        if sentiment is not None:
            valid_sentiments.append(sentiment)

    if not valid_sentiments:
        return None

    return sum(valid_sentiments) / len(valid_sentiments)


def calculate_nighttime_sentiment(dreams):
    """Calculate the average sentiment of valid dreams.

    Every valid dream has equal weight.
    """

    valid_sentiments = []

    for dream in dreams:
        sentiment = calculate_dream_sentiment(dream)

        if sentiment is not None:
            valid_sentiments.append(sentiment)

    if not valid_sentiments:
        return None

    return sum(valid_sentiments) / len(valid_sentiments)


# ============================================================
# Shared database query functions
# ============================================================

def _get_daily_events(db: Session, target_date: date):
    """Get daily events and their emotion records."""

    start_datetime = datetime.combine(target_date, time.min)
    end_datetime = start_datetime + timedelta(days=1)

    statement = (
        select(DailyEvent)
        .where(
            DailyEvent.event_time >= start_datetime,
            DailyEvent.event_time < end_datetime
        )
        .options(
            selectinload(DailyEvent.emotions)
            .selectinload(EventEmotion.emotion)
        )
        .order_by(
            DailyEvent.event_time,
            DailyEvent.id
        )
    )

    return db.scalars(statement).all()


def _get_dreams_in_range(
    db: Session,
    start_date: date,
    end_date: date
):
    """Get dreams in an inclusive date range."""

    statement = (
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
        .order_by(
            Dream.dream_date,
            Dream.id
        )
    )

    return db.scalars(statement).all()


def _get_daily_dreams(db: Session, target_date: date):
    """Get all dreams belonging to a specific date."""

    return _get_dreams_in_range(
        db,
        target_date,
        target_date
    )


# ============================================================
# Daily chart 1: Daytime emotion intensity curve
# ============================================================

def get_daytime_emotion_curve(db: Session, target_date: date):
    """Prepare daytime emotion intensity curve data."""

    events = _get_daily_events(db, target_date)

    emotion_map = {}
    event_data = []

    for event in events:
        emotion_values = []

        for record in event.emotions:
            if record.emotion is None:
                continue

            emotion = record.emotion
            emotion_map[emotion.id] = emotion.name

            emotion_values.append({
                "emotion_id": emotion.id,
                "intensity": record.intensity
            })

        emotion_values.sort(
            key=lambda item: item["emotion_id"]
        )

        event_data.append({
            "event_id": event.id,
            "event_time": event.event_time,
            "title": event.title,
            "emotion_values": emotion_values
        })

    emotion_series = [
        {
            "emotion_id": emotion_id,
            "emotion_name": emotion_name
        }
        for emotion_id, emotion_name in sorted(emotion_map.items())
    ]

    return {
        "emotion_series": emotion_series,
        "events": event_data
    }


# ============================================================
# Daily chart 2: Nighttime emotion intensity curve
# ============================================================

def get_nighttime_emotion_curve(db: Session, target_date: date):
    """Prepare nighttime dream emotion intensity curve data.

    Each segment includes its own sentiment score.
    Each dream includes the average sentiment of its valid segments.
    """

    dreams = _get_daily_dreams(db, target_date)

    emotion_map = {}
    dream_data = []

    for dream in dreams:
        segment_data = []

        sorted_segments = sorted(
            dream.segments,
            key=lambda segment: (
                segment.segment_order,
                segment.id
            )
        )

        for segment in sorted_segments:
            emotion_values = []

            for record in segment.emotions:
                if record.emotion is None:
                    continue

                emotion = record.emotion
                emotion_map[emotion.id] = emotion.name

                emotion_values.append({
                    "emotion_id": emotion.id,
                    "intensity": record.intensity
                })

            emotion_values.sort(
                key=lambda item: item["emotion_id"]
            )

            segment_data.append({
                "segment_id": segment.id,
                "segment_order": segment.segment_order,
                "sentiment_score": calculate_dream_segment_sentiment(
                    segment
                ),
                "emotion_values": emotion_values
            })

        dream_data.append({
            "dream_id": dream.id,
            "dream_sentiment": calculate_dream_sentiment(dream),
            "segments": segment_data
        })

    emotion_series = [
        {
            "emotion_id": emotion_id,
            "emotion_name": emotion_name
        }
        for emotion_id, emotion_name in sorted(emotion_map.items())
    ]

    return {
        "emotion_series": emotion_series,
        "dreams": dream_data
    }


# ============================================================
# Daily chart 3: Positive / negative sentiment distribution
# ============================================================

def get_sentiment_distribution(db: Session, target_date: date):
    """Prepare event-level sentiment distribution data."""

    events = _get_daily_events(db, target_date)

    event_data = []

    for event in events:
        sentiment_score = event.sentiment_score

        if sentiment_score is None:
            continue

        event_data.append({
            "event_id": event.id,
            "event_time": event.event_time,
            "title": event.title,
            "sentiment_score": sentiment_score
        })

    return {
        "minimum": -1,
        "maximum": 1,
        "events": event_data
    }


# ============================================================
# Daily chart 4: 24-hour timeline
# ============================================================

def _format_timeline_time(value: datetime, next_midnight: datetime):
    """Format a clipped datetime as HH:MM.

    The end of the displayed day is represented as 24:00.
    """

    if value == next_midnight:
        return "24:00"

    return value.strftime("%H:%M")



def get_daily_timeline(db: Session, target_date: date):
    """Prepare events, overlapping sleep records, and dreams
    for a 24-hour timeline.

    Sleep records are displayed whenever they overlap the target day.
    Dreams are displayed only on their assigned dream_date.
    """

    start_datetime = datetime.combine(target_date, time.min)
    end_datetime = start_datetime + timedelta(days=1)

    events = _get_daily_events(db, target_date)

    event_data = [
        {
            "event_id": event.id,
            "event_time": event.event_time,
            "title": event.title,
            "sentiment_score": event.sentiment_score
        }
        for event in events
    ]

    sleep_statement = (
        select(SleepRecord)
        .where(
            SleepRecord.sleep_start < end_datetime,
            SleepRecord.sleep_end > start_datetime
        )
        .options(
            selectinload(SleepRecord.dreams)
            .selectinload(Dream.segments)
            .selectinload(DreamSegment.emotions)
            .selectinload(DreamEmotion.emotion)
        )
        .order_by(
            SleepRecord.sleep_start,
            SleepRecord.id
        )
    )

    sleep_records = db.scalars(sleep_statement).all()

    sleep_data = []
    dream_data = []

    for sleep_record in sleep_records:
        display_start = max(
            sleep_record.sleep_start,
            start_datetime
        )

        display_end = min(
            sleep_record.sleep_end,
            end_datetime
        )

        sleep_data.append({
            "sleep_record_id": sleep_record.id,
            "sleep_start": sleep_record.sleep_start,
            "sleep_end": sleep_record.sleep_end,
            "display_start": _format_timeline_time(
                display_start,
                end_datetime
            ),
            "display_end": _format_timeline_time(
                display_end,
                end_datetime
            ),
            "sleep_quality": sleep_record.sleep_quality
        })

        sorted_dreams = sorted(
            sleep_record.dreams,
            key=lambda dream: (
                dream.dream_date,
                dream.id
            )
        )

        for dream in sorted_dreams:

            # A dream belongs only to its assigned dream date.
            if dream.dream_date != target_date:
                continue

            dream_data.append({
                "dream_id": dream.id,
                "sleep_record_id": sleep_record.id,
                "dream_date": dream.dream_date,
                "dream_sentiment": calculate_dream_sentiment(
                    dream
                )
            })

    return {
        "events": event_data,
        "sleep_records": sleep_data,
        "dreams": dream_data
    }


# ============================================================
# Main daily chart API service
# ============================================================

def get_daily_chart_statistics(db: Session, target_date: date):
    """Prepare all four daily chart datasets."""

    return {
        "date": target_date,
        "daytime_emotion_curve": get_daytime_emotion_curve(
            db,
            target_date
        ),
        "nighttime_emotion_curve": get_nighttime_emotion_curve(
            db,
            target_date
        ),
        "sentiment_distribution": get_sentiment_distribution(
            db,
            target_date
        ),
        "daily_timeline": get_daily_timeline(
            db,
            target_date
        )
    }


# ============================================================
# Long-term emotion trend
# ============================================================

def get_emotion_trend(
    db: Session,
    start_date: date,
    end_date: date
):
    """Prepare daytime and nighttime sentiment trends.

    Both dates are inclusive.
    Missing sentiment values remain None.
    """

    if start_date > end_date:
        raise ValueError("start_date must not be later than end_date")

    days = []
    current_date = start_date

    while current_date <= end_date:
        daytime_statistics = get_daily_emotion_statistics(
            db,
            current_date
        )

        daytime_sentiment = daytime_statistics.get(
            "final_sentiment"
        )

        dreams = _get_daily_dreams(
            db,
            current_date
        )

        nighttime_sentiment = calculate_nighttime_sentiment(
            dreams
        )

        days.append({
            "date": current_date,
            "daytime_sentiment": daytime_sentiment,
            "nighttime_sentiment": nighttime_sentiment
        })

        current_date += timedelta(days=1)

    return {
        "start_date": start_date,
        "end_date": end_date,
        "days": days
    }


# ============================================================
# Monthly emotion calendar
# ============================================================

def get_emotion_calendar(
    db: Session,
    year: int,
    month: int
):
    """Prepare daytime and nighttime sentiment for each day
    in a specified month.
    """

    if month < 1 or month > 12:
        raise ValueError("month must be between 1 and 12")

    if year < 1 or year > 9999:
        raise ValueError("year must be between 1 and 9999")

    _, last_day = calendar.monthrange(year, month)

    start_date = date(year, month, 1)
    end_date = date(year, month, last_day)

    trend_data = get_emotion_trend(
        db,
        start_date,
        end_date
    )

    return {
        "year": year,
        "month": month,
        "days": trend_data["days"]
    }
