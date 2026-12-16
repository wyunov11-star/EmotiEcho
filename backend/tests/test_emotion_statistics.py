import unittest

from datetime import date, datetime

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
import app.models

from app.models import (
    Emotion,
    DailyEvent,
    EventEmotion,
    DaytimeReview
)

from app.services.emotion_statistics import (
    calculate_weighted_sentiment,
    get_daily_emotion_statistics,
    get_weekly_emotion_statistics,
    get_monthly_emotion_statistics
)


class EmotionStatisticsTests(unittest.TestCase):
    """Tests for emotion statistics services."""

    def setUp(self):
        """Create an independent in-memory test database."""

        self.engine = create_engine(
            "sqlite:///:memory:",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool
        )

        Base.metadata.create_all(bind=self.engine)

        TestSession = sessionmaker(
            bind=self.engine,
            autoflush=False,
            autocommit=False
        )

        self.db = TestSession()

    def tearDown(self):
        """Close the test database."""

        self.db.close()
        self.engine.dispose()

    def create_emotion(
        self,
        name: str,
        sentiment_score: float
    ) -> Emotion:
        """Create an emotion for testing."""

        emotion = Emotion(
            name=name,
            sentiment_score=sentiment_score
        )

        self.db.add(emotion)
        self.db.flush()

        return emotion

    def create_event(
        self,
        event_date: date,
        emotion: Emotion,
        intensity: int = 8
    ) -> DailyEvent:
        """Create a daily event for testing."""

        event = DailyEvent(
            event_time=datetime.combine(
                event_date,
                datetime.min.time()
            ),
            title="Test event",
            description="Test event description"
        )

        event.emotions.append(
            EventEmotion(
                emotion=emotion,
                intensity=intensity
            )
        )

        self.db.add(event)
        self.db.flush()

        return event

    def create_daytime_review(
        self,
        review_date: date,
        emotion: Emotion,
        intensity: int = 8
    ) -> DaytimeReview:
        """Create a daytime review for testing."""

        review = DaytimeReview(
            review_date=review_date,
            main_emotion=emotion,
            intensity=intensity
        )

        self.db.add(review)
        self.db.flush()

        return review

    def test_weighted_sentiment(self):
        """Test weighted emotion sentiment calculation."""

        result = calculate_weighted_sentiment([
            (0.8, 8),
            (-0.3, 4)
        ])

        self.assertAlmostEqual(
            result,
            0.4333333333
        )

    def test_weighted_sentiment_without_emotions(self):
        """Test empty and zero-intensity emotion records."""

        self.assertIsNone(
            calculate_weighted_sentiment([])
        )

        self.assertIsNone(
            calculate_weighted_sentiment([
                (0.8, 0),
                (-0.3, 0)
            ])
        )

    def test_daily_statistics_without_data(self):
        """Test a date without events or daytime review."""

        result = get_daily_emotion_statistics(
            self.db,
            date(2026, 12, 11)
        )

        self.assertEqual(result["event_count"], 0)
        self.assertIsNone(result["event_sentiment"])
        self.assertIsNone(result["daytime_review_sentiment"])
        self.assertIsNone(result["final_sentiment"])

    def test_daily_statistics_with_events_only(self):
        """Test a date with events but no daytime review."""

        emotion = self.create_emotion("Happy", 0.8)

        self.create_event(
            date(2026, 12, 12),
            emotion
        )

        result = get_daily_emotion_statistics(
            self.db,
            date(2026, 12, 12)
        )

        self.assertEqual(result["event_count"], 1)

        self.assertAlmostEqual(
            result["event_sentiment"],
            0.8
        )

        self.assertAlmostEqual(
            result["final_sentiment"],
            0.8
        )

        self.assertIsNone(
            result["main_emotion_sentiment"]
        )

    def test_daily_statistics_with_review_only(self):
        """Test a date with daytime review but no events."""

        emotion = self.create_emotion("Happy", 0.8)

        self.create_daytime_review(
            date(2026, 12, 13),
            emotion
        )

        result = get_daily_emotion_statistics(
            self.db,
            date(2026, 12, 13)
        )

        self.assertEqual(result["event_count"], 0)

        self.assertEqual(
            result["daytime_review_sentiment"],
            0.8
        )

        self.assertEqual(
            result["final_sentiment"],
            0.8
        )

    def test_daily_statistics_with_events_and_review(self):
        """Test that event sentiment takes priority over main emotion."""

        happy = self.create_emotion("Happy", 0.8)
        sad = self.create_emotion("Sad", -0.5)

        self.create_event(
            date(2026, 12, 14),
            happy
        )

        self.create_daytime_review(
            date(2026, 12, 14),
            sad
        )

        result = get_daily_emotion_statistics(
            self.db,
            date(2026, 12, 14)
        )

        self.assertAlmostEqual(
            result["event_sentiment"],
            0.8
        )

        self.assertAlmostEqual(
            result["main_emotion_sentiment"],
            -0.5
        )

        self.assertAlmostEqual(
            result["daytime_review_sentiment"],
            0.8
        )

        self.assertAlmostEqual(
            result["final_sentiment"],
            0.8
        )

    def test_daily_statistics_fallback_to_main_emotion(self):
        """Test fallback when events have no valid sentiment."""

        event_emotion = self.create_emotion("Tired", -0.3)
        main_emotion = self.create_emotion("Happy", 0.8)

        self.create_event(
            date(2026, 12, 15),
            event_emotion,
            intensity=0
        )

        self.create_daytime_review(
            date(2026, 12, 15),
            main_emotion
        )

        result = get_daily_emotion_statistics(
            self.db,
            date(2026, 12, 15)
        )

        self.assertEqual(result["event_count"], 1)

        self.assertIsNone(
            result["event_sentiment"]
        )

        self.assertAlmostEqual(
            result["main_emotion_sentiment"],
            0.8
        )

        self.assertAlmostEqual(
            result["daytime_review_sentiment"],
            0.8
        )

        self.assertAlmostEqual(
            result["final_sentiment"],
            0.8
        )

    def test_daily_statistics_without_valid_sentiment_or_review(self):
        """Test no fallback when there is no daytime review."""

        emotion = self.create_emotion("Tired", -0.3)

        self.create_event(
            date(2026, 12, 16),
            emotion,
            intensity=0
        )

        result = get_daily_emotion_statistics(
            self.db,
            date(2026, 12, 16)
        )

        self.assertEqual(result["event_count"], 1)

        self.assertIsNone(
            result["event_sentiment"]
        )

        self.assertIsNone(
            result["main_emotion_sentiment"]
        )

        self.assertIsNone(
            result["daytime_review_sentiment"]
        )

        self.assertIsNone(
            result["final_sentiment"]
        )

    def test_weekly_statistics(self):
        """Test Sunday-to-Saturday weekly statistics."""

        emotion = self.create_emotion("Happy", 0.8)

        self.create_event(
            date(2026, 12, 10),
            emotion
        )

        result = get_weekly_emotion_statistics(
            self.db,
            date(2026, 12, 10)
        )

        self.assertEqual(
            result["week_start"],
            date(2026, 12, 6)
        )

        self.assertEqual(
            result["week_end"],
            date(2026, 12, 12)
        )

        self.assertEqual(len(result["days"]), 7)
        self.assertEqual(result["valid_day_count"], 1)

        self.assertAlmostEqual(
            result["weekly_average_sentiment"],
            0.8
        )

    def test_weekly_statistics_across_year(self):
        """Test weekly date range across a year boundary."""

        result = get_weekly_emotion_statistics(
            self.db,
            date(2027, 1, 1)
        )

        self.assertEqual(
            result["week_start"],
            date(2026, 12, 27)
        )

        self.assertEqual(
            result["week_end"],
            date(2027, 1, 2)
        )

        self.assertEqual(len(result["days"]), 7)

    def test_monthly_statistics(self):
        """Test monthly statistics and average sentiment."""

        emotion = self.create_emotion("Happy", 0.8)

        self.create_event(
            date(2026, 12, 10),
            emotion
        )

        result = get_monthly_emotion_statistics(
            self.db,
            date(2026, 12, 16)
        )

        self.assertEqual(
            result["month_start"],
            date(2026, 12, 1)
        )

        self.assertEqual(
            result["month_end"],
            date(2026, 12, 31)
        )

        self.assertEqual(result["total_days"], 31)
        self.assertEqual(result["valid_day_count"], 1)

        self.assertAlmostEqual(
            result["monthly_average_sentiment"],
            0.8
        )

        self.assertEqual(len(result["days"]), 31)

    def test_monthly_statistics_leap_year(self):
        """Test February in a leap year."""

        result = get_monthly_emotion_statistics(
            self.db,
            date(2024, 2, 15)
        )

        self.assertEqual(
            result["month_start"],
            date(2024, 2, 1)
        )

        self.assertEqual(
            result["month_end"],
            date(2024, 2, 29)
        )

        self.assertEqual(result["total_days"], 29)
        self.assertEqual(len(result["days"]), 29)


if __name__ == "__main__":
    unittest.main(verbosity=2)
