-- DotWellKnown Edge API v2（Workers + D1 + KV）初始表
--
-- 绑定：EDGE_DB -> wellknown-edge（primary_location_hint = APAC）
-- 迁移命令：npx wrangler d1 migrations apply EDGE_DB --remote
--
-- 说明：此库只承接站点自有轻数据（leads / 诊断缓存 / 公开目录），
-- wellknown-agent 的业务后台（Postgres + Redis + 向量库 + docreader）不在这里。

-- 1) leads：与 /api/subscribe 的 subscribers 同构，订阅登记（/api/v2/leads 写入）
CREATE TABLE IF NOT EXISTS leads (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT    NOT NULL,
  domain      TEXT    NOT NULL,
  lang        TEXT    NOT NULL DEFAULT 'en',           -- en | zh
  interval    TEXT    NOT NULL DEFAULT 'weekly',       -- weekly | monthly
  score       INTEGER,
  grade       TEXT,
  status      TEXT    NOT NULL DEFAULT 'pending',      -- pending | active | unsubscribed
  token       TEXT    NOT NULL,                        -- 退订令牌
  ip_country  TEXT,
  source      TEXT,
  created_at  TEXT    NOT NULL,
  updated_at  TEXT    NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_email_domain ON leads (email, domain);
CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_token ON leads (token);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads (status, interval);

-- 2) diagnose_cache：诊断结果缓存（/api/v2/diagnose 写，/api/v2/diagnose-cache 读）
CREATE TABLE IF NOT EXISTS diagnose_cache (
  domain      TEXT    NOT NULL,                        -- 归一化主机名，去 www.
  lang        TEXT    NOT NULL DEFAULT 'en',
  payload     TEXT    NOT NULL,                        -- diagnose() 返回的 JSON
  score       INTEGER,
  grade       TEXT,
  created_at  TEXT    NOT NULL,
  expires_at  TEXT    NOT NULL,
  PRIMARY KEY (domain, lang)
);

CREATE INDEX IF NOT EXISTS idx_diagnose_cache_expires ON diagnose_cache (expires_at);

-- 3) catalog：公开目录（/api/v2/catalog 只读；写入需 EDGE_ADMIN_TOKEN）
CREATE TABLE IF NOT EXISTS catalog (
  id          TEXT PRIMARY KEY,
  kind        TEXT    NOT NULL,                        -- site | agent | agent-card
  name        TEXT    NOT NULL,
  url         TEXT    NOT NULL,
  description TEXT,
  status      TEXT    NOT NULL DEFAULT 'published',    -- published | hidden
  created_at  TEXT    NOT NULL,
  updated_at  TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_catalog_kind_status ON catalog (kind, status);

-- 种子数据：先放三条本站条目，验证读取链路
INSERT OR IGNORE INTO catalog (id, kind, name, url, description, status, created_at, updated_at) VALUES
  ('dotwellknown', 'site', 'DotWellKnown', 'https://dotwellknown.io', 'Agent discoverability diagnostics, reports and x402/A2A discovery endpoints.', 'published', '2026-12-29T00:00:00.000Z', '2026-12-29T00:00:00.000Z'),
  ('wellknown-agent', 'agent', 'WellKnown Agent', 'https://dotwellknown.io/agent/', 'WellKnown Agent entry (same-origin mount of ai.boraydata.com/agent/).', 'published', '2026-12-29T00:00:00.000Z', '2026-12-29T00:00:00.000Z'),
  ('wellknown-agent-card', 'agent-card', 'WellKnown Agent Card', 'https://dotwellknown.io/agent/.well-known/agent-card.json', 'WellKnown Agent discovery card.', 'published', '2026-12-29T00:00:00.000Z', '2026-12-29T00:00:00.000Z');