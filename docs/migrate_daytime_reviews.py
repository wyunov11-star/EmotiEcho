import sqlite3
import shutil
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
DATABASE_PATH = PROJECT_ROOT / "database" / "emotiecho.db"
BACKUP_PATH = DATABASE_PATH.with_suffix(".db.backup")


def migrate():
    if not DATABASE_PATH.exists():
        raise FileNotFoundError(
            f"Database not found: {DATABASE_PATH}"
        )

    if BACKUP_PATH.exists():
        print(f"Backup already exists: {BACKUP_PATH}")
    else:
        shutil.copy2(DATABASE_PATH, BACKUP_PATH)
        print(f"Database backup created: {BACKUP_PATH}")

    connection = sqlite3.connect(DATABASE_PATH)

    try:
        columns = {
            row[1]
            for row in connection.execute(
                "PRAGMA table_info(daytime_reviews)"
            ).fetchall()
        }

        if "sentiment_score" not in columns:
            print("Migration not required. Column already removed.")
            return

        connection.execute("PRAGMA foreign_keys = OFF")

        connection.execute("""
            CREATE TABLE daytime_reviews_new (
                id INTEGER NOT NULL PRIMARY KEY,
                review_date DATE NOT NULL UNIQUE,
                main_emotion_id INTEGER NOT NULL,
                intensity INTEGER NOT NULL,
                notes VARCHAR(1000),
                CONSTRAINT check_daytime_review_intensity
                    CHECK (intensity >= 0 AND intensity <= 10),
                FOREIGN KEY(main_emotion_id)
                    REFERENCES emotions (id)
            )
        """)

        connection.execute("""
            INSERT INTO daytime_reviews_new (
                id,
                review_date,
                main_emotion_id,
                intensity,
                notes
            )
            SELECT
                id,
                review_date,
                main_emotion_id,
                intensity,
                notes
            FROM daytime_reviews
        """)

        connection.execute("DROP TABLE daytime_reviews")

        connection.execute("""
            ALTER TABLE daytime_reviews_new
            RENAME TO daytime_reviews
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS
            ix_daytime_reviews_id
            ON daytime_reviews (id)
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS
            ix_daytime_reviews_review_date
            ON daytime_reviews (review_date)
        """)

        connection.commit()

        print("Daytime review database migration completed.")

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()


if __name__ == "__main__":
    migrate()