from datetime import UTC, datetime
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings
from sqlalchemy import BigInteger, ForeignKey, create_engine
from sqlalchemy.dialects.mysql import DATETIME
from sqlalchemy.orm import DeclarativeBase, Session, mapped_column

root = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    database_url: str
    secret_key: str = Field(min_length=32)
    app_env: str = "development"
    cors_origins: str = "http://localhost:5173"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7
    smtp_host: str = ""
    google_client_id: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "orders@example.org"
    smtp_tls: bool = True
    model_config = {"env_file": root / ".env", "extra": "ignore"}


settings = Settings()
engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    isolation_level="READ COMMITTED",
    hide_parameters=True,
)


def now():
    return datetime.now(UTC).replace(tzinfo=None)


class AuditMixin:
    created_at = mapped_column(DATETIME(fsp=6), default=now, nullable=False)
    created_by = mapped_column(BigInteger, ForeignKey("users.id", ondelete="RESTRICT"))
    updated_at = mapped_column(DATETIME(fsp=6))
    updated_by = mapped_column(BigInteger, ForeignKey("users.id", ondelete="RESTRICT"))

    def change(self, actor, **fields):
        self.updated_at, self.updated_by = now(), actor
        for key, value in fields.items():
            setattr(self, key, value)


class Base(AuditMixin, DeclarativeBase):
    pass


def database():
    with Session(engine, expire_on_commit=False) as db, db.begin():
        yield db
