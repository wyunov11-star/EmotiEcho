from datetime import datetime, timedelta

from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.db.database import engine


def test_sleep_quality(value, should_pass):
    start = datetime(2026, 12, 10, 23, 0)
    end = start + timedelta(hours=8)

    try:
        with engine.begin() as conn:
            conn.execute(
                text(
                    """
                    INSERT INTO sleep_records (
                        sleep_start,
                        sleep_end,
                        sleep_quality,
                        notes
                    )
                    VALUES (
                        :start,
                        :end,
                        :quality,
                        :notes
                    )
                    """
                ),
                {
                    "start": start,
                    "end": end,
                    "quality": value,
                    "notes": "Database constraint test"
                }
            )

        if should_pass:
            print(f"[PASSED] Sleep quality {value} is accepted.")
        else:
            print(f"[FAILED] Sleep quality {value} should be rejected.")

    except IntegrityError:
        if not should_pass:
            print(f"[PASSED] Sleep quality {value} is rejected.")
        else:
            print(f"[FAILED] Sleep quality {value} should be accepted.")


def main():
    test_sleep_quality(0, True)
    test_sleep_quality(10, True)
    test_sleep_quality(5, True)
    test_sleep_quality(None, True)
    test_sleep_quality(-1, False)
    test_sleep_quality(11, False)


if __name__ == "__main__":
    main()