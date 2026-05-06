/**
 * News Digest Automation — Google Apps Script
 * 
 * Replaces: 2 people waking at 2AM to manually gather news,
 *           copy-paste into sheets, format and email before market open.
 * 
 * Runs: Daily at 4:30 AM IST via time-based trigger
 * Output: Formatted HTML email to analyst distribution list
 * 
 * Sources: Moneycontrol, Economic Times, Business Standard RSS
 */

const DIGEST_CONFIG = {
  RECIPIENTS: ["research@sampadha.com", "analyst1@sampadha.com"],
  RSS_SOURCES: [
    { name: "Moneycontrol", url: "https://www.moneycontrol.com/rss/latestnews.xml" },
    { name: "Economic Times", url: "https://economictimes.indiatimes.com/markets/rss.cms" },
    { name: "Business Standard", url: "https://www.business-standard.com/rss/markets-106.rss" },
    { name: "LiveMint", url: "https://www.livemint.com/rss/markets" },
  ],
  MAX_ARTICLES_PER_SOURCE: 8,
  KEYWORDS: [
    "nse", "bse", "sensex", "nifty", "sebi", "rbi", "rate", "inflation",
    "quarterly", "results", "earnings", "ipo", "fii", "dii", "rupee"
  ],
  LOG_SHEET_ID: PropertiesService.getScriptProperties().getProperty("LOG_SHEET_ID"),
};

// ── Main Function ─────────────────────────────────────────────────────────────

function sendNewsDigest() {
  const startTime = new Date();
  Logger.log("[digest] Starting news fetch at " + startTime.toISOString());

  const allArticles = [];

  DIGEST_CONFIG.RSS_SOURCES.forEach(source => {
    try {
      const articles = fetchRSSSource(source.name, source.url);
      const relevant = articles.filter(a => isMarketRelevant(a.title + " " + a.summary));
      allArticles.push({ source: source.name, articles: relevant.slice(0, DIGEST_CONFIG.MAX_ARTICLES_PER_SOURCE) });
      Logger.log(`[digest] ${source.name}: ${relevant.length} relevant articles`);
    } catch (err) {
      Logger.log(`[digest] ERROR fetching ${source.name}: ${err}`);
    }
  });

  const totalArticles = allArticles.reduce((sum, s) => sum + s.articles.length, 0);

  if (totalArticles === 0) {
    Logger.log("[digest] No articles found — sending alert");
    GmailApp.sendEmail(
      DIGEST_CONFIG.RECIPIENTS[0],
      "[ALERT] News digest failed — no articles fetched",
      "The automated news digest failed to fetch articles. Please check RSS sources."
    );
    return;
  }

  const html = buildDigestHTML(allArticles);
  const subject = `📈 Market Digest — ${Utilities.formatDate(new Date(), "Asia/Kolkata", "dd MMM yyyy")} · ${totalArticles} articles`;

  DIGEST_CONFIG.RECIPIENTS.forEach(email => {
    GmailApp.sendEmail(email, subject, "HTML email — use an HTML-capable client.", {
      htmlBody: html,
      name: "Sampadha Research — Market Digest"
    });
  });

  logDigestRun(startTime, totalArticles, allArticles.length);
  Logger.log(`[digest] Sent to ${DIGEST_CONFIG.RECIPIENTS.length} recipients. ${totalArticles} articles.`);
}

// ── RSS Fetcher ───────────────────────────────────────────────────────────────

function fetchRSSSource(sourceName, url) {
  const response = UrlFetchApp.fetch(url, {
    muteHttpExceptions: true,
    headers: { "User-Agent": "Mozilla/5.0 (compatible; SampadhaBot/1.0)" }
  });

  if (response.getResponseCode() !== 200) {
    throw new Error(`HTTP ${response.getResponseCode()} from ${sourceName}`);
  }

  const xml = XmlService.parse(response.getContentText());
  const root = xml.getRootElement();
  const ns = root.getNamespace();

  const items = root.getChild("channel") ?
    root.getChild("channel").getChildren("item") :
    root.getChildren("entry");

  return items.map(item => ({
    title: getXmlText(item, ["title"]),
    url: getXmlText(item, ["link", "guid"]),
    summary: stripHtml(getXmlText(item, ["description", "summary"]) || "").slice(0, 300),
    pubDate: getXmlText(item, ["pubDate", "published", "updated"]),
  })).filter(a => a.title && a.url);
}

function getXmlText(element, tagNames) {
  for (const tag of tagNames) {
    try {
      const child = element.getChild(tag);
      if (child && child.getText()) return child.getText().trim();
    } catch (e) { }
  }
  return "";
}

function stripHtml(html) {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function isMarketRelevant(text) {
  const lower = text.toLowerCase();
  return DIGEST_CONFIG.KEYWORDS.some(kw => lower.includes(kw));
}

// ── HTML Builder ──────────────────────────────────────────────────────────────

function buildDigestHTML(sourceGroups) {
  const date = Utilities.formatDate(new Date(), "Asia/Kolkata", "EEEE, dd MMMM yyyy");
  const totalArticles = sourceGroups.reduce((sum, s) => sum + s.articles.length, 0);

  let sourceSections = sourceGroups.map(({ source, articles }) => {
    if (articles.length === 0) return "";
    const items = articles.map(a =>
      `<li style="margin-bottom:10px;">
        <a href="${a.url}" style="color:#1a73e8;font-weight:600;text-decoration:none;">${a.title}</a>
        ${a.summary ? `<p style="color:#5f6368;font-size:12px;margin:4px 0 0 0;">${a.summary}...</p>` : ""}
      </li>`
    ).join("");

    return `<div style="margin-bottom:24px;">
      <h3 style="color:#202124;font-size:14px;border-bottom:2px solid #1a73e8;padding-bottom:6px;">${source}</h3>
      <ul style="padding-left:0;list-style:none;">${items}</ul>
    </div>`;
  }).join("");

  return `<!DOCTYPE html>
<html>
<body style="font-family:Arial,sans-serif;max-width:680px;margin:0 auto;color:#202124;">
  <div style="background:#1a73e8;padding:20px 24px;border-radius:8px 8px 0 0;">
    <h1 style="color:white;margin:0;font-size:20px;">📈 Market News Digest</h1>
    <p style="color:#c5d7f5;margin:6px 0 0 0;font-size:13px;">${date} · ${totalArticles} articles · ${sourceGroups.length} sources</p>
  </div>
  <div style="background:white;padding:24px;border:1px solid #e0e0e0;border-top:none;border-radius:0 0 8px 8px;">
    ${sourceSections}
    <hr style="border:none;border-top:1px solid #e0e0e0;margin:24px 0;">
    <p style="color:#9aa0a6;font-size:11px;text-align:center;">
      Automated by Sampadha Research · NSE opens 9:15 AM IST
    </p>
  </div>
</body>
</html>`;
}

// ── Audit Log ─────────────────────────────────────────────────────────────────

function logDigestRun(startTime, totalArticles, sourceCount) {
  try {
    const sheet = SpreadsheetApp.openById(DIGEST_CONFIG.LOG_SHEET_ID)
      .getSheetByName("DigestLog") ||
      SpreadsheetApp.openById(DIGEST_CONFIG.LOG_SHEET_ID).insertSheet("DigestLog");

    const duration = Math.round((new Date() - startTime) / 1000);
    sheet.appendRow([
      Utilities.formatDate(startTime, "Asia/Kolkata", "yyyy-MM-dd HH:mm:ss"),
      totalArticles,
      sourceCount,
      duration + "s",
      "SUCCESS"
    ]);
  } catch (e) {
    Logger.log("[digest] Failed to log run: " + e);
  }
}

/**
 * Setup: Run this once to create the time-based trigger.
 * Runs daily at 4:30 AM IST = 23:00 UTC (previous day)
 */
function createDailyTrigger() {
  // Delete existing triggers first
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === "sendNewsDigest")
    .forEach(t => ScriptApp.deleteTrigger(t));

  ScriptApp.newTrigger("sendNewsDigest")
    .timeBased()
    .atHour(23)   // 11 PM UTC = 4:30 AM IST next day
    .everyDays(1)
    .inTimezone("UTC")
    .create();

  Logger.log("Daily trigger created: 11 PM UTC (4:30 AM IST)");
}
