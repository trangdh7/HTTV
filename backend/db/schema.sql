-- TV Channel | Microsoft SQL Server
-- Chạy một lần trong SSMS hoặc từ thư mục gốc dự án:
-- sqlcmd -S .\SQLEXPRESS -E -b -f 65001 -i backend/db/schema.sql
-- Backend ghi thời gian UTC, frontend hiển thị theo giờ Việt Nam.
--   * Ảnh và video không lưu trong CSDL. Cột *_url giữ đường dẫn file
--     (bản demo đang giữ data URL hoặc 'local:...', backend phải nhận file
--     tải lên rồi trả về đường dẫn thật).
--   * Cột *_key, hoặc chữ dạng 'content.epl', là khoá dịch trong
--     frontend/src/app/i18n. Frontend hiển thị qua tr(...).
--   * sort_order: số nhỏ đứng trước.
-- =====================================================================

IF DB_ID(N'tv_channel') IS NULL
    EXEC(N'CREATE DATABASE [tv_channel] COLLATE Latin1_General_100_CI_AI');
GO
USE [tv_channel];
GO
IF DB_NAME() <> N'tv_channel'
    THROW 50000, N'Không thể chọn database tv_channel.', 1;

SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;

BEGIN TRANSACTION;

-- ---------------------------------------------------------------------
-- 1. Tài khoản
-- ---------------------------------------------------------------------

CREATE TABLE dbo.users (
  id            BIGINT IDENTITY(1,1) PRIMARY KEY,
  name          NVARCHAR(100) NOT NULL,
  email         NVARCHAR(190) NOT NULL,
  phone         NVARCHAR(15)  NOT NULL DEFAULT N'',
  password_hash NVARCHAR(255) NOT NULL,
  role          NVARCHAR(20) NOT NULL DEFAULT N'customer' CHECK (role IN (N'customer',N'editor',N'admin')),
  is_active     BIT  NOT NULL DEFAULT 1,
  created_at    DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  updated_at    DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT uq_users_email UNIQUE (email)
);
EXEC(N'
CREATE TRIGGER dbo.tr_users_updated_at ON dbo.users
AFTER UPDATE AS
BEGIN
  SET NOCOUNT ON;
  IF UPDATE(updated_at) RETURN;
  UPDATE t SET updated_at = SYSUTCDATETIME()
  FROM dbo.users AS t JOIN inserted AS i ON i.id = t.id;
END;');

-- Phiên đăng nhập (refresh token). Chỉ lưu bản băm của token.
CREATE TABLE dbo.user_sessions (
  id         BIGINT IDENTITY(1,1) PRIMARY KEY,
  user_id    BIGINT NOT NULL,
  token_hash CHAR(64) NOT NULL,
  device_name NVARCHAR(100) NULL,
  expires_at DATETIME2(3) NOT NULL,
  revoked_at DATETIME2(3) NULL,
  created_at DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT uq_sessions_token UNIQUE (token_hash),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES dbo.users (id) ON DELETE CASCADE
);

-- Trang "Quên mật khẩu".
CREATE TABLE dbo.password_resets (
  id         BIGINT IDENTITY(1,1) PRIMARY KEY,
  user_id    BIGINT NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME2(3) NOT NULL,
  used_at    DATETIME2(3) NULL,
  created_at DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT uq_resets_token UNIQUE (token_hash),
  CONSTRAINT fk_resets_user FOREIGN KEY (user_id) REFERENCES dbo.users (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- 2. Gói cước
-- ---------------------------------------------------------------------

CREATE TABLE dbo.plans (
  id            NVARCHAR(30)  PRIMARY KEY,
  name          NVARCHAR(100) NULL, -- tên admin tự đặt
  name_key      NVARCHAR(100) NULL, -- khoá dịch của gói có sẵn
  monthly_price BIGINT NOT NULL CHECK (monthly_price BETWEEN 0 AND 4294967295), -- VND một tháng, chưa giảm
  quarter_price BIGINT NOT NULL CHECK (quarter_price BETWEEN 0 AND 4294967295),
  annual_price BIGINT NOT NULL CHECK (annual_price BETWEEN 0 AND 4294967295),
  cover NVARCHAR(20) NOT NULL CHECK (cover IN ('sport','entertainment','complete')),
  access_json NVARCHAR(200) NOT NULL CHECK (ISJSON(access_json)=1),
  max_devices TINYINT NOT NULL DEFAULT 1 CHECK (max_devices > 0),
  is_active     BIT NOT NULL DEFAULT 1,
  sort_order    INT NOT NULL DEFAULT 0,
  CONSTRAINT ck_plans_name CHECK (name IS NOT NULL OR name_key IS NOT NULL)
);

CREATE TABLE dbo.plan_features (
  plan_id     NVARCHAR(30)  NOT NULL,
  feature_key NVARCHAR(100) NOT NULL,
  sort_order  INT NOT NULL DEFAULT 0,
  PRIMARY KEY (plan_id, feature_key),
  CONSTRAINT fk_features_plan FOREIGN KEY (plan_id) REFERENCES dbo.plans (id) ON DELETE CASCADE
);

CREATE TABLE dbo.plan_durations (
  months           TINYINT PRIMARY KEY,
  discount_percent TINYINT NOT NULL DEFAULT 0,
  CONSTRAINT ck_durations_discount CHECK (discount_percent <= 100)
);

-- Ngày bắt đầu và kết thúc theo lịch Việt Nam, bao gồm cả hai ngày.
CREATE TABLE dbo.campaigns (
  id BIGINT IDENTITY PRIMARY KEY,
  name NVARCHAR(100) NOT NULL,
  plan_id NVARCHAR(30) NULL REFERENCES dbo.plans(id),
  starts_on DATE NOT NULL,
  ends_on DATE NOT NULL,
  is_percent BIT NOT NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  cap BIGINT NOT NULL DEFAULT 0 CHECK (cap >= 0),
  first_only BIT NOT NULL DEFAULT 0,
  automatic BIT NOT NULL DEFAULT 0,
  icon NVARCHAR(16) NOT NULL DEFAULT 'gift',
  CHECK (ends_on >= starts_on),
  CHECK (is_percent=0 OR amount<=100)
);

CREATE TABLE dbo.discount_codes (
  id BIGINT IDENTITY PRIMARY KEY,
  campaign_id BIGINT NOT NULL REFERENCES dbo.campaigns(id),
  code NVARCHAR(24) NOT NULL UNIQUE,
  recipient NVARCHAR(190) NULL,
  max_uses INT NULL CHECK (max_uses > 0),
  per_user INT NOT NULL DEFAULT 1 CHECK (per_user > 0),
  is_active BIT NOT NULL DEFAULT 1,
  CHECK (max_uses IS NULL OR per_user<=max_uses)
);

-- Giá được chép lại lúc mua để đổi bảng giá không làm sai đơn cũ.
CREATE TABLE dbo.subscriptions (
  id               BIGINT IDENTITY(1,1) PRIMARY KEY,
  user_id          BIGINT NOT NULL,
  plan_id          NVARCHAR(30) NOT NULL,
  months           TINYINT NOT NULL,
  monthly_price    BIGINT NOT NULL CHECK (monthly_price BETWEEN 0 AND 4294967295), -- Giá một tháng sau giảm
  discount_percent TINYINT NOT NULL DEFAULT 0,
  campaign_id BIGINT NULL REFERENCES dbo.campaigns(id),
  original_amount BIGINT NOT NULL CHECK (original_amount >= 0),
  discount_code_id BIGINT NULL,
  total_amount     BIGINT NOT NULL CHECK (total_amount BETWEEN 0 AND 4294967295),
  status           NVARCHAR(20) NOT NULL DEFAULT N'pending' CHECK (status IN (N'pending',N'active',N'cancelled',N'expired')),
  starts_at        DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  expires_at       DATETIME2(3) NOT NULL,
  created_at       DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT fk_subscriptions_user FOREIGN KEY (user_id) REFERENCES dbo.users (id),
  CONSTRAINT fk_subscriptions_code FOREIGN KEY (discount_code_id) REFERENCES dbo.discount_codes (id),
  CONSTRAINT fk_subscriptions_plan FOREIGN KEY (plan_id) REFERENCES dbo.plans (id),
  CONSTRAINT ck_subscriptions_time CHECK (expires_at > starts_at)
);
CREATE INDEX ix_subscriptions_user ON dbo.subscriptions (user_id, status, expires_at);

-- ---------------------------------------------------------------------
-- 3. Danh mục, kênh, lịch phát sóng
-- ---------------------------------------------------------------------

-- code trùng với id bên frontend ('admin.football', 'custom-...').
-- name để trống thì frontend dịch từ name_key; đã đổi tên thì dùng name.
CREATE TABLE dbo.categories (
  id         BIGINT IDENTITY(1,1) PRIMARY KEY CHECK (id BETWEEN 0 AND 4294967295),
  code       NVARCHAR(60)  NOT NULL,
  name       NVARCHAR(100) NULL,
  name_key   NVARCHAR(100) NULL,
  kind       NVARCHAR(20) NOT NULL CHECK (kind IN (N'video',N'channel',N'both')),
  icon       NVARCHAR(30) NOT NULL DEFAULT N'layers',
  color      CHAR(7)     NOT NULL DEFAULT N'#70dfba',
  is_visible BIT NOT NULL DEFAULT 1,
  sort_order INT     NOT NULL DEFAULT 0,
  CONSTRAINT uq_categories_code UNIQUE (code),
  CONSTRAINT ck_categories_name CHECK (name IS NOT NULL OR name_key IS NOT NULL)
);

-- Số kênh hiển thị là thứ tự theo sort_order.
CREATE TABLE dbo.channels (
  id          BIGINT IDENTITY(1,1) PRIMARY KEY CHECK (id BETWEEN 0 AND 4294967295),
  name        NVARCHAR(100) NOT NULL,
  color       CHAR(7) NOT NULL DEFAULT N'#d01028',
  logo_url    NVARCHAR(2048) NULL,
  category_id BIGINT NOT NULL,
  source      NVARCHAR(20) NOT NULL CHECK (source IN (N'HLS',N'YouTube',N'MP4')),
  stream_url  NVARCHAR(2048) NULL,
  health      NVARCHAR(20) NOT NULL DEFAULT N'unknown' CHECK (health IN (N'ok',N'warn',N'unknown')),
  checked_at  DATETIME2(3) NULL,
  is_visible  BIT NOT NULL DEFAULT 1,
  sort_order  INT     NOT NULL DEFAULT 0,
  created_at  DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  updated_at  DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT fk_channels_category FOREIGN KEY (category_id) REFERENCES dbo.categories (id)
);
CREATE INDEX ix_channels_order ON dbo.channels (sort_order);
EXEC(N'
CREATE TRIGGER dbo.tr_channels_updated_at ON dbo.channels
AFTER UPDATE AS
BEGIN
  SET NOCOUNT ON;
  IF UPDATE(updated_at) RETURN;
  UPDATE t SET updated_at = SYSUTCDATETIME()
  FROM dbo.channels AS t JOIN inserted AS i ON i.id = t.id;
END;');

-- Frontend dùng date/start/end theo giờ Việt Nam; ở đây là hai mốc UTC.
-- Trạng thái ended/live/upcoming tính từ giờ hiện tại, không lưu.
CREATE TABLE dbo.schedule_events (
  id         BIGINT IDENTITY(1,1) PRIMARY KEY,
  channel_id BIGINT NOT NULL,
  title      NVARCHAR(200) NOT NULL,
  note       NVARCHAR(255) NOT NULL DEFAULT N'',
  starts_at  DATETIME2(3) NOT NULL,
  ends_at    DATETIME2(3) NOT NULL,
  color      CHAR(7) NOT NULL DEFAULT N'#1d4e7a',
  image_url  NVARCHAR(2048) NULL,
  status     NVARCHAR(20) NOT NULL DEFAULT N'draft' CHECK (status IN (N'draft',N'published',N'postponed',N'cancelled')),
  created_at DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  updated_at DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT fk_events_channel FOREIGN KEY (channel_id) REFERENCES dbo.channels (id),
  CONSTRAINT ck_events_time CHECK (ends_at > starts_at)
);
CREATE INDEX ix_events_time ON dbo.schedule_events (starts_at, ends_at);
CREATE INDEX ix_events_channel ON dbo.schedule_events (channel_id, starts_at);
EXEC(N'
CREATE TRIGGER dbo.tr_schedule_events_updated_at ON dbo.schedule_events
AFTER UPDATE AS
BEGIN
  SET NOCOUNT ON;
  IF UPDATE(updated_at) RETURN;
  UPDATE t SET updated_at = SYSUTCDATETIME()
  FROM dbo.schedule_events AS t JOIN inserted AS i ON i.id = t.id;
END;');

-- Xoá lịch trước khi xoá kênh để tránh hai đường CASCADE tới
-- watchlist_items và watch_history (trực tiếp và qua schedule_events).
EXEC(N'
CREATE TRIGGER dbo.tr_channels_delete ON dbo.channels
INSTEAD OF DELETE AS
BEGIN
  SET NOCOUNT ON;
  DELETE e FROM dbo.schedule_events AS e JOIN deleted AS d ON d.id = e.channel_id;
  DELETE c FROM dbo.channels AS c JOIN deleted AS d ON d.id = c.id;
END;');

-- ---------------------------------------------------------------------
-- 4. Đồng bộ nguồn và thư viện nội dung
-- ---------------------------------------------------------------------

CREATE TABLE dbo.sync_settings (
  id               TINYINT PRIMARY KEY DEFAULT 1,
  is_enabled       BIT NOT NULL DEFAULT 1,
  interval_minutes BIGINT NOT NULL DEFAULT 30 CHECK (interval_minutes BETWEEN 0 AND 4294967295),
  last_run_at      DATETIME2(3) NULL,
  next_run_at      DATETIME2(3) NULL,
  CONSTRAINT ck_sync_one_row CHECK (id = 1),
  CONSTRAINT ck_sync_interval CHECK (interval_minutes > 0)
);

CREATE TABLE dbo.sync_sources (
  id           BIGINT IDENTITY(1,1) PRIMARY KEY CHECK (id BETWEEN 0 AND 4294967295),
  name         NVARCHAR(100)  NOT NULL,
  type         NVARCHAR(20) NOT NULL CHECK (type IN (N'youtube',N'api')),
  address      NVARCHAR(2048) NOT NULL DEFAULT N'',
  category_id  BIGINT  NOT NULL,
  is_automatic BIT  NOT NULL DEFAULT 1,
  last_run_at  DATETIME2(3) NULL,
  created_at   DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT fk_sources_category FOREIGN KEY (category_id) REFERENCES dbo.categories (id)
);

-- source_name được chép lại để nhật ký còn đọc được sau khi xoá nguồn.
CREATE TABLE dbo.sync_logs (
  id          BIGINT IDENTITY(1,1) PRIMARY KEY,
  source_id   BIGINT NULL,
  source_name NVARCHAR(100) NOT NULL,
  message_key NVARCHAR(100) NOT NULL,
  is_warning  BIT  NOT NULL DEFAULT 0,
  created_at  DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT fk_logs_source FOREIGN KEY (source_id) REFERENCES dbo.sync_sources (id) ON DELETE SET NULL
);
CREATE INDEX ix_logs_time ON dbo.sync_logs (created_at);

CREATE TABLE dbo.videos (
  id               BIGINT IDENTITY(1,1) PRIMARY KEY,
  title            NVARCHAR(200) NOT NULL,
  description      NVARCHAR(MAX) NULL,
  category_id      BIGINT NOT NULL,
  source           NVARCHAR(20) NOT NULL CHECK (source IN (N'HLS',N'YouTube',N'MP4')),
  media_url        NVARCHAR(2048) NULL,
  image_url        NVARCHAR(2048) NULL,
  color            CHAR(7) NOT NULL DEFAULT N'#3a3d46',
  status           NVARCHAR(20) NOT NULL DEFAULT N'draft' CHECK (status IN (N'draft',N'scheduled',N'published',N'live')),
  scheduled_at     DATETIME2(3) NULL,
  duration_seconds BIGINT NULL CHECK (duration_seconds BETWEEN 0 AND 4294967295),
  show_on_home     BIT NOT NULL DEFAULT 0,
  access           NVARCHAR(10) NULL CHECK (access IN (N'free',N'sports',N'movies',N'kids',N'hbo')), -- NULL: theo danh mục
  sync_source_id   BIGINT NULL,
  external_id      NVARCHAR(100) NULL, -- Mã ở nguồn đồng bộ, ví dụ id video YouTube
  created_at       DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  updated_at       DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT ck_videos_scheduled CHECK (status <> N'scheduled' OR scheduled_at IS NOT NULL),
  CONSTRAINT fk_videos_category FOREIGN KEY (category_id) REFERENCES dbo.categories (id),
  CONSTRAINT fk_videos_source FOREIGN KEY (sync_source_id) REFERENCES dbo.sync_sources (id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX uq_videos_external ON dbo.videos (sync_source_id, external_id) WHERE sync_source_id IS NOT NULL AND external_id IS NOT NULL;
CREATE INDEX ix_videos_updated ON dbo.videos (updated_at);
CREATE INDEX ix_videos_category ON dbo.videos (category_id, status);
CREATE INDEX ix_videos_status ON dbo.videos (status, scheduled_at);
EXEC(N'
CREATE TRIGGER dbo.tr_videos_updated_at ON dbo.videos
AFTER UPDATE AS
BEGIN
  SET NOCOUNT ON;
  IF UPDATE(updated_at) RETURN;
  UPDATE t SET updated_at = SYSUTCDATETIME()
  FROM dbo.videos AS t JOIN inserted AS i ON i.id = t.id;
END;');

-- ---------------------------------------------------------------------
-- 5. Bố cục trang chủ
-- ---------------------------------------------------------------------

CREATE TABLE dbo.home_settings (
  id               TINYINT PRIMARY KEY DEFAULT 1,
  carousel_seconds BIGINT NOT NULL DEFAULT 6 CHECK (carousel_seconds BETWEEN 0 AND 4294967295),
  carousel_reverse BIT NOT NULL DEFAULT 0,
  CONSTRAINT ck_home_one_row CHECK (id = 1)
);

CREATE TABLE dbo.home_banners (
  id         BIGINT IDENTITY(1,1) PRIMARY KEY CHECK (id BETWEEN 0 AND 4294967295),
  title      NVARCHAR(200)  NOT NULL,
  image_url  NVARCHAR(2048) NULL,
  video_id   BIGINT NULL,
  is_visible BIT NOT NULL DEFAULT 1,
  sort_order INT     NOT NULL DEFAULT 0,
  CONSTRAINT fk_banners_video FOREIGN KEY (video_id) REFERENCES dbo.videos (id) ON DELETE SET NULL
);

-- category_id chỉ dùng khi source = 'category'.
CREATE TABLE dbo.home_sections (
  id          BIGINT IDENTITY(1,1) PRIMARY KEY CHECK (id BETWEEN 0 AND 4294967295),
  title       NVARCHAR(200) NOT NULL,
  source      NVARCHAR(20) NOT NULL CHECK (source IN (N'categories',N'live',N'category',N'channels',N'history')),
  category_id BIGINT NULL,
  item_limit  TINYINT NOT NULL DEFAULT 5,
  is_visible  BIT NOT NULL DEFAULT 1,
  sort_order  INT     NOT NULL DEFAULT 0,
  CONSTRAINT ck_sections_category CHECK (source <> N'category' OR category_id IS NOT NULL),
  CONSTRAINT fk_sections_category FOREIGN KEY (category_id) REFERENCES dbo.categories (id)
);

-- ---------------------------------------------------------------------
-- 6. Danh sách xem và lịch sử của người dùng
-- Mỗi dòng trỏ tới ĐÚNG MỘT trong video / kênh / sự kiện.
-- ---------------------------------------------------------------------

CREATE TABLE dbo.watchlist_items (
  id         BIGINT IDENTITY(1,1) PRIMARY KEY,
  user_id    BIGINT NOT NULL,
  video_id   BIGINT NULL,
  channel_id BIGINT NULL,
  event_id   BIGINT NULL,
  created_at DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT ck_watchlist_items_target CHECK (CASE WHEN video_id IS NULL THEN 0 ELSE 1 END + CASE WHEN channel_id IS NULL THEN 0 ELSE 1 END + CASE WHEN event_id IS NULL THEN 0 ELSE 1 END = 1),
  CONSTRAINT fk_watchlist_user FOREIGN KEY (user_id) REFERENCES dbo.users (id) ON DELETE CASCADE,
  CONSTRAINT fk_watchlist_video FOREIGN KEY (video_id) REFERENCES dbo.videos (id) ON DELETE CASCADE,
  CONSTRAINT fk_watchlist_channel FOREIGN KEY (channel_id) REFERENCES dbo.channels (id) ON DELETE CASCADE,
  CONSTRAINT fk_watchlist_event FOREIGN KEY (event_id) REFERENCES dbo.schedule_events (id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX uq_watchlist_video ON dbo.watchlist_items (user_id, video_id) WHERE video_id IS NOT NULL;
CREATE UNIQUE INDEX uq_watchlist_channel ON dbo.watchlist_items (user_id, channel_id) WHERE channel_id IS NOT NULL;
CREATE UNIQUE INDEX uq_watchlist_event ON dbo.watchlist_items (user_id, event_id) WHERE event_id IS NOT NULL;

-- Xem lại thì cập nhật watched_at.
CREATE TABLE dbo.watch_history (
  id               BIGINT IDENTITY(1,1) PRIMARY KEY,
  user_id          BIGINT NOT NULL,
  video_id         BIGINT NULL,
  channel_id       BIGINT NULL,
  event_id         BIGINT NULL,
  position_seconds BIGINT NOT NULL DEFAULT 0 CHECK (position_seconds BETWEEN 0 AND 4294967295),
  watched_at       DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT ck_watch_history_target CHECK (CASE WHEN video_id IS NULL THEN 0 ELSE 1 END + CASE WHEN channel_id IS NULL THEN 0 ELSE 1 END + CASE WHEN event_id IS NULL THEN 0 ELSE 1 END = 1),
  CONSTRAINT fk_history_user FOREIGN KEY (user_id) REFERENCES dbo.users (id) ON DELETE CASCADE,
  CONSTRAINT fk_history_video FOREIGN KEY (video_id) REFERENCES dbo.videos (id) ON DELETE CASCADE,
  CONSTRAINT fk_history_channel FOREIGN KEY (channel_id) REFERENCES dbo.channels (id) ON DELETE CASCADE,
  CONSTRAINT fk_history_event FOREIGN KEY (event_id) REFERENCES dbo.schedule_events (id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX uq_history_video ON dbo.watch_history (user_id, video_id) WHERE video_id IS NOT NULL;
CREATE UNIQUE INDEX uq_history_channel ON dbo.watch_history (user_id, channel_id) WHERE channel_id IS NOT NULL;
CREATE UNIQUE INDEX uq_history_event ON dbo.watch_history (user_id, event_id) WHERE event_id IS NOT NULL;
CREATE INDEX ix_history_recent ON dbo.watch_history (user_id, watched_at);

-- ---------------------------------------------------------------------
-- 7. Chương trình (API /api/shows và /api/genres đang có)
-- ---------------------------------------------------------------------

CREATE TABLE dbo.shows (
  id          BIGINT IDENTITY(1,1) PRIMARY KEY CHECK (id BETWEEN 0 AND 4294967295),
  title       NVARCHAR(200) NOT NULL,
  genre       NVARCHAR(100) NOT NULL,
  description NVARCHAR(MAX) NOT NULL,
  year        SMALLINT NOT NULL,
  rating      DECIMAL(3,1) NOT NULL,
  created_at  DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  updated_at  DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT ck_shows_year CHECK (year BETWEEN 1900 AND 2100),
  CONSTRAINT ck_shows_rating CHECK (rating BETWEEN 0 AND 10)
);
CREATE INDEX ix_shows_genre ON dbo.shows (genre);
EXEC(N'
CREATE TRIGGER dbo.tr_shows_updated_at ON dbo.shows
AFTER UPDATE AS
BEGIN
  SET NOCOUNT ON;
  IF UPDATE(updated_at) RETURN;
  UPDATE t SET updated_at = SYSUTCDATETIME()
  FROM dbo.shows AS t JOIN inserted AS i ON i.id = t.id;
END;');

-- ---------------------------------------------------------------------
-- 8. Bổ sung: phát video theo lịch, quyền xem, thanh toán,
--    bình luận viên, thông báo
-- ---------------------------------------------------------------------

-- Video phát trong sự kiện. NULL nghĩa là phát luồng stream_url của kênh.
ALTER TABLE dbo.schedule_events ADD video_id BIGINT NULL
  CONSTRAINT fk_events_video FOREIGN KEY REFERENCES dbo.videos (id);
-- Link hoặc file tải lên riêng cho sự kiện, dùng khi không chọn video thư viện.
ALTER TABLE dbo.schedule_events ADD stream_url NVARCHAR(2048) NULL;

-- Gói nào xem được kênh nào. Kênh không có dòng nào là kênh miễn phí.
CREATE TABLE dbo.plan_channels (
  plan_id    NVARCHAR(30) NOT NULL,
  channel_id BIGINT NOT NULL,
  PRIMARY KEY (plan_id, channel_id),
  CONSTRAINT fk_plan_channels_plan FOREIGN KEY (plan_id) REFERENCES dbo.plans (id) ON DELETE CASCADE,
  CONSTRAINT fk_plan_channels_channel FOREIGN KEY (channel_id) REFERENCES dbo.channels (id) ON DELETE CASCADE
);

CREATE TABLE dbo.payments (
  id              BIGINT IDENTITY(1,1) PRIMARY KEY,
  subscription_id BIGINT NOT NULL,
  provider        NVARCHAR(30) NOT NULL,
  transaction_ref NVARCHAR(100) NOT NULL,
  amount          BIGINT NOT NULL CHECK (amount >= 0),
  status          NVARCHAR(20) NOT NULL DEFAULT N'pending' CHECK (status IN (N'pending',N'paid',N'failed',N'refunded')),
  created_at      DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT uq_payments_ref UNIQUE (provider, transaction_ref),
  CONSTRAINT fk_payments_subscription FOREIGN KEY (subscription_id) REFERENCES dbo.subscriptions (id)
);

-- Mã xác nhận thanh toán giả lập, gửi qua email. Chỉ lưu bản băm.
CREATE TABLE dbo.payment_codes (
  payment_id BIGINT PRIMARY KEY,
  code_hash  CHAR(64) NOT NULL,
  expires_at DATETIME2(3) NOT NULL,
  attempts   TINYINT NOT NULL DEFAULT 0,
  used_at    DATETIME2(3) NULL,
  CONSTRAINT fk_payment_codes_payment FOREIGN KEY (payment_id) REFERENCES dbo.payments (id) ON DELETE CASCADE
);

CREATE TABLE dbo.commentators (
  id        BIGINT IDENTITY(1,1) PRIMARY KEY,
  name      NVARCHAR(100) NOT NULL,
  is_active BIT NOT NULL DEFAULT 1
);

CREATE TABLE dbo.event_commentators (
  event_id       BIGINT NOT NULL,
  commentator_id BIGINT NOT NULL,
  PRIMARY KEY (event_id, commentator_id),
  CONSTRAINT fk_ec_event FOREIGN KEY (event_id) REFERENCES dbo.schedule_events (id) ON DELETE CASCADE,
  CONSTRAINT fk_ec_commentator FOREIGN KEY (commentator_id) REFERENCES dbo.commentators (id)
);

-- Người đăng ký nhắc lịch lấy từ watchlist_items.event_id.
CREATE TABLE dbo.notifications (
  id         BIGINT IDENTITY(1,1) PRIMARY KEY,
  user_id    BIGINT NOT NULL,
  event_id   BIGINT NOT NULL,
  type       NVARCHAR(20) NOT NULL CHECK (type IN (N'reminder',N'postponed',N'cancelled')),
  sent_at    DATETIME2(3) NULL,
  read_at    DATETIME2(3) NULL,
  created_at DATETIME2(3) NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT uq_notifications UNIQUE (user_id, event_id, type),
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES dbo.users (id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_event FOREIGN KEY (event_id) REFERENCES dbo.schedule_events (id) ON DELETE CASCADE
);

-- Chặn trùng giờ kênh và trùng giờ bình luận viên.
-- Sự kiện hoãn hoặc huỷ không chiếm chỗ.
EXEC(N'
CREATE TRIGGER dbo.tr_events_no_overlap ON dbo.schedule_events
AFTER INSERT, UPDATE AS
BEGIN
  SET NOCOUNT ON;
  IF EXISTS (SELECT 1 FROM inserted AS i
             JOIN dbo.schedule_events AS e WITH (UPDLOCK, HOLDLOCK)
               ON e.channel_id = i.channel_id AND e.id <> i.id
              AND i.starts_at < e.ends_at AND i.ends_at > e.starts_at
             WHERE i.status IN (N''draft'',N''published'') AND e.status IN (N''draft'',N''published''))
    THROW 50001, N''Trùng giờ phát sóng trên cùng kênh.'', 1;

  IF EXISTS (SELECT 1 FROM inserted AS i
             JOIN dbo.event_commentators AS a ON a.event_id = i.id
             JOIN dbo.event_commentators AS b ON b.commentator_id = a.commentator_id AND b.event_id <> a.event_id
             JOIN dbo.schedule_events AS e WITH (UPDLOCK, HOLDLOCK) ON e.id = b.event_id
             WHERE i.starts_at < e.ends_at AND i.ends_at > e.starts_at
               AND i.status IN (N''draft'',N''published'') AND e.status IN (N''draft'',N''published''))
    THROW 50002, N''Bình luận viên bị trùng giờ.'', 1;
END;');

EXEC(N'
CREATE TRIGGER dbo.tr_event_commentators_no_overlap ON dbo.event_commentators
AFTER INSERT, UPDATE AS
BEGIN
  SET NOCOUNT ON;
  IF EXISTS (SELECT 1 FROM inserted AS i
             JOIN dbo.schedule_events AS a ON a.id = i.event_id
             JOIN dbo.event_commentators AS b ON b.commentator_id = i.commentator_id AND b.event_id <> i.event_id
             JOIN dbo.schedule_events AS e WITH (UPDLOCK, HOLDLOCK) ON e.id = b.event_id
             WHERE a.starts_at < e.ends_at AND a.ends_at > e.starts_at
               AND a.status IN (N''draft'',N''published'') AND e.status IN (N''draft'',N''published''))
    THROW 50002, N''Bình luận viên bị trùng giờ.'', 1;
END;');
-- Chạy một lần cho database đã tạo trước khi có cột quyền xem của video:
-- sqlcmd -S .\SQLEXPRESS -E -b -f 65001 -i backend/db/add-video-access.sql
USE [tv_channel];
GO
IF COL_LENGTH('dbo.videos', 'access') IS NULL
  ALTER TABLE dbo.videos ADD access NVARCHAR(10) NULL
    CHECK (access IN (N'free',N'sports',N'movies',N'kids',N'hbo'));

-- =====================================================================
-- DỮ LIỆU MẪU (lấy từ frontend và backend/src/store.ts)
-- Không tạo sẵn tài khoản: backend tự băm mật khẩu rồi thêm admin đầu tiên
-- với role = 'admin'.
-- =====================================================================

INSERT INTO dbo.plans (id,name_key,monthly_price,quarter_price,annual_price,cover,access_json,max_devices,sort_order) VALUES
  ('the-thao','plan.sport',100000,270000,960000,'sport','["sports"]',1,1),
  ('giai-tri','plan.entertainment',60000,165000,600000,'entertainment','["movies","kids","hbo"]',1,2),
  ('tron-goi','plan.complete',140000,375000,1350000,'complete','["sports","movies","kids","hbo"]',2,3);

INSERT INTO dbo.plan_features (plan_id,feature_key,sort_order) VALUES
  ('the-thao','plan.sportChannels',1), ('the-thao','plan.replay',2), ('the-thao','plan.one',3),
  ('giai-tri','plan.movies',1), ('giai-tri','plan.series',2), ('giai-tri','plan.one',3),
  ('tron-goi','plan.channels',1), ('tron-goi','plan.library',2), ('tron-goi','plan.two',3);

INSERT INTO dbo.plan_durations (months) VALUES (1),(3),(12);

-- Frontend còn đổi 'content.kids' thành 'admin.kids' cho kênh;
-- trong CSDL chỉ có một danh mục 'content.kids'.
INSERT INTO dbo.categories (code, name_key, kind, icon, color, sort_order) VALUES
  (N'admin.football',      N'admin.football',      N'video',   N'trophy', N'#70dfba',  1),
  (N'admin.racing',        N'admin.racing',        N'video',   N'flag',   N'#ffb862',  2),
  (N'admin.martial',       N'admin.martial',       N'video',   N'swords', N'#ff6179',  3),
  (N'admin.golf',          N'admin.golf',          N'video',   N'target', N'#b5dc60',  4),
  (N'content.movies',      N'admin.cinema',        N'video',   N'video',  N'#c29aff',  5),
  (N'content.documentary', N'content.documentary', N'video',   N'film',   N'#70adff',  6),
  (N'content.kids',        N'content.kids',        N'both',    N'smile',  N'#ffda61',  7),
  (N'content.series',      N'content.series',      N'video',   N'tv',     N'#70dfba',  8),
  (N'admin.sports',        N'admin.sports',        N'channel', N'trophy', N'#70adff',  9),
  (N'admin.movies',        N'admin.movies',        N'channel', N'video',  N'#c29aff', 10);

-- Gán id cố định vì lịch phát sóng bên dưới trỏ tới 1 và 2.
SET IDENTITY_INSERT dbo.channels ON;
INSERT INTO dbo.channels (id, name, color, category_id, source, health, is_visible, sort_order)
SELECT s.id, s.name, s.color, c.id, s.source, s.health, s.is_visible, s.id
FROM (
            SELECT 1 AS id, N'K+ Sport 1' AS name, N'#00804a' AS color, N'admin.sports' AS category, N'HLS' AS source, N'ok' AS health, 1 AS is_visible
  UNION ALL SELECT 2, N'K+ Sport 2', N'#00804a', N'admin.sports', N'HLS',     N'ok',      1
  UNION ALL SELECT 3, N'K+ Cine',    N'#b01e8c', N'admin.movies', N'HLS',     N'ok',      1
  UNION ALL SELECT 4, N'K+ Action',  N'#dd3820', N'admin.movies', N'HLS',     N'warn',    1
  UNION ALL SELECT 5, N'K+ Kids',    N'#e59400', N'content.kids', N'YouTube', N'ok',      1
  UNION ALL SELECT 6, N'K+ Live',    N'#d01028', N'admin.sports', N'HLS',     N'unknown', 0
) s
JOIN dbo.categories c ON c.code = s.category;
SET IDENTITY_INSERT dbo.channels OFF;

-- Ngày tính từ hôm nay (giờ Việt Nam) để lịch mẫu luôn có sự kiện.
DECLARE @today DATE = DATEADD(HOUR, 7, SYSUTCDATETIME());
DECLARE @midnightUtc DATETIME2(3) = DATEADD(HOUR, -7, CAST(@today AS DATETIME2(3)));

INSERT INTO dbo.schedule_events (channel_id, title, note, starts_at, ends_at, color, status)
SELECT s.channel_id, s.title, s.note,
       DATEADD(MINUTE, DATEDIFF(MINUTE, N'00:00', s.start_time), DATEADD(DAY, s.day_offset, @midnightUtc)),
       -- Giờ kết thúc không lớn hơn giờ bắt đầu nghĩa là sang ngày hôm sau.
       DATEADD(MINUTE, DATEDIFF(MINUTE, N'00:00', s.end_time),
               DATEADD(DAY, s.day_offset + CASE WHEN s.end_time <= s.start_time THEN 1 ELSE 0 END, @midnightUtc)),
       s.color, N'published'
FROM (
            SELECT -5 AS day_offset, N'19:00' AS start_time, N'21:00' AS end_time, 1 AS channel_id, N'Aston Villa – Newcastle' AS title, N'content.epl · admin.round2' AS note, N'#671e47' AS color
  UNION ALL SELECT -4, N'18:30', N'20:30', 1, N'Brighton – Fulham',        N'content.epl · admin.round2', N'#1d4e7a'
  UNION ALL SELECT -4, N'21:00', N'23:00', 2, N'Everton – Wolves',         N'content.epl · admin.round2', N'#17408b'
  UNION ALL SELECT -2, N'20:00', N'22:00', 2, N'LIV Golf Michigan',        N'admin.golf',                 N'#0f5132'
  UNION ALL SELECT -1, N'19:30', N'21:30', 1, N'Liverpool – Bournemouth',  N'content.epl · admin.round2', N'#a4161a'
  UNION ALL SELECT -1, N'22:00', N'00:00', 2, N'Sunderland – Burnley',     N'content.epl · admin.round2', N'#8a1020'
  UNION ALL SELECT  0, N'02:00', N'04:00', 1, N'West Ham – Chelsea',       N'content.epl · admin.round2', N'#5b2333'
  UNION ALL SELECT  0, N'18:30', N'20:30', 1, N'Man City – Tottenham',     N'content.epl · admin.round2', N'#1d4e7a'
  UNION ALL SELECT  0, N'21:00', N'23:00', 2, N'LIV Golf Michigan',        N'admin.golf',                 N'#0f5132'
  UNION ALL SELECT  0, N'21:00', N'23:00', 1, N'Brentford – Aston Villa',  N'content.epl · admin.round2', N'#8a1020'
  UNION ALL SELECT  0, N'23:30', N'01:30', 1, N'Arsenal – Leeds United',   N'content.epl · admin.round2', N'#a4161a'
  UNION ALL SELECT  1, N'20:00', N'22:00', 1, N'Crystal Palace – Nottingham', N'content.epl · admin.round2', N'#17408b'
  UNION ALL SELECT  1, N'22:30', N'00:30', 1, N'Man United – Arsenal',     N'content.epl · admin.round2', N'#a4161a'
) s;

INSERT INTO dbo.sync_settings (id, is_enabled, interval_minutes) VALUES (1, 1, 30);

INSERT INTO dbo.sync_sources (name, type, address, category_id, is_automatic)
SELECT s.name, s.type, s.address, c.id, s.is_automatic
FROM (
            SELECT 1 AS ord, N'Formula 1' AS name, N'youtube' AS type, N'@Formula1' AS address, N'admin.racing' AS category, 1 AS is_automatic
  UNION ALL SELECT 2, N'UFC',               N'youtube', N'@ufc', N'admin.martial',  1
  UNION ALL SELECT 3, N'admin.eplSchedule', N'api',     N'',     N'admin.football', 0
) s
JOIN dbo.categories c ON c.code = s.category
ORDER BY s.ord;

INSERT INTO dbo.videos (title, category_id, source, status, color, duration_seconds, show_on_home, scheduled_at)
SELECT s.title, c.id, s.source, s.status, s.color, s.duration,
       CASE WHEN s.category = N'admin.football' THEN 1 ELSE 0 END,
       CASE WHEN s.status = N'scheduled' THEN DATEADD(HOUR, 21, @midnightUtc) END
FROM (
            SELECT 1 AS ord, N'Man City – Tottenham' AS title, N'admin.football' AS category, N'HLS' AS source, N'live' AS status, N'#1d4e7a' AS color, CAST(NULL AS BIGINT) AS duration
  UNION ALL SELECT 2, N'F1 · content.dutchGp',        N'admin.racing',   N'YouTube', N'published', N'#8a3b12', 516
  UNION ALL SELECT 3, N'UFC 319 · Du Plessis – Chimaev', N'admin.martial', N'YouTube', N'published', N'#444444', 737
  UNION ALL SELECT 4, N'content.devilMom',            N'content.series', N'MP4',     N'draft',     N'#6a125c', 1490
  UNION ALL SELECT 5, N'content.detectiveKien',       N'content.movies', N'MP4',     N'published', N'#14453d', 7084
  UNION ALL SELECT 6, N'Arsenal · content.preMatch',  N'admin.football', N'YouTube', N'published', N'#a4161a', 690
  UNION ALL SELECT 7, N'LIV Golf Michigan',           N'admin.golf',     N'HLS',     N'scheduled', N'#0f5132', NULL
  UNION ALL SELECT 8, N'content.wolfoo',              N'content.kids',   N'YouTube', N'published', N'#a86b00', 568
) s
JOIN dbo.categories c ON c.code = s.category
ORDER BY s.ord;

INSERT INTO dbo.home_settings (id, carousel_seconds, carousel_reverse) VALUES (1, 6, 0);

INSERT INTO dbo.home_banners (title, image_url, video_id, sort_order) VALUES
  (N'LIV Golf Michigan', N'/michigan.png',
   (SELECT TOP (1) id FROM dbo.videos WHERE title = N'LIV Golf Michigan' ORDER BY id), 1),
  (N'content.phoHanoi', N'/pho-hanoi.png', NULL, 2);

INSERT INTO dbo.home_sections (title, source, category_id, item_limit, sort_order) VALUES
  (N'admin.sections', N'categories', NULL, 5, 1),
  (N'admin.liveNow',  N'live',       NULL, 5, 2),
  (N'content.epl',    N'category',   (SELECT id FROM dbo.categories WHERE code = N'admin.football'), 5, 3),
  (N'admin.channels', N'channels',   NULL, 5, 4),
  (N'admin.resume',   N'history',    NULL, 5, 5);

INSERT INTO dbo.shows (title, genre, description, year, rating) VALUES
  (N'Chuyện Phố Đêm',     N'Drama',    N'Những câu chuyện đời thường sau 10 giờ tối.', 2024, 8.2),
  (N'Bếp Nhà Vui',        N'Ẩm thực',  N'Các gia đình thi nấu món quê.',               2025, 7.6),
  (N'Đường Đua Tri Thức', N'Gameshow', N'Sinh viên so tài kiến thức theo đội.',        2023, 8.8);

-- Kênh theo quyền xem của từng gói.
INSERT INTO dbo.plan_channels (plan_id, channel_id)
SELECT p.id, c.id
FROM dbo.plans AS p
JOIN dbo.channels AS c ON 1 = 1
JOIN dbo.categories AS g ON g.id = c.category_id
WHERE (g.code = N'admin.sports' AND p.id IN (N'the-thao', N'tron-goi'))
   OR (g.code IN ('admin.movies','content.kids') AND p.id IN ('giai-tri','tron-goi'));

INSERT dbo.campaigns(name,plan_id,starts_on,ends_on,is_percent,amount,cap,first_only,automatic,icon) VALUES
  ('promo.season','the-thao',DATEADD(day,-8,@today),DATEADD(day,8,@today),1,20,50000,1,0,'trophy'),
  ('promo.gift',NULL,DATEADD(day,-22,@today),DATEADD(day,8,@today),0,30000,0,0,0,'gift'),
  ('promo.holiday','tron-goi',DATEADD(day,9,@today),DATEADD(day,11,@today),1,15,0,0,1,'flag'),
  ('promo.film','giai-tri',DATEADD(day,-8,@today),DATEADD(day,-6,@today),0,10000,0,0,0,'video'),
  (N'Giáng sinh',NULL,'20261220','20261226',1,20,0,0,0,'gift'),
  (N'Năm mới',NULL,'20261231','20270103',1,30,0,0,0,'gift'),
  (N'Quốc khánh',NULL,'20270901','20270903',1,29,0,0,0,'flag');

INSERT dbo.discount_codes(campaign_id,code,max_uses,is_active,recipient) VALUES
  (1,'CHAO20',1000,1,NULL),(1,'BONGDA20',250,0,NULL),(2,'TANG30K',1,1,'TV0028'),
  (2,'QUA30K',1,1,'TV0016'),(4,'PHIM10',50,1,NULL),
  (5,'NOEL2026',100,1,NULL),(6,'TET2027',100,1,NULL),(7,'QK29',NULL,1,NULL);

CREATE INDEX ix_subscriptions_code ON dbo.subscriptions(discount_code_id,user_id,status);
COMMIT;
