from datetime import datetime, timedelta, date

from sqlalchemy.exc import IntegrityError

from app.db.database import SessionLocal
from app.models import (
    Emotion,
    DailyEvent,
    EventEmotion,
    DaytimeReview,
    Dream,
    DreamSegment,
    DreamEmotion,
    SleepRecord,
)


def run_test(session, description, operation):
    try:
        operation()
        session.flush()
        print(f"[FAILED] {description}: Invalid data was accepted.")

    except IntegrityError:
        session.rollback()
        print(f"[PASSED] {description}: Invalid data was rejected.")


def run_tests():
    session = SessionLocal()

    try:
        # Prepare shared test records.
        event = DailyEvent(
            event_time=datetime.now(),
            title="Test event",
            description="Temporary test record"
        )

        emotion = Emotion(
            name="Test emotion",
            sentiment_score=0.5
        )

        session.add_all([event, emotion])
        session.flush()

        # 1. Event emotion intensity cannot exceed 10.
        run_test(
            session,
            "Emotion intensity upper limit",
            lambda: session.add(
                EventEmotion(
                    event_id=event.id,
                    emotion_id=emotion.id,
                    intensity=11
                )
            )
        )

        # 2. Emotion sentiment score cannot exceed 1.
        run_test(
            session,
            "Sentiment score upper limit",
            lambda: session.add(
                Emotion(
                    name="Invalid emotion 1",
                    sentiment_score=1.5
                )
            )
        )

        # 3. Duplicate event emotion is not allowed.
        def test_duplicate_event_emotion():
            test_event = DailyEvent(
                event_time=datetime.now(),
                title="Duplicate test",
                description="Temporary test"
            )
            test_emotion = Emotion(
                name="Duplicate test emotion",
                sentiment_score=0.5
            )

            session.add_all([test_event, test_emotion])
            session.flush()

            session.add(
                EventEmotion(
                    event_id=test_event.id,
                    emotion_id=test_emotion.id,
                    intensity=5
                )
            )
            session.flush()

            session.add(
                EventEmotion(
                    event_id=test_event.id,
                    emotion_id=test_emotion.id,
                    intensity=7
                )
            )

        run_test(
            session,
            "Duplicate event emotion",
            test_duplicate_event_emotion
        )

        # 4. Sleep end must be later than sleep start.
        def test_sleep_time_order():
            start = datetime.now()
            session.add(
                SleepRecord(
                    sleep_start=start,
                    sleep_end=start - timedelta(hours=1)
                )
            )

        run_test(
            session,
            "Sleep time order",
            test_sleep_time_order
        )

        # 5. Dream segment order must be at least 1.
        def test_segment_order():
            dream = Dream(
                dream_date=date.today(),
                content="Test dream"
            )
            session.add(dream)
            session.flush()

            session.add(
                DreamSegment(
                    dream_id=dream.id,
                    segment_order=0,
                    ai_content="Test segment"
                )
            )

        run_test(
            session,
            "Dream segment order lower limit",
            test_segment_order
        )

        # 6. Duplicate dream segment order is not allowed.
        def test_duplicate_segment_order():
            dream = Dream(
                dream_date=date.today(),
                content="Another test dream"
            )
            session.add(dream)
            session.flush()

            session.add_all([
                DreamSegment(
                    dream_id=dream.id,
                    segment_order=1,
                    ai_content="First segment"
                ),
                DreamSegment(
                    dream_id=dream.id,
                    segment_order=1,
                    ai_content="Duplicate segment"
                )
            ])

        run_test(
            session,
            "Duplicate dream segment order",
            test_duplicate_segment_order
        )

        # 7. Dream emotion intensity cannot exceed 10.
        def test_dream_emotion_intensity():
            dream = Dream(
                dream_date=date.today(),
                content="Emotion test dream"
            )
            session.add(dream)
            session.flush()

            segment = DreamSegment(
                dream_id=dream.id,
                segment_order=1,
                ai_content="Test segment"
            )
            session.add(segment)
            session.flush()

            session.add(
                DreamEmotion(
                    segment_id=segment.id,
                    emotion_id=emotion.id,
                    intensity=11
                )
            )

        run_test(
            session,
            "Dream emotion intensity upper limit",
            test_dream_emotion_intensity
        )

        # 8. Daytime review intensity cannot exceed 10.
        def test_review_intensity():
            session.add(
                DaytimeReview(
                    review_date=date.today(),
                    main_emotion_id=emotion.id,
                    intensity=11,
                    sentiment_score=0.5
                )
            )

        run_test(
            session,
            "Daytime review intensity upper limit",
            test_review_intensity
        )

        # 9. Daytime review sentiment score cannot exceed 1.
        def test_review_sentiment():
            session.add(
                DaytimeReview(
                    review_date=date.today(),
                    main_emotion_id=emotion.id,
                    intensity=5,
                    sentiment_score=1.5
                )
            )

        run_test(
            session,
            "Daytime review sentiment upper limit",
            test_review_sentiment
        )

    finally:
        session.rollback()
        session.close()


if __name__ == "__main__":
    run_tests()