"""SSRF protection and safe outbound URL handling.

Every hop (including redirects) is validated: scheme, credentials, hostname,
and *all* resolved IP addresses. Private, loopback, link-local, reserved,
multicast, unspecified and cloud-metadata addresses are rejected.
"""

from __future__ import annotations

import ipaddress
import socket
from dataclasses import dataclass
from urllib.parse import urljoin, urlparse

BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "metadata",
    "metadata.google.internal",
    "metadata.google.internal.",
    "instance-data",
}

# Well-known cloud metadata addresses and networks.
BLOCKED_NETWORKS = [
    ipaddress.ip_network("169.254.169.254/32"),
    ipaddress.ip_network("169.254.170.2/32"),
    ipaddress.ip_network("100.100.100.200/32"),
    ipaddress.ip_network("fd00:ec2::254/128"),
]

SOCIAL_AND_DIRECTORY_DOMAINS = {
    "facebook.com",
    "fb.com",
    "instagram.com",
    "twitter.com",
    "x.com",
    "linkedin.com",
    "tiktok.com",
    "wa.me",
    "whatsapp.com",
    "linktr.ee",
    "linktree.com",
    "beacons.ai",
    "yelp.com",
    "tripadvisor.com",
    "booking.com",
    "airbnb.com",
    "google.com",
    "goo.gl",
    "maps.app.goo.gl",
    "business.site",
    "sites.google.com",
    "wixsite.com",
    "wordpress.com",
    "blogspot.com",
    "weebly.com",
    "shopify.com",
    "etsy.com",
    "amazon.com",
    "ebay.com",
    "yellowpages.com",
    "justdial.com",
    "foursquare.com",
    "pinterest.com",
    "youtube.com",
    "telegram.me",
    "t.me",
}


class UnsafeURLError(ValueError):
    pass


@dataclass
class ValidatedURL:
    url: str
    hostname: str
    port: int
    scheme: str


def _is_blocked_ip(ip: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    if (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    ):
        return True
    for network in BLOCKED_NETWORKS:
        if ip.version == network.version and ip in network:
            return True
    return False


def validate_url(url: str) -> ValidatedURL:
    url = (url or "").strip()
    if not url:
        raise UnsafeURLError("Empty URL")
    if "://" not in url:
        url = "https://" + url
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"}:
        raise UnsafeURLError("Only http and https URLs are allowed")
    if parsed.username or parsed.password:
        raise UnsafeURLError("URLs with embedded credentials are not allowed")
    hostname = (parsed.hostname or "").strip().lower().rstrip(".")
    if not hostname:
        raise UnsafeURLError("Missing hostname")
    if hostname in BLOCKED_HOSTNAMES or hostname.endswith(".local") or hostname.endswith(".internal"):
        raise UnsafeURLError("Hostname is not allowed")

    # Literal IP?
    try:
        literal = ipaddress.ip_address(hostname)
    except ValueError:
        literal = None
    if literal is not None:
        if _is_blocked_ip(literal):
            raise UnsafeURLError("Private or reserved addresses are not allowed")
    else:
        try:
            infos = socket.getaddrinfo(hostname, parsed.port or (443 if parsed.scheme == "https" else 80))
        except socket.gaierror as exc:
            raise UnsafeURLError(f"Could not resolve hostname: {exc}") from exc
        if not infos:
            raise UnsafeURLError("Hostname did not resolve")
        for info in infos:
            addr = info[4][0]
            try:
                ip = ipaddress.ip_address(addr.split("%")[0])
            except ValueError:
                raise UnsafeURLError("Could not validate resolved address")
            if _is_blocked_ip(ip):
                raise UnsafeURLError("Hostname resolves to a private or reserved address")

    port = parsed.port or (443 if parsed.scheme == "https" else 80)
    if port not in {80, 443, 8080, 8443}:
        raise UnsafeURLError("Port is not allowed for website verification")
    return ValidatedURL(url=url, hostname=hostname, port=port, scheme=parsed.scheme)


def is_social_or_directory(url: str | None) -> bool:
    if not url:
        return False
    host = (urlparse(url).hostname or "").lower().rstrip(".")
    return any(host == d or host.endswith("." + d) for d in SOCIAL_AND_DIRECTORY_DOMAINS)


def same_or_subdomain(url: str, allowed_host: str) -> bool:
    host = (urlparse(url).hostname or "").lower().rstrip(".")
    allowed = allowed_host.lower().rstrip(".")
    return host == allowed or host.endswith("." + allowed)


def safe_redirect_target(current_url: str, location: str) -> str:
    return urljoin(current_url, location)
