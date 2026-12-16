from sqlalchemy import text

from backend.app.db.database import engine


with engine.begin() as conn:
    # Create a temporary table with the updated constraints
    conn.execute(
        text(
            """
            CREATE TABLE sleep_records_new (
                id INTEGER NOT NULL PRIMARY KEY,
                sleep_start DATETIME NOT NULL,
                sleep_end DATETIME NOT NULL,
                sleep_quality INTEGER,
                notes TEXT,
                CONSTRAINT check_sleep_time_order
                    CHECK (sleep_end > sleep_start),
                CONSTRAINT check_sleep_quality_range
                    CHECK (
                        sleep_quality IS NULL
                        OR (sleep_quality >= 0 AND sleep_quality <= 10)
                    )
            )
            """
        )
    )

    # Copy existing records
    conn.execute(
        text(
            """
            INSERT INTO sleep_records_new (
                id,
                sleep_start,
                sleep_end,
                sleep_quality,
                notes
            )
            SELECT
                id,
                sleep_start,
                sleep_end,
                sleep_quality,
                notes
            FROM sleep_records
            """
        )
    )

    # Replace the old table
    conn.execute(text("DROP TABLE sleep_records"))
    conn.execute(
        text("ALTER TABLE sleep_records_new RENAME TO sleep_records")
    )

print("Sleep records table updated successfully.")
