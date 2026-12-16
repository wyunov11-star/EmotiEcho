from datetime import date, datetime

from sqlalchemy import func, select

from app.db.database import SessionLocal
from app.models import (
    Emotion,
    DailyEvent,
    EventEmotion,
    DaytimeReview,
    Dream,
    DreamSegment,
    DreamEmotion,
)


def check(description, condition):
    if not condition:
        raise AssertionError(f"{description} failed.")

    print(f"[PASSED] {description}")


def run_tests():
    session = SessionLocal()

    try:
        # Prepare test emotions.
        happy = Emotion(
            name="ORM Test Happy",
            sentiment_score=0.8
        )

        anxious = Emotion(
            name="ORM Test Anxious",
            sentiment_score=-0.7
        )

        session.add_all([happy, anxious])
        session.flush()

        # Test 1: Daily event and multiple emotions.
        event = DailyEvent(
            event_time=datetime.now(),
            title="ORM Test Event",
            description="Testing ORM relationships"
        )

        event.emotions.extend([
            EventEmotion(emotion=happy, intensity=8),
            EventEmotion(emotion=anxious, intensity=4)
        ])

        session.add(event)
        session.flush()

        check(
            "Daily event can contain multiple emotions",
            len(event.emotions) == 2
        )

        # Test 2: Reverse relationship from emotion to events.
        check(
            "Emotion can retrieve associated daily events",
            any(
                record.event.id == event.id
                for record in happy.event_emotions
            )
        )

        # Test 3: Dream, segments and multiple emotions.
        dream = Dream(
            dream_date=date.today(),
            content="ORM test dream"
        )

        segment = DreamSegment(
            segment_order=1,
            ai_content="A test dream segment"
        )

        segment.emotions.extend([
            DreamEmotion(emotion=happy, intensity=7),
            DreamEmotion(emotion=anxious, intensity=6)
        ])

        dream.segments.append(segment)
        session.add(dream)
        session.flush()

        check(
            "Dream can retrieve its segments and emotions",
            len(dream.segments) == 1
            and len(dream.segments[0].emotions) == 2
        )

        # Test 4: Reverse relationship from emotion to dream segments.
        check(
            "Emotion can retrieve associated dream segments",
            any(
                record.segment.id == segment.id
                for record in happy.dream_emotions
            )
        )

        # Test 5: Daytime review can retrieve its main emotion.
        review = DaytimeReview(
            review_date=date.today(),
            main_emotion=happy,
            intensity=8,
            sentiment_score=0.8
        )

        session.add(review)
        session.flush()

        check(
            "Daytime review can retrieve its main emotion",
            review.main_emotion.name == "ORM Test Happy"
        )

        # Test 6: Deleting parent records removes child records.
        event_emotion_count = len(event.emotions)

        session.delete(event)
        session.flush()

        remaining_event_emotions = session.scalar(
            select(func.count()).select_from(EventEmotion).where(
                EventEmotion.event_id == event.id
            )
        )

        check(
            "Deleting daily event removes its emotion records",
            event_emotion_count == 2
            and remaining_event_emotions == 0
        )

        session.delete(dream)
        session.flush()

        remaining_segments = session.scalar(
            select(func.count()).select_from(DreamSegment).where(
                DreamSegment.dream_id == dream.id
            )
        )

        remaining_dream_emotions = session.scalar(
            select(func.count())
            .select_from(DreamEmotion)
            .where(DreamEmotion.segment_id == segment.id)
        )

        check(
            "Deleting dream removes its segments and emotions",
            remaining_segments == 0
            and remaining_dream_emotions == 0
        )

        print("\nAll ORM relationship tests passed!")

    finally:
        session.rollback()
        session.close()


if __name__ == "__main__":
    run_tests()