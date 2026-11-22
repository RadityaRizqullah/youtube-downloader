from pathlib import Path
from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker

# ponytail: simple SQLite file in current dir; configurable via env or settings in later ticket
DB_PATH = Path("./youtube_downloader.db")
DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    Base.metadata.create_all(bind=engine)
    # ponytail: lightweight column migration for sqlite; upgrade to alembic when schema changes proliferate
    with engine.connect() as conn:
        for col, col_type, default_val in [
            ("default_audio_format", "VARCHAR", "'mp3'"),
            ("default_audio_quality", "VARCHAR", "'best'"),
            ("cookies_from_browser", "VARCHAR", "NULL"),
            ("cookies_file", "TEXT", "NULL"),
            ("max_livestream_duration_s", "INTEGER", "14400"),
            ("max_livestream_concurrency", "INTEGER", "1"),
        ]:
            try:
                conn.execute(text(f"ALTER TABLE settings ADD COLUMN {col} {col_type} DEFAULT {default_val}"))
                conn.commit()
            except Exception:
                pass
        for col, col_type, default_val in [
            ("start_time_s", "INTEGER", "NULL"),
            ("end_time_s", "INTEGER", "NULL"),
            ("is_livestream", "BOOLEAN", "0"),
            ("max_duration_s", "INTEGER", "NULL"),
        ]:
            try:
                conn.execute(text(f"ALTER TABLE download_jobs ADD COLUMN {col} {col_type} DEFAULT {default_val}"))
                conn.commit()
            except Exception:
                pass
