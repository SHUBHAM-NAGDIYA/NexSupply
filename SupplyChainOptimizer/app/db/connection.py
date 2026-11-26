
import os

import oracledb
from dotenv import load_dotenv
from sqlalchemy import URL, create_engine, text
from sqlalchemy.orm import sessionmaker

# Load environment variables from project root
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
ENV_FILE = PROJECT_ROOT / ".env"

load_dotenv(dotenv_path=ENV_FILE, override=True)


# Read database configuration
ORACLE_USER = os.getenv("ORACLE_USER")
ORACLE_PASSWORD = os.getenv("ORACLE_PASSWORD")
ORACLE_HOST = os.getenv("ORACLE_HOST", "localhost")
ORACLE_PORT = int(os.getenv("ORACLE_PORT", "1521"))
ORACLE_SERVICE = os.getenv("ORACLE_SERVICE", "FREEPDB1")

if not ORACLE_USER or not ORACLE_PASSWORD:
    raise RuntimeError("Oracle credentials are missing from .env")

# Build Oracle connection URL safely
DATABASE_URL = URL.create(
    drivername="oracle+oracledb",
    username=ORACLE_USER,
    password=ORACLE_PASSWORD,
    host=ORACLE_HOST,
    port=ORACLE_PORT,
    query={"service_name": ORACLE_SERVICE},
)

# Create SQLAlchemy engine
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    echo=False,
)

# Session factory
SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
)


def test_connection():
    """Verify connectivity to Oracle Database."""
    with engine.connect() as connection:
        result = connection.execute(
            text("SELECT SYS_CONTEXT('USERENV', 'SERVICE_NAME') FROM DUAL")
        )
        return result.scalar_one()


if __name__ == "__main__":
    print("Oracle Thin mode:", oracledb.is_thin_mode())
    print("Connected service:", test_connection())
