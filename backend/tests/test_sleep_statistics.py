
import unittest
from datetime import date, datetime

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
import app.models
from app.models.sleep_record import SleepRecord
from app.services.sleep_statistics import (
    calculate_sleep_duration,
    get_daily_sleep_statistics,
    get_weekly_sleep_statistics,
    get_monthly_sleep_statistics,
)


class SleepStatisticsTests(unittest.TestCase):
    """Tests for sleep statistics services."""

    def setUp(self):
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )

        Base.metadata.create_all(bind=self.engine)

        TestingSessionLocal = sessionmaker(
            bind=self.engine,
            autoflush=False,
            autocommit=False,
        )

        self.db = TestingSessionLocal()

    def tearDown(self):
        self.db.close()
        Base.metadata.drop_all(bind=self.engine)
        self.engine.dispose()

    def add_sleep_record(
        self,
        sleep_start,
        sleep_end,
        sleep_quality=None,
    ):
        record = SleepRecord(
            sleep_start=sleep_start,
            sleep_end=sleep_end,
            sleep_quality=sleep_quality,
        )

        self.db.add(record)
        self.db.commit()
        self.db.refresh(record)

        return record

    def test_sleep_duration(self):
        """Test sleep duration calculation."""

        record = SleepRecord(
            sleep_start=datetime(2026, 12, 9, 23, 30),
            sleep_end=datetime(2026, 12, 10, 7, 30),
            sleep_quality=8,
        )

        self.assertEqual(
            calculate_sleep_duration(record),
            8.0,
        )

    def test_daily_statistics_with_sleep_record(self):
        """Test daily statistics using wake-up date."""

        self.add_sleep_record(
            datetime(2026, 12, 9, 23, 30),
            datetime(2026, 12, 10, 7, 30),
            8,
        )

        result = get_daily_sleep_statistics(
            self.db,
            date(2026, 12, 10),
        )

        self.assertEqual(result["record_count"], 1)
        self.assertEqual(result["total_sleep_duration"], 8.0)
        self.assertEqual(result["average_sleep_duration"], 8.0)
        self.assertEqual(result["average_sleep_quality"], 8.0)

    def test_daily_statistics_without_data(self):
        """Test daily statistics without sleep records."""

        result = get_daily_sleep_statistics(
            self.db,
            date(2026, 12, 11),
        )

        self.assertEqual(result["record_count"], 0)
        self.assertIsNone(result["total_sleep_duration"])
        self.assertIsNone(result["average_sleep_duration"])
        self.assertIsNone(result["average_sleep_quality"])

    def test_daily_statistics_with_multiple_records(self):
        """Test daily statistics with multiple sleep records."""

        self.add_sleep_record(
            datetime(2026, 12, 9, 22, 0),
            datetime(2026, 12, 10, 6, 0),
            8,
        )

        self.add_sleep_record(
            datetime(2026, 12, 10, 13, 0),
            datetime(2026, 12, 10, 15, 0),
            6,
        )

        result = get_daily_sleep_statistics(
            self.db,
            date(2026, 12, 10),
        )

        self.assertEqual(result["record_count"], 2)
        self.assertEqual(result["total_sleep_duration"], 10.0)
        self.assertEqual(result["average_sleep_duration"], 5.0)
        self.assertEqual(result["average_sleep_quality"], 7.0)

    def test_daily_statistics_with_missing_quality(self):
        """Test that missing sleep quality is excluded."""

        self.add_sleep_record(
            datetime(2026, 12, 9, 23, 0),
            datetime(2026, 12, 10, 7, 0),
            None,
        )

        result = get_daily_sleep_statistics(
            self.db,
            date(2026, 12, 10),
        )

        self.assertEqual(result["record_count"], 1)
        self.assertEqual(result["average_sleep_duration"], 8.0)
        self.assertIsNone(result["average_sleep_quality"])

    def test_weekly_statistics(self):
        """Test weekly sleep statistics."""

        self.add_sleep_record(
            datetime(2026, 12, 9, 23, 0),
            datetime(2026, 12, 10, 7, 0),
            8,
        )

        result = get_weekly_sleep_statistics(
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
        self.assertEqual(result["valid_sleep_days"], 1)
        self.assertEqual(
            result["weekly_average_sleep_duration"],
            8.0,
        )
        self.assertEqual(
            result["weekly_average_sleep_quality"],
            8.0,
        )
        self.assertEqual(len(result["days"]), 7)

    def test_weekly_statistics_across_year(self):
        """Test weekly statistics across year boundary."""

        result = get_weekly_sleep_statistics(
            self.db,
            date(2027, 1, 1),
        )

        self.assertEqual(
            result["week_start"],
            date(2026, 12, 27),
        )
        self.assertEqual(
            result["week_end"],
            date(2027, 1, 2),
        )
        self.assertEqual(len(result["days"]), 7)

    def test_monthly_statistics(self):
        """Test monthly sleep statistics."""

        self.add_sleep_record(
            datetime(2026, 12, 9, 23, 0),
            datetime(2026, 12, 10, 7, 0),
            8,
        )

        self.add_sleep_record(
            datetime(2026, 12, 15, 23, 0),
            datetime(2026, 12, 16, 7, 0),
            None,
        )

        result = get_monthly_sleep_statistics(
            self.db,
            date(2026, 12, 16),
        )

        self.assertEqual(result["total_days"], 31)
        self.assertEqual(result["valid_sleep_days"], 2)
        self.assertEqual(
            result["monthly_average_sleep_duration"],
            8.0,
        )
        self.assertEqual(
            result["monthly_average_sleep_quality"],
            8.0,
        )
        self.assertEqual(len(result["days"]), 31)

    def test_monthly_statistics_leap_year(self):
        """Test monthly statistics for leap year February."""

        result = get_monthly_sleep_statistics(
            self.db,
            date(2024, 2, 15),
        )

        self.assertEqual(result["total_days"], 29)
        self.assertEqual(result["valid_sleep_days"], 0)
        self.assertIsNone(
            result["monthly_average_sleep_duration"]
        )
        self.assertIsNone(
            result["monthly_average_sleep_quality"]
        )
        self.assertEqual(len(result["days"]), 29)


if __name__ == "__main__":
    unittest.main(verbosity=2)
