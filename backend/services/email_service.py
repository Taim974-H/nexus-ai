"""
Email Service — Handles sending and receiving emails for the AI Chief Agent.
Supports:
  - Sending decision notifications to CEO
  - Receiving stat requests from CEO
  - Detecting missing information and requesting it
  - Structured stat report formatting

Configure via environment variables:
  EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASSWORD
  CEO_EMAIL (recipient for decision notifications)
  IMAP_HOST, IMAP_PORT (for receiving emails)
"""
import os
import smtplib
import imaplib
import email as email_lib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session


class EmailService:
    """Handles all email communication for the AI Chief Agent."""

    def __init__(self, db: Session):
        self.db = db
        self.smtp_host = os.getenv("EMAIL_HOST", "smtp.gmail.com")
        self.smtp_port = int(os.getenv("EMAIL_PORT", "587"))
        self.smtp_user = os.getenv("EMAIL_USER", "")
        self.smtp_password = os.getenv("EMAIL_PASSWORD", "")
        self.ceo_email = os.getenv("CEO_EMAIL", "ceo@company.com")
        self.imap_host = os.getenv("IMAP_HOST", "imap.gmail.com")
        self.imap_port = int(os.getenv("IMAP_PORT", "993"))
        self.from_addr = os.getenv("EMAIL_FROM", "nexusai-chief@company.com")

    def is_configured(self) -> bool:
        """Check if email is properly configured."""
        return bool(self.smtp_user and self.smtp_password)

    def _log_email(self, direction: str, from_addr: str, to_addr: str,
                   subject: str, body: str, status: str = "sent",
                   decision_id: int = None, missing_fields: list = None,
                   stat_type: str = None):
        """Log email to database."""
        from database.db import EmailLog
        log = EmailLog(
            direction=direction, from_addr=from_addr, to_addr=to_addr,
            subject=subject, body=body, status=status,
            related_decision_id=decision_id,
            missing_fields=missing_fields or [],
            stat_request_type=stat_type
        )
        self.db.add(log)
        self.db.commit()
        return log

    def send_email(self, to: str, subject: str, body: str, html: bool = True) -> bool:
        """Send an email via SMTP."""
        if not self.is_configured():
            # Log it anyway for demo purposes
            self._log_email("outbound", self.from_addr, to, subject, body, "simulated")
            print(f"  [Email Simulated] To: {to}, Subject: {subject}")
            return True

        try:
            msg = MIMEMultipart("alternative")
            msg["Subject"] = subject
            msg["From"] = self.from_addr
            msg["To"] = to

            if html:
                msg.attach(MIMEText(body, "html"))
            else:
                msg.attach(MIMEText(body, "plain"))

            with smtplib.SMTP(self.smtp_host, self.smtp_port) as server:
                server.starttls()
                server.login(self.smtp_user, self.smtp_password)
                server.sendmail(self.from_addr, to, msg.as_string())

            self._log_email("outbound", self.from_addr, to, subject, body, "sent")
            return True
        except Exception as e:
            print(f"  [Email Error] {e}")
            self._log_email("outbound", self.from_addr, to, subject, body, "failed")
            return False

    def notify_ceo_decision(self, decision: Dict[str, Any]) -> bool:
        """Send an email to the CEO about a major decision."""
        severity_emoji = {"low": "📋", "medium": "📊", "high": "⚠️", "critical": "🚨"}
        severity_color = {"low": "#10b981", "medium": "#f59e0b", "high": "#f97316", "critical": "#ef4444"}

        emoji = severity_emoji.get(decision.get("severity", "medium"), "📊")
        color = severity_color.get(decision.get("severity", "medium"), "#f59e0b")

        subject = f"{emoji} NexusAI Chief Decision: {decision.get('title', 'Decision Pending')}"

        approval_block = (
            '<div style="background: #fef3c7; border: 1px solid #f59e0b; border-radius: 8px; padding: 16px; margin-bottom: 16px;"><strong>⚡ Action Required:</strong> Please reply to this email with APPROVE or REJECT to proceed.</div>'
            if decision.get('requires_ceo_approval')
            else '<div style="background: #dcfce7; border: 1px solid #10b981; border-radius: 8px; padding: 16px; margin-bottom: 16px;"><strong>✅ Auto-executed:</strong> This decision was within the AI Chief&#39;s authority and has been implemented.</div>'
        )
        status_text = decision.get('status', 'pending').replace('_', ' ').title()
        approval_text = 'Yes — Your action needed' if decision.get('requires_ceo_approval') else 'No — Auto-executed'
        report_time = datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')

        body = f"""
        <html>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color: white; padding: 24px; border-radius: 12px; margin-bottom: 20px;">
                <h1 style="margin: 0; font-size: 20px;">{emoji} AI Chief Decision Report</h1>
                <p style="margin: 8px 0 0; opacity: 0.8; font-size: 14px;">NexusAI Autonomous Decision System</p>
            </div>

            <div style="border: 2px solid {color}; border-radius: 12px; padding: 20px; margin-bottom: 16px;">
                <h2 style="margin: 0 0 12px; color: #0f172a; font-size: 18px;">{decision.get('title', 'Untitled Decision')}</h2>
                <p style="color: #475569; margin: 0 0 16px; line-height: 1.6;">{decision.get('description', '')}</p>

                <table style="width: 100%; border-collapse: collapse;">
                    <tr><td style="padding: 8px 0; color: #64748b; font-size: 13px;">Category</td><td style="padding: 8px 0; font-weight: 600;">{decision.get('category', 'operational').title()}</td></tr>
                    <tr><td style="padding: 8px 0; color: #64748b; font-size: 13px;">Severity</td><td style="padding: 8px 0;"><span style="background: {color}; color: white; padding: 2px 10px; border-radius: 12px; font-size: 12px; font-weight: 600;">{decision.get('severity', 'medium').upper()}</span></td></tr>
                    <tr><td style="padding: 8px 0; color: #64748b; font-size: 13px;">Status</td><td style="padding: 8px 0; font-weight: 600;">{status_text}</td></tr>
                    <tr><td style="padding: 8px 0; color: #64748b; font-size: 13px;">Requires Approval</td><td style="padding: 8px 0; font-weight: 600;">{approval_text}</td></tr>
                </table>
            </div>

            {approval_block}

            <div style="color: #94a3b8; font-size: 12px; text-align: center; margin-top: 24px;">
                <p>Sent by NexusAI Chief Agent | {report_time}</p>
                <p>Reply to this email to interact with the AI Chief</p>
            </div>
        </body>
        </html>
        """

        success = self.send_email(self.ceo_email, subject, body)
        self._log_email("outbound", self.from_addr, self.ceo_email, subject,
                       decision.get('description', ''), "sent" if success else "failed",
                       decision_id=decision.get('id'))
        return success

    def format_stat_report(self, stats: Dict[str, Any], request_type: str = "overview") -> str:
        """Format organizational stats into a structured email report."""
        now = datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC")

        if request_type == "overview":
            return f"""
            <html>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="background: linear-gradient(135deg, #059669 0%, #10b981 100%); color: white; padding: 24px; border-radius: 12px; margin-bottom: 20px;">
                    <h1 style="margin: 0; font-size: 20px;">📊 Organization Stats Report</h1>
                    <p style="margin: 8px 0 0; opacity: 0.8; font-size: 14px;">Generated: {now}</p>
                </div>

                <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
                    <tr style="background: #f8fafc;"><td style="padding: 12px; border: 1px solid #e2e8f0; font-weight: 600;">👥 Total People</td><td style="padding: 12px; border: 1px solid #e2e8f0; text-align: right; font-size: 18px; font-weight: 700;">{stats.get('total_people', 'N/A')}</td></tr>
                    <tr><td style="padding: 12px; border: 1px solid #e2e8f0; font-weight: 600;">📨 Total Messages</td><td style="padding: 12px; border: 1px solid #e2e8f0; text-align: right; font-size: 18px; font-weight: 700;">{stats.get('total_messages', 'N/A')}</td></tr>
                    <tr style="background: #f8fafc;"><td style="padding: 12px; border: 1px solid #e2e8f0; font-weight: 600;">📚 Knowledge Items</td><td style="padding: 12px; border: 1px solid #e2e8f0; text-align: right; font-size: 18px; font-weight: 700;">{stats.get('total_knowledge', 'N/A')}</td></tr>
                    <tr><td style="padding: 12px; border: 1px solid #e2e8f0; font-weight: 600;">🎯 Decisions Made</td><td style="padding: 12px; border: 1px solid #e2e8f0; text-align: right; font-size: 18px; font-weight: 700;">{stats.get('total_decisions', 'N/A')}</td></tr>
                    <tr style="background: #f8fafc;"><td style="padding: 12px; border: 1px solid #e2e8f0; font-weight: 600;">⚠️ Open Conflicts</td><td style="padding: 12px; border: 1px solid #e2e8f0; text-align: right; font-size: 18px; font-weight: 700; color: {'#ef4444' if stats.get('open_conflicts', 0) > 0 else '#10b981'}">{stats.get('open_conflicts', 'N/A')}</td></tr>
                    <tr><td style="padding: 12px; border: 1px solid #e2e8f0; font-weight: 600;">🤖 AI Actions Taken</td><td style="padding: 12px; border: 1px solid #e2e8f0; text-align: right; font-size: 18px; font-weight: 700;">{stats.get('total_ai_actions', 'N/A')}</td></tr>
                </table>

                <h3 style="color: #0f172a; font-size: 16px;">📡 Channel Distribution</h3>
                <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
                    {''.join(f'<tr><td style="padding: 8px; border: 1px solid #e2e8f0;">{ch}</td><td style="padding: 8px; border: 1px solid #e2e8f0; text-align: right; font-weight: 600;">{cnt}</td></tr>' for ch, cnt in stats.get('channel_distribution', {}).items())}
                </table>

                <h3 style="color: #0f172a; font-size: 16px;">🏢 Team Activity</h3>
                <table style="width: 100%; border-collapse: collapse;">
                    {''.join(f'<tr><td style="padding: 8px; border: 1px solid #e2e8f0;"><span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: {t.get("color", "#ccc")}; margin-right: 8px;"></span>{t["team"]}</td><td style="padding: 8px; border: 1px solid #e2e8f0; text-align: right; font-weight: 600;">{t["messages"]} msgs</td></tr>' for t in stats.get('team_activity', []))}
                </table>

                <div style="color: #94a3b8; font-size: 12px; text-align: center; margin-top: 24px;">
                    <p>NexusAI Chief Agent — Automated Report | {now}</p>
                </div>
            </body>
            </html>
            """

        elif request_type == "team":
            team_name = stats.get("team_name", "Unknown")
            return f"""
            <html>
            <body style="font-family: -apple-system, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <h1>📊 Team Report: {team_name}</h1>
                <p>Generated: {now}</p>
                <table style="width: 100%; border-collapse: collapse;">
                    <tr><td style="padding: 8px; border: 1px solid #e2e8f0; font-weight: 600;">Members</td><td style="padding: 8px; border: 1px solid #e2e8f0;">{stats.get('member_count', 'N/A')}</td></tr>
                    <tr><td style="padding: 8px; border: 1px solid #e2e8f0; font-weight: 600;">Messages Sent</td><td style="padding: 8px; border: 1px solid #e2e8f0;">{stats.get('messages_sent', 'N/A')}</td></tr>
                    <tr><td style="padding: 8px; border: 1px solid #e2e8f0; font-weight: 600;">Knowledge Created</td><td style="padding: 8px; border: 1px solid #e2e8f0;">{stats.get('knowledge_created', 'N/A')}</td></tr>
                    <tr><td style="padding: 8px; border: 1px solid #e2e8f0; font-weight: 600;">Active Conflicts</td><td style="padding: 8px; border: 1px solid #e2e8f0;">{stats.get('active_conflicts', 'N/A')}</td></tr>
                </table>
            </body>
            </html>
            """
        else:
            return f"<html><body><h1>Report: {request_type}</h1><pre>{stats}</pre></body></html>"

    def send_stat_report(self, to: str, stats: Dict[str, Any], request_type: str = "overview") -> bool:
        """Send a formatted stat report via email."""
        subject_map = {
            "overview": "📊 NexusAI: Organization Overview Report",
            "team": f"📊 NexusAI: Team Report — {stats.get('team_name', '')}",
            "financial": "📊 NexusAI: Financial Overview",
            "custom": "📊 NexusAI: Custom Report",
        }
        subject = subject_map.get(request_type, "📊 NexusAI: Stats Report")
        body = self.format_stat_report(stats, request_type)
        success = self.send_email(to, subject, body)
        self._log_email("outbound", self.from_addr, to, subject,
                       f"Stats report ({request_type})", "sent" if success else "failed",
                       stat_type=request_type)
        return success

    def send_missing_info_request(self, to: str, missing_fields: List[str],
                                  original_request: str) -> bool:
        """Send an email asking the CEO for missing information."""
        fields_html = "".join(f"<li style='margin-bottom: 8px;'><strong>{f}</strong></li>"
                             for f in missing_fields)

        subject = "❓ NexusAI: Additional Information Required"
        body = f"""
        <html>
        <body style="font-family: -apple-system, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background: #fef3c7; border: 2px solid #f59e0b; border-radius: 12px; padding: 24px; margin-bottom: 20px;">
                <h1 style="margin: 0; font-size: 20px; color: #92400e;">❓ Missing Information</h1>
                <p style="margin: 8px 0 0; color: #78350f;">I need additional details to complete your request.</p>
            </div>

            <div style="margin-bottom: 20px;">
                <h3 style="color: #0f172a;">Your Request:</h3>
                <p style="background: #f1f5f9; padding: 12px; border-radius: 8px; color: #475569;">{original_request}</p>
            </div>

            <div style="margin-bottom: 20px;">
                <h3 style="color: #0f172a;">Missing Fields:</h3>
                <ul style="color: #dc2626; padding-left: 20px;">
                    {fields_html}
                </ul>
            </div>

            <div style="background: #dbeafe; border: 1px solid #3b82f6; border-radius: 8px; padding: 16px;">
                <strong>📝 Please reply with the missing information, and I'll generate the complete report for you.</strong>
            </div>

            <div style="color: #94a3b8; font-size: 12px; text-align: center; margin-top: 24px;">
                <p>NexusAI Chief Agent | {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}</p>
            </div>
        </body>
        </html>
        """

        success = self.send_email(to, subject, body)
        self._log_email("outbound", self.from_addr, to, subject,
                       f"Missing fields: {', '.join(missing_fields)}",
                       "awaiting_info", missing_fields=missing_fields)
        return success

    def parse_incoming_email(self, raw_email: str) -> Dict[str, Any]:
        """Parse an incoming email and determine what the CEO is requesting."""
        content_lower = raw_email.lower()

        # Detect request type
        if any(kw in content_lower for kw in ["stats", "overview", "status", "report", "numbers", "metrics", "dashboard"]):
            request_type = "overview"
        elif any(kw in content_lower for kw in ["team", "department", "group"]):
            request_type = "team"
        elif any(kw in content_lower for kw in ["finance", "budget", "revenue", "cost", "spending", "money"]):
            request_type = "financial"
        elif any(kw in content_lower for kw in ["approve", "yes", "go ahead", "confirmed", "accepted"]):
            request_type = "approval"
        elif any(kw in content_lower for kw in ["reject", "no", "stop", "cancel", "denied"]):
            request_type = "rejection"
        else:
            request_type = "custom"

        # Check for required fields based on type
        missing_fields = []
        if request_type == "team":
            # Need to know which team
            team_mentioned = False
            from database.db import Team
            teams = self.db.query(Team).all()
            for team in teams:
                if team.name.lower() in content_lower:
                    team_mentioned = True
                    break
            if not team_mentioned:
                missing_fields.append("Team name (which team do you want the report for?)")

        if request_type == "financial":
            if not any(kw in content_lower for kw in ["q1", "q2", "q3", "q4", "monthly", "weekly", "yearly", "annual", "this month", "this quarter"]):
                missing_fields.append("Time period (e.g., 'Q1', 'this month', 'yearly')")

        return {
            "request_type": request_type,
            "content": raw_email,
            "missing_fields": missing_fields,
            "has_all_info": len(missing_fields) == 0,
        }

    def check_inbox(self) -> List[Dict[str, Any]]:
        """Check IMAP inbox for new CEO emails (when configured)."""
        if not self.is_configured():
            return []

        try:
            mail = imaplib.IMAP4_SSL(self.imap_host, self.imap_port)
            mail.login(self.smtp_user, self.smtp_password)
            mail.select("inbox")

            _, data = mail.search(None, "UNSEEN")
            emails = []

            for num in data[0].split():
                _, msg_data = mail.fetch(num, "(RFC822)")
                msg = email_lib.message_from_bytes(msg_data[0][1])

                body = ""
                if msg.is_multipart():
                    for part in msg.walk():
                        if part.get_content_type() == "text/plain":
                            body = part.get_payload(decode=True).decode()
                            break
                else:
                    body = msg.get_payload(decode=True).decode()

                parsed = self.parse_incoming_email(body)
                parsed["from"] = msg["From"]
                parsed["subject"] = msg["Subject"]
                parsed["date"] = msg["Date"]
                emails.append(parsed)

                self._log_email("inbound", msg["From"], self.from_addr,
                              msg["Subject"], body, "received")

            mail.logout()
            return emails
        except Exception as e:
            print(f"  [IMAP Error] {e}")
            return []

    def simulate_ceo_email(self, content: str, from_addr: str = None) -> Dict[str, Any]:
        """
        Simulate receiving an email from the CEO (for demo/testing).
        This allows the system to work without actual email infrastructure.
        """
        from_addr = from_addr or self.ceo_email
        parsed = self.parse_incoming_email(content)
        parsed["from"] = from_addr
        parsed["subject"] = f"Re: Stats Request"

        self._log_email("inbound", from_addr, self.from_addr,
                       parsed["subject"], content, "received")

        return parsed
