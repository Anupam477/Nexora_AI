"""Transactional email delivery service (SMTP with STARTTLS/SSL + local dev fallback)."""

import html
import logging
import smtplib
from email.message import EmailMessage

from fastapi import HTTPException, status
import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)


def _build_otp_html(recipient_name: str, otp_code: str, purpose: str, expire_minutes: int) -> str:
    """Render an enterprise-grade branded verification email body."""
    safe_name = html.escape(recipient_name or "there")
    action_title = "Verify your Nexora AI account" if purpose == "signup" else "Sign in to Nexora AI"
    action_copy = (
        "Use the verification code below to complete your workspace registration."
        if purpose == "signup"
        else "Use this one-time verification code to sign in securely without a password."
    )
    return f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><title>{action_title}</title></head>
<body style="margin:0;padding:24px;background:#f4f7fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:20px;border:1px solid #e2e8f0;overflow:hidden;">
    <tr>
      <td style="padding:24px 28px;background:linear-gradient(135deg,#e9e8f8 0%,#ffffff 60%,#fbe5dc 100%);border-bottom:1px solid #e2e8f0;">
        <div style="font-size:18px;font-weight:700;color:#0f172a;letter-spacing:-0.02em;">
          Nexora <span style="color:#2563eb;">AI</span>
        </div>
        <div style="font-size:11px;font-weight:600;color:#475569;letter-spacing:0.12em;text-transform:uppercase;margin-top:4px;">
          Enterprise RAG Security
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <h1 style="margin:0 0 10px;font-size:20px;font-weight:700;color:#0f172a;">{action_title}</h1>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#334155;">
          Hi {safe_name},<br /><br />{action_copy}
        </p>
        <div style="margin:20px 0;padding:18px 20px;text-align:center;border-radius:14px;background:#f8fafc;border:1px solid #cbd5e1;">
          <div style="font-family:'Courier New',monospace;font-size:32px;font-weight:800;letter-spacing:0.28em;color:#1e3a8a;padding-left:0.28em;">
            {otp_code}
          </div>
        </div>
        <p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:#475569;">
          This code expires in <strong>{expire_minutes} minutes</strong> and can only be used once.
        </p>
        <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
          Security notice: Never share this code with anyone. Nexora AI team members will never ask you for your verification code. If you did not request this email, you can safely ignore it.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>"""


def _deliver_via_brevo(
    recipient_email: str,
    recipient_name: str | None,
    subject: str,
    text_body: str,
    html_body: str,
) -> None:
    """Send OTP over HTTPS (port 443) using Brevo Transactional Email API."""
    settings = get_settings()
    resp = httpx.post(
        "https://api.brevo.com/v3/smtp/email",
        headers={
            "api-key": settings.BREVO_API_KEY.strip(),
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        json={
            "sender": {
                "name": settings.SMTP_FROM_NAME,
                "email": settings.SMTP_FROM_EMAIL,
            },
            "to": [{"email": recipient_email, "name": recipient_name or recipient_email}],
            "subject": subject,
            "htmlContent": html_body,
            "textContent": text_body,
        },
        timeout=15.0,
    )
    resp.raise_for_status()


def _deliver_via_resend(
    recipient_email: str,
    subject: str,
    text_body: str,
    html_body: str,
) -> None:
    """Send OTP over HTTPS (port 443) using Resend REST API."""
    settings = get_settings()
    resp = httpx.post(
        "https://api.resend.com/emails",
        headers={
            "Authorization": f"Bearer {settings.RESEND_API_KEY.strip()}",
            "Content-Type": "application/json",
        },
        json={
            "from": f"{settings.SMTP_FROM_NAME} <{settings.SMTP_FROM_EMAIL}>",
            "to": [recipient_email],
            "subject": subject,
            "html": html_body,
            "text": text_body,
        },
        timeout=15.0,
    )
    resp.raise_for_status()


def _deliver_via_smtp(
    recipient_email: str,
    subject: str,
    text_body: str,
    html_body: str,
) -> None:
    """Send OTP via traditional STARTTLS/SSL SMTP."""
    settings = get_settings()
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_FROM_EMAIL}>"
    msg["To"] = recipient_email
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    if settings.SMTP_USE_SSL:
        with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
            if settings.SMTP_USERNAME and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
        if settings.SMTP_USE_TLS:
            server.starttls()
        if settings.SMTP_USERNAME and settings.SMTP_PASSWORD:
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
        server.send_message(msg)


def deliver_otp_email(
    recipient_email: str,
    recipient_name: str | None,
    otp_code: str,
    purpose: str,
    expire_seconds: int,
) -> tuple[str, str | None]:
    """Send 6-digit OTP via Brevo/Resend HTTPS API or SMTP, or log safely in local dev fallback.

    Returns (delivery_mode, dev_preview_otp).
    """
    settings = get_settings()
    expire_minutes = max(1, round(expire_seconds / 60))

    if not settings.email_delivery_configured:
        if settings.ENVIRONMENT.strip().lower() == "production":
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Email delivery service is not configured on the server.",
            )

        logger.warning(
            "[NEXORA DEV OTP] purpose=%s email=%s code=%s expires_in=%ss",
            purpose,
            recipient_email,
            otp_code,
            expire_seconds,
        )
        print(
            f"\n[NEXORA DEV OTP] purpose={purpose} | email={recipient_email} | code={otp_code} (expires in {expire_minutes}m)\n",
            flush=True,
        )
        preview = otp_code if settings.allow_dev_otp_preview else None
        return "dev_preview", preview

    subject = (
        f"{otp_code} is your Nexora AI verification code"
        if purpose == "signup"
        else f"{otp_code} is your Nexora AI sign-in code"
    )
    text_body = (
        f"Hi {recipient_name or 'there'},\n\n"
        f"Your Nexora AI verification code is: {otp_code}\n"
        f"This code expires in {expire_minutes} minutes and works once.\n\n"
        "If you did not request this code, ignore this email."
    )
    html_body = _build_otp_html(recipient_name or "", otp_code, purpose, expire_minutes)

    try:
        if settings.BREVO_API_KEY.strip():
            _deliver_via_brevo(recipient_email, recipient_name, subject, text_body, html_body)
        elif settings.RESEND_API_KEY.strip():
            _deliver_via_resend(recipient_email, subject, text_body, html_body)
        else:
            _deliver_via_smtp(recipient_email, subject, text_body, html_body)
    except Exception as exc:
        logger.exception("OTP email delivery failed for %s: %s", recipient_email, exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to send verification email right now. Please verify email settings or try again.",
        ) from exc

    return "smtp", None
