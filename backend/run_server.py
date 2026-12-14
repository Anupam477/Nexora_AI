"""Dual-stack IPv4 + IPv6 Uvicorn server launcher for fast Windows localhost performance."""

import socket
import sys

import uvicorn


def _bind_socket(
    family: socket.AddressFamily,
    host: str,
    port: int,
) -> socket.socket | None:
    """Create and bind an exclusive listener socket; returns None if family is unavailable."""
    sock = socket.socket(family, socket.SOCK_STREAM)
    if sys.platform == "win32" and hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
    elif sys.platform != "win32":
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    if family == socket.AF_INET6 and hasattr(socket, "IPV6_V6ONLY"):
        sock.setsockopt(socket.IPPROTO_IPV6, socket.IPV6_V6ONLY, 1)
    try:
        sock.bind((host, port))
        sock.listen(128)
        return sock
    except OSError:
        sock.close()
        return None


def main() -> None:
    """Start Nexora AI FastAPI server on both 127.0.0.1:8000 and [::1]:8000."""
    sockets = [
        sock
        for sock in (
            _bind_socket(socket.AF_INET, "127.0.0.1", 8000),
            _bind_socket(socket.AF_INET6, "::1", 8000),
        )
        if sock is not None
    ]
    if not sockets:
        raise RuntimeError("Port 8000 is already in use; stop the existing backend process first.")

    config = uvicorn.Config("app.main:app", host="127.0.0.1", port=8000)
    server = uvicorn.Server(config)
    server.run(sockets=sockets)


if __name__ == "__main__":
    main()
