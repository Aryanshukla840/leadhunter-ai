import os
from pathlib import Path

_db = Path(__file__).resolve().parent.parent / "data" / "test_pytest.db"
_db.unlink(missing_ok=True)

os.environ.setdefault("DATABASE_URL", "sqlite:///./data/test_pytest.db")
os.environ.setdefault("SECRET_KEY", "pytest-secret-key-that-is-long-enough-for-hs256")
os.environ.setdefault("OPENAI_API_KEY", "")
