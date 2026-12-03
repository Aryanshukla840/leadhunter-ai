from __future__ import annotations

import pytest

from app.security import csv_safe, normalize_phone, whatsapp_url
from app.url_safety import UnsafeURLError, is_social_or_directory, validate_url


@pytest.mark.parametrize(
    "url",
    [
        "http://localhost/admin",
        "http://127.0.0.1/",
        "http://10.0.0.5/",
        "http://192.168.1.1/",
        "http://169.254.169.254/latest/meta-data/",
        "http://[::1]/",
        "http://metadata.google.internal/",
        "file:///etc/passwd",
        "http://user:pass@example.com/",
    ],
)
def test_ssrf_blocks_unsafe_urls(url):
    with pytest.raises(UnsafeURLError):
        validate_url(url)


def test_social_detection():
    assert is_social_or_directory("https://facebook.com/business")
    assert is_social_or_directory("https://wa.me/123")
    assert not is_social_or_directory("https://brightsmile.example.com")


def test_phone_and_whatsapp():
    assert normalize_phone("+1 (619) 555-0100", "US") == "+16195550100"
    assert normalize_phone("0619555010", "US") is None
    url = whatsapp_url("+16195550100", "Hello there")
    assert url.startswith("https://wa.me/16195550100?text=")


def test_csv_injection():
    assert csv_safe("=cmd|' /C calc'!A0").startswith("'")
    assert csv_safe("normal") == "normal"
