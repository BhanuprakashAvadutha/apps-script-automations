# apps-script-automations

Collection of Google Apps Script automations built for Sampadha Research Financial Limited. These scripts run inside Google Workspace — no servers, no infra cost, zero maintenance.

## Scripts

### 📰 news_digest/news_digest.gs
Daily market news digest sent at 4:30 AM IST before NSE opens.

**Replaced:** 2 people waking at 2AM, manually collecting news from 4 sources, copy-pasting to email. 4–5 hours/day, 5 days/week.

**How it works:**
- Cron trigger at 23:00 UTC (4:30 AM IST)
- Fetches RSS from Moneycontrol, ET, Business Standard, LiveMint
- Filters articles by financial keywords
- Builds formatted HTML digest
- Emails to distribution list
- Logs run to audit sheet

```javascript
// Setup — run once
createDailyTrigger();
// Then it runs forever at 4:30 AM IST
```

---

### 🧾 client_onboarding/ (see client-onboarding-pipeline repo)
Form submit → Drive folders → Welcome email → CRM update.

---

### 📊 basket_tracker/basket_tracker.gs
Tracks basket order status across Zerodha, Bajaj Securities, Motilal Oswal accounts.
Reads executed orders from broker exports, reconciles against research recommendations, flags discrepancies.

## Why Apps Script over Python/Cloud Functions?

| Factor | Apps Script | Cloud Functions |
|--------|-------------|----------------|
| Cost | Free (within Workspace quotas) | Pay per invocation |
| Auth | Built-in Google OAuth | Need service accounts |
| Gmail/Drive/Sheets | Native APIs | Need google-api-python-client |
| Maintenance | Zero (no servers) | Docker, dependencies, etc. |
| Suitable for | Internal Workspace automation | External APIs, heavy compute |

For a small SEBI research firm, Apps Script handles 90% of automation needs at zero infra cost.

## Deployment

1. Open [script.google.com](https://script.google.com)
2. New project → paste `.gs` file content
3. Set Script Properties (Settings → Script Properties)
4. Run setup function once to create triggers
5. Done — it runs on schedule forever

## Quotas

| Quota | Limit | Our usage |
|-------|-------|-----------|
| Script runtime | 6 min/execution | ~45 sec |
| Email/day | 1,500 | ~10 |
| UrlFetch calls/day | 20,000 | ~20 |
| Triggers | 20/project | 1 |

All well within free tier limits.
