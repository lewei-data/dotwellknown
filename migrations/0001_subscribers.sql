-- DotWellKnown — 定期检测报告订阅登记
--
-- 一个 (email, domain) 组合只留一行：重复登记视为“更新偏好并重新激活”，
-- 这样同一个邮箱换季度、换域名都不产生重复记录。
--
-- 这里的表只负责“登记”。真正的定期扫描、PDF 报告生成和发信由后台任务完成，
-- 它读 status = 'pending' 之后的行即可。

CREATE TABLE IF NOT EXISTS subscribers (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT    NOT NULL,
  domain      TEXT    NOT NULL,
  lang        TEXT    NOT NULL DEFAULT 'en',           -- en | zh，决定报告语言
  interval    TEXT    NOT NULL DEFAULT 'weekly',       -- weekly | monthly
  score       INTEGER,                                 -- 登记时的分数快照，可为空
  grade       TEXT,                                    -- A–F，可为空
  status      TEXT    NOT NULL DEFAULT 'pending',      -- pending | active | unsubscribed
  token       TEXT    NOT NULL,                        -- 退订令牌，一订阅一令牌
  ip_country  TEXT,                                    -- CF 提供的国家码，仅用于粗略分区
  source      TEXT,                                    -- 登记来自哪个页面
  created_at  TEXT    NOT NULL,
  updated_at  TEXT    NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_subscribers_email_domain
  ON subscribers (email, domain);

CREATE UNIQUE INDEX IF NOT EXISTS idx_subscribers_token
  ON subscribers (token);

-- 后台任务按这个索引取待发队列
CREATE INDEX IF NOT EXISTS idx_subscribers_status
  ON subscribers (status, interval);