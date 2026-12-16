
import unittest
from datetime import date

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.models import (
    Emotion,
    Dream,
    DreamSegment,
    DreamEmotion,
)
from app.services.dream_statistics import (
    get_daily_dream_statistics,
    get_weekly_dream_statistics,
    get_monthly_dream_statistics,
)


class DreamStatisticsTests(unittest.TestCase):
    """Tests for daily, weekly, and monthly dream statistics."""

    @classmethod
    def setUpClass(cls):
        cls.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )

        cls.TestSessionLocal = sessionmaker(
            bind=cls.engine,
            autoflush=False,
            autocommit=False,
        )

    @classmethod
    def tearDownClass(cls):
        cls.engine.dispose()

    def setUp(self):
        Base.metadata.create_all(bind=self.engine)
        self.db = self.TestSessionLocal()
        self._create_test_data()

    def tearDown(self):
        self.db.close()
        Base.metadata.drop_all(bind=self.engine)

    def _create_test_data(self):
        happy = Emotion(
            name="快樂",
            sentiment_score=0.8,
        )

        tired = Emotion(
            name="疲憊",
            sentiment_score=-0.3,
        )

        sad = Emotion(
            name="難過",
            sentiment_score=-0.8,
        )

        self.db.add_all([happy, tired, sad])
        self.db.flush()

        self.happy_id = happy.id
        self.tired_id = tired.id
        self.sad_id = sad.id

        # Two dreams on the same date.
        dream1 = Dream(
            dream_date=date(2026, 12, 10),
            content="第一個夢境",
        )

        dream2 = Dream(
            dream_date=date(2026, 12, 10),
            content="第二個夢境",
        )

        # Another dream on a different date.
        dream3 = Dream(
            dream_date=date(2026, 12, 12),
            content="第三個夢境",
        )

        # A dream in the next year.
        dream4 = Dream(
            dream_date=date(2027, 1, 2),
            content="跨年度夢境",
        )

        self.db.add_all([
            dream1,
            dream2,
            dream3,
            dream4,
        ])
        self.db.flush()

        # Dream 1: two segments.
        segment1 = DreamSegment(
            dream_id=dream1.id,
            segment_order=1,
            ai_content="在公園散步",
        )

        segment2 = DreamSegment(
            dream_id=dream1.id,
            segment_order=2,
            ai_content="和朋友聊天",
        )

        # Dream 2: one segment.
        segment3 = DreamSegment(
            dream_id=dream2.id,
            segment_order=1,
            ai_content="在海邊玩耍",
        )

        # Dream 3: one segment.
        segment4 = DreamSegment(
            dream_id=dream3.id,
            segment_order=1,
            ai_content="獨自在房間",
        )

        # Dream 4: one segment.
        segment5 = DreamSegment(
            dream_id=dream4.id,
            segment_order=1,
            ai_content="在陌生城市",
        )

        self.db.add_all([
            segment1,
            segment2,
            segment3,
            segment4,
            segment5,
        ])
        self.db.flush()

        # Dream 1, segment 1: two emotions.
        # Dream 1, segment 2: one emotion.
        # Dream 2, segment 1: one emotion.
        # Dream 3, segment 1: no emotion.
        # Dream 4, segment 1: one emotion.
        self.db.add_all([
            DreamEmotion(
                segment_id=segment1.id,
                emotion_id=self.happy_id,
                intensity=8,
            ),
            DreamEmotion(
                segment_id=segment1.id,
                emotion_id=self.tired_id,
                intensity=4,
            ),
            DreamEmotion(
                segment_id=segment2.id,
                emotion_id=self.happy_id,
                intensity=6,
            ),
            DreamEmotion(
                segment_id=segment3.id,
                emotion_id=self.sad_id,
                intensity=10,
            ),
            DreamEmotion(
                segment_id=segment5.id,
                emotion_id=self.tired_id,
                intensity=5,
            ),
        ])

        self.db.commit()

    def test_daily_statistics(self):
        """Test daily statistics with multiple dreams."""

        result = get_daily_dream_statistics(
            self.db,
            date(2026, 12, 10),
        )

        self.assertEqual(result["dream_count"], 2)
        self.assertEqual(result["segment_count"], 3)
        self.assertEqual(result["emotion_count"], 4)

        self.assertAlmostEqual(
            result["average_intensity"],
            7.0,
        )

        self.assertEqual(
            [dream["dream_id"] for dream in result["dreams"]],
            sorted(dream["dream_id"] for dream in result["dreams"]),
        )

        self.assertEqual(
            [dream["segment_count"] for dream in result["dreams"]],
            [2, 1],
        )

        self.assertEqual(result["date"], date(2026, 12, 10))

    def test_emotion_distribution(self):
        """Test emotion counts and average intensities."""

        result = get_daily_dream_statistics(
            self.db,
            date(2026, 12, 10),
        )

        distribution = {
            item["emotion_name"]: item
            for item in result["emotion_distribution"]
        }

        self.assertEqual(distribution["快樂"]["count"], 2)
        self.assertAlmostEqual(
            distribution["快樂"]["average_intensity"],
            7.0,
        )

        self.assertEqual(distribution["疲憊"]["count"], 1)
        self.assertEqual(
            distribution["疲憊"]["average_intensity"],
            4.0,
        )

        self.assertEqual(distribution["難過"]["count"], 1)
        self.assertEqual(
            distribution["難過"]["average_intensity"],
            10.0,
        )

    def test_dream_segments_are_kept_separate(self):
        """Test that segments from different dreams remain separate."""

        result = get_daily_dream_statistics(
            self.db,
            date(2026, 12, 10),
        )

        first_dream = result["dreams"][0]
        second_dream = result["dreams"][1]

        self.assertEqual(first_dream["segment_count"], 2)
        self.assertEqual(second_dream["segment_count"], 1)

        self.assertEqual(
            len(first_dream["segments"]),
            2,
        )

        self.assertEqual(
            len(second_dream["segments"]),
            1,
        )

    def test_daily_statistics_without_emotions(self):
        """Test a dream that contains a segment without emotions."""

        result = get_daily_dream_statistics(
            self.db,
            date(2026, 12, 12),
        )

        self.assertEqual(result["dream_count"], 1)
        self.assertEqual(result["segment_count"], 1)
        self.assertEqual(result["emotion_count"], 0)
        self.assertIsNone(result["average_intensity"])
        self.assertEqual(result["emotion_distribution"], [])

    def test_daily_statistics_without_dreams(self):
        """Test a date without any dream records."""

        result = get_daily_dream_statistics(
            self.db,
            date(2026, 12, 11),
        )

        self.assertEqual(result["dream_count"], 0)
        self.assertEqual(result["segment_count"], 0)
        self.assertEqual(result["emotion_count"], 0)
        self.assertIsNone(result["average_intensity"])
        self.assertEqual(result["emotion_distribution"], [])
        self.assertEqual(result["dreams"], [])

    def test_weekly_statistics(self):
        """Test weekly statistics and empty dates."""

        result = get_weekly_dream_statistics(
            self.db,
            date(2026, 12, 10),
        )

        self.assertEqual(
            result["week_start"],
            date(2026, 12, 6),
        )

        self.assertEqual(
            result["week_end"],
            date(2026, 12, 12),
        )

        self.assertEqual(result["total_dreams"], 3)
        self.assertEqual(result["total_segments"], 4)
        self.assertEqual(result["total_emotions"], 4)

        self.assertEqual(len(result["days"]), 7)

        self.assertEqual(result["days"][4]["dream_count"], 2)
        self.assertEqual(result["days"][6]["dream_count"], 1)
        self.assertEqual(result["days"][0]["dream_count"], 0)

        self.assertAlmostEqual(
            result["average_intensity"],
            7.0,
        )

    def test_weekly_statistics_across_year(self):
        """Test a week that crosses into the next year."""

        result = get_weekly_dream_statistics(
            self.db,
            date(2027, 1, 2),
        )

        self.assertEqual(
            result["week_start"],
            date(2026, 12, 27),
        )

        self.assertEqual(
            result["week_end"],
            date(2027, 1, 2),
        )

        self.assertEqual(result["total_dreams"], 1)
        self.assertEqual(result["days"][6]["dream_count"], 1)

    def test_monthly_statistics(self):
        """Test monthly statistics."""

        result = get_monthly_dream_statistics(
            self.db,
            date(2026, 12, 15),
        )

        self.assertEqual(
            result["month_start"],
            date(2026, 12, 1),
        )

        self.assertEqual(
            result["month_end"],
            date(2026, 12, 31),
        )

        self.assertEqual(result["total_days"], 31)
        self.assertEqual(result["total_dreams"], 3)
        self.assertEqual(result["total_segments"], 4)
        self.assertEqual(result["total_emotions"], 4)
        self.assertEqual(len(result["days"]), 31)

        self.assertEqual(result["days"][9]["dream_count"], 2)
        self.assertEqual(result["days"][11]["dream_count"], 1)
        self.assertEqual(result["days"][10]["dream_count"], 0)

        self.assertAlmostEqual(
            result["average_intensity"],
            7.0,
        )

    def test_monthly_statistics_leap_year(self):
        """Test February in a leap year."""

        result = get_monthly_dream_statistics(
            self.db,
            date(2024, 2, 15),
        )

        self.assertEqual(result["total_days"], 29)
        self.assertEqual(len(result["days"]), 29)
        self.assertEqual(result["total_dreams"], 0)
        self.assertEqual(result["total_segments"], 0)
        self.assertEqual(result["total_emotions"], 0)
        self.assertIsNone(result["average_intensity"])
        self.assertEqual(result["emotion_distribution"], [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
