-- =====================================================================
-- TV Channel: cấu trúc CSDL và dữ liệu mẫu cho MySQL 8.0.16 trở lên
-- Chạy MỘT LẦN trên máy chủ chưa có các bảng này:
--     mysql -u root -p < backend/db/schema.sql
--
-- Quy ước:
--   * Mọi cột thời gian lưu theo UTC. Backend đặt time_zone = '+00:00' cho
--     từng kết nối, frontend đổi sang giờ Việt Nam khi hiển thị.
--   * Ảnh và video không lưu trong CSDL. Cột *_url giữ đường dẫn file
--     (bản demo đang giữ data URL hoặc 'local:...', backend phải nhận file
--     tải lên rồi trả về đường dẫn thật).
--   * Cột *_key, hoặc chữ dạng 'content.epl', là khoá dịch trong
--     frontend/src/app/i18n. Frontend hiển thị qua tr(...).
--   * sort_order: số nhỏ đứng trước.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS tv_channel
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE tv_channel;

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- ---------------------------------------------------------------------
-- 1. Tài khoản
-- ---------------------------------------------------------------------

CREATE TABLE users (
  id            BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(190) NOT NULL,
  phone         VARCHAR(15)  NOT NULL DEFAULT '',
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('customer','admin') NOT NULL DEFAULT 'customer',
  is_active     BOOLEAN  NOT NULL DEFAULT TRUE,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email)
);

-- Phiên đăng nhập (refresh token). Chỉ lưu bản băm của token.
CREATE TABLE user_sessions (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  revoked_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sessions_token (token_hash),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- Trang "Quên mật khẩu".
CREATE TABLE password_resets (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at    DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_resets_token (token_hash),
  CONSTRAINT fk_resets_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- 2. Gói cước
-- ---------------------------------------------------------------------

CREATE TABLE plans (
  id            VARCHAR(30)  PRIMARY KEY,
  name_key      VARCHAR(100) NOT NULL,
  monthly_price INT UNSIGNED NOT NULL COMMENT 'VND một tháng, chưa giảm',
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order    INT NOT NULL DEFAULT 0
);

CREATE TABLE plan_features (
  plan_id     VARCHAR(30)  NOT NULL,
  feature_key VARCHAR(100) NOT NULL,
  sort_order  INT NOT NULL DEFAULT 0,
  PRIMARY KEY (plan_id, feature_key),
  CONSTRAINT fk_features_plan FOREIGN KEY (plan_id) REFERENCES plans (id) ON DELETE CASCADE
);

CREATE TABLE plan_durations (
  months           TINYINT UNSIGNED PRIMARY KEY,
  discount_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT ck_durations_discount CHECK (discount_percent <= 100)
);

-- Giá được chép lại lúc mua để đổi bảng giá không làm sai đơn cũ.
CREATE TABLE subscriptions (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id          BIGINT UNSIGNED NOT NULL,
  plan_id          VARCHAR(30) NOT NULL,
  months           TINYINT UNSIGNED NOT NULL,
  monthly_price    INT UNSIGNED NOT NULL COMMENT 'Giá một tháng sau giảm',
  discount_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
  total_amount     INT UNSIGNED NOT NULL,
  status           ENUM('pending','active','cancelled','expired') NOT NULL DEFAULT 'pending',
  starts_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at       DATETIME NOT NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_subscriptions_user (user_id, status, expires_at),
  CONSTRAINT fk_subscriptions_user FOREIGN KEY (user_id) REFERENCES users (id),
  CONSTRAINT fk_subscriptions_plan FOREIGN KEY (plan_id) REFERENCES plans (id),
  CONSTRAINT ck_subscriptions_time CHECK (expires_at > starts_at)
);

-- ---------------------------------------------------------------------
-- 3. Danh mục, kênh, lịch phát sóng
-- ---------------------------------------------------------------------

-- code trùng với id bên frontend ('admin.football', 'custom-...').
-- name để trống thì frontend dịch từ name_key; đã đổi tên thì dùng name.
CREATE TABLE categories (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  code       VARCHAR(60)  NOT NULL,
  name       VARCHAR(100) NULL,
  name_key   VARCHAR(100) NULL,
  kind       ENUM('video','channel','both') NOT NULL,
  icon       VARCHAR(30) NOT NULL DEFAULT 'layers',
  color      CHAR(7)     NOT NULL DEFAULT '#70dfba',
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT     NOT NULL DEFAULT 0,
  UNIQUE KEY uq_categories_code (code),
  CONSTRAINT ck_categories_name CHECK (name IS NOT NULL OR name_key IS NOT NULL)
);

-- Số kênh hiển thị là thứ tự theo sort_order.
CREATE TABLE channels (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  color       CHAR(7) NOT NULL DEFAULT '#d01028',
  logo_url    VARCHAR(2048) NULL,
  category_id INT UNSIGNED NOT NULL,
  source      ENUM('HLS','YouTube','MP4') NOT NULL,
  stream_url  VARCHAR(2048) NULL,
  health      ENUM('ok','warn','unknown') NOT NULL DEFAULT 'unknown',
  checked_at  DATETIME NULL,
  is_visible  BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order  INT     NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_channels_order (sort_order),
  CONSTRAINT fk_channels_category FOREIGN KEY (category_id) REFERENCES categories (id)
);

-- Frontend dùng date/start/end theo giờ Việt Nam; ở đây là hai mốc UTC.
-- Trạng thái ended/live/upcoming tính từ giờ hiện tại, không lưu.
CREATE TABLE schedule_events (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  channel_id INT UNSIGNED NOT NULL,
  title      VARCHAR(200) NOT NULL,
  note       VARCHAR(255) NOT NULL DEFAULT '',
  starts_at  DATETIME NOT NULL,
  ends_at    DATETIME NOT NULL,
  color      CHAR(7) NOT NULL DEFAULT '#1d4e7a',
  image_url  VARCHAR(2048) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_events_time (starts_at, ends_at),
  KEY ix_events_channel (channel_id, starts_at),
  CONSTRAINT fk_events_channel FOREIGN KEY (channel_id) REFERENCES channels (id) ON DELETE CASCADE,
  CONSTRAINT ck_events_time CHECK (ends_at > starts_at)
);

-- ---------------------------------------------------------------------
-- 4. Đồng bộ nguồn và thư viện nội dung
-- ---------------------------------------------------------------------

CREATE TABLE sync_settings (
  id               TINYINT UNSIGNED PRIMARY KEY DEFAULT 1,
  is_enabled       BOOLEAN NOT NULL DEFAULT TRUE,
  interval_minutes INT UNSIGNED NOT NULL DEFAULT 30,
  last_run_at      DATETIME NULL,
  next_run_at      DATETIME NULL,
  CONSTRAINT ck_sync_one_row CHECK (id = 1),
  CONSTRAINT ck_sync_interval CHECK (interval_minutes > 0)
);

CREATE TABLE sync_sources (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(100)  NOT NULL,
  type         ENUM('youtube','api') NOT NULL,
  address      VARCHAR(2048) NOT NULL DEFAULT '',
  category_id  INT UNSIGNED  NOT NULL,
  is_automatic BOOLEAN  NOT NULL DEFAULT TRUE,
  last_run_at  DATETIME NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sources_category FOREIGN KEY (category_id) REFERENCES categories (id)
);

-- source_name được chép lại để nhật ký còn đọc được sau khi xoá nguồn.
CREATE TABLE sync_logs (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  source_id   INT UNSIGNED NULL,
  source_name VARCHAR(100) NOT NULL,
  message_key VARCHAR(100) NOT NULL,
  is_warning  BOOLEAN  NOT NULL DEFAULT FALSE,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_logs_time (created_at),
  CONSTRAINT fk_logs_source FOREIGN KEY (source_id) REFERENCES sync_sources (id) ON DELETE SET NULL
);

CREATE TABLE videos (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title            VARCHAR(200) NOT NULL,
  description      TEXT NULL,
  category_id      INT UNSIGNED NOT NULL,
  source           ENUM('HLS','YouTube','MP4') NOT NULL,
  media_url        VARCHAR(2048) NULL,
  image_url        VARCHAR(2048) NULL,
  color            CHAR(7) NOT NULL DEFAULT '#3a3d46',
  status           ENUM('draft','scheduled','published','live') NOT NULL DEFAULT 'draft',
  scheduled_at     DATETIME NULL,
  duration_seconds INT UNSIGNED NULL,
  show_on_home     BOOLEAN NOT NULL DEFAULT FALSE,
  sync_source_id   INT UNSIGNED NULL,
  external_id      VARCHAR(100) NULL COMMENT 'Mã ở nguồn đồng bộ, ví dụ id video YouTube',
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_videos_external (sync_source_id, external_id),
  KEY ix_videos_updated (updated_at),
  KEY ix_videos_category (category_id, status),
  KEY ix_videos_status (status, scheduled_at),
  CONSTRAINT fk_videos_category FOREIGN KEY (category_id) REFERENCES categories (id),
  CONSTRAINT fk_videos_source FOREIGN KEY (sync_source_id) REFERENCES sync_sources (id) ON DELETE SET NULL
);

-- ---------------------------------------------------------------------
-- 5. Bố cục trang chủ
-- ---------------------------------------------------------------------

CREATE TABLE home_settings (
  id               TINYINT UNSIGNED PRIMARY KEY DEFAULT 1,
  carousel_seconds INT UNSIGNED NOT NULL DEFAULT 6,
  carousel_reverse BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT ck_home_one_row CHECK (id = 1)
);

CREATE TABLE home_banners (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title      VARCHAR(200)  NOT NULL,
  image_url  VARCHAR(2048) NULL,
  video_id   BIGINT UNSIGNED NULL,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT     NOT NULL DEFAULT 0,
  CONSTRAINT fk_banners_video FOREIGN KEY (video_id) REFERENCES videos (id) ON DELETE SET NULL
);

-- category_id chỉ dùng khi source = 'category'.
CREATE TABLE home_sections (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title       VARCHAR(200) NOT NULL,
  source      ENUM('categories','live','category','channels','history') NOT NULL,
  category_id INT UNSIGNED NULL,
  item_limit  TINYINT UNSIGNED NOT NULL DEFAULT 5,
  is_visible  BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order  INT     NOT NULL DEFAULT 0,
  CONSTRAINT fk_sections_category FOREIGN KEY (category_id) REFERENCES categories (id)
);

-- ---------------------------------------------------------------------
-- 6. Danh sách xem và lịch sử của người dùng
-- Mỗi dòng trỏ tới ĐÚNG MỘT trong video / kênh / sự kiện. MySQL không cho
-- đặt CHECK lên cột khoá ngoại có ON DELETE CASCADE nên backend phải kiểm tra.
-- ---------------------------------------------------------------------

CREATE TABLE watchlist_items (
  id         BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    BIGINT UNSIGNED NOT NULL,
  video_id   BIGINT UNSIGNED NULL,
  channel_id INT UNSIGNED NULL,
  event_id   BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_watchlist_video (user_id, video_id),
  UNIQUE KEY uq_watchlist_channel (user_id, channel_id),
  UNIQUE KEY uq_watchlist_event (user_id, event_id),
  CONSTRAINT fk_watchlist_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_watchlist_video FOREIGN KEY (video_id) REFERENCES videos (id) ON DELETE CASCADE,
  CONSTRAINT fk_watchlist_channel FOREIGN KEY (channel_id) REFERENCES channels (id) ON DELETE CASCADE,
  CONSTRAINT fk_watchlist_event FOREIGN KEY (event_id) REFERENCES schedule_events (id) ON DELETE CASCADE
);

-- Xem lại thì cập nhật watched_at (INSERT ... ON DUPLICATE KEY UPDATE).
CREATE TABLE watch_history (
  id               BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id          BIGINT UNSIGNED NOT NULL,
  video_id         BIGINT UNSIGNED NULL,
  channel_id       INT UNSIGNED NULL,
  event_id         BIGINT UNSIGNED NULL,
  position_seconds INT UNSIGNED NOT NULL DEFAULT 0,
  watched_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_history_video (user_id, video_id),
  UNIQUE KEY uq_history_channel (user_id, channel_id),
  UNIQUE KEY uq_history_event (user_id, event_id),
  KEY ix_history_recent (user_id, watched_at),
  CONSTRAINT fk_history_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_history_video FOREIGN KEY (video_id) REFERENCES videos (id) ON DELETE CASCADE,
  CONSTRAINT fk_history_channel FOREIGN KEY (channel_id) REFERENCES channels (id) ON DELETE CASCADE,
  CONSTRAINT fk_history_event FOREIGN KEY (event_id) REFERENCES schedule_events (id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- 7. Chương trình (API /api/shows và /api/genres đang có)
-- ---------------------------------------------------------------------

CREATE TABLE shows (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title       VARCHAR(200) NOT NULL,
  genre       VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  year        SMALLINT UNSIGNED NOT NULL,
  rating      DECIMAL(3,1) NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_shows_genre (genre),
  CONSTRAINT ck_shows_year CHECK (year BETWEEN 1900 AND 2100),
  CONSTRAINT ck_shows_rating CHECK (rating BETWEEN 0 AND 10)
);

-- =====================================================================
-- DỮ LIỆU MẪU (lấy từ frontend và backend/src/store.ts)
-- Không tạo sẵn tài khoản: backend tự băm mật khẩu rồi thêm admin đầu tiên
-- với role = 'admin'.
-- =====================================================================

START TRANSACTION;

INSERT INTO plans (id, name_key, monthly_price, sort_order) VALUES
  ('co-ban',   'plan.basic',  79000, 1),
  ('the-thao', 'plan.sport', 159000, 2),
  ('tron-goi', 'plan.full',  219000, 3);

INSERT INTO plan_features (plan_id, feature_key, sort_order) VALUES
  ('co-ban',   'feature.local',    1),
  ('co-ban',   'feature.movies',   2),
  ('co-ban',   'feature.device1',  3),
  ('the-thao', 'feature.allBasic', 1),
  ('the-thao', 'feature.sports',   2),
  ('the-thao', 'feature.device2',  3),
  ('tron-goi', 'feature.allSport', 1),
  ('tron-goi', 'HBO GO',           2),
  ('tron-goi', 'feature.device3',  3);

INSERT INTO plan_durations (months, discount_percent) VALUES (1, 0), (6, 10), (12, 20);

-- Frontend còn đổi 'content.kids' thành 'admin.kids' cho kênh;
-- trong CSDL chỉ có một danh mục 'content.kids'.
INSERT INTO categories (code, name_key, kind, icon, color, sort_order) VALUES
  ('admin.football',      'admin.football',      'video',   'trophy', '#70dfba',  1),
  ('admin.racing',        'admin.racing',        'video',   'flag',   '#ffb862',  2),
  ('admin.martial',       'admin.martial',       'video',   'swords', '#ff6179',  3),
  ('admin.golf',          'admin.golf',          'video',   'target', '#b5dc60',  4),
  ('content.movies',      'admin.cinema',        'video',   'video',  '#c29aff',  5),
  ('content.documentary', 'content.documentary', 'video',   'film',   '#70adff',  6),
  ('content.kids',        'content.kids',        'both',    'smile',  '#ffda61',  7),
  ('content.series',      'content.series',      'video',   'tv',     '#70dfba',  8),
  ('admin.sports',        'admin.sports',        'channel', 'trophy', '#70adff',  9),
  ('admin.movies',        'admin.movies',        'channel', 'video',  '#c29aff', 10);

-- Gán id cố định vì lịch phát sóng bên dưới trỏ tới 1 và 2.
INSERT INTO channels (id, name, color, category_id, source, health, is_visible, sort_order)
SELECT s.id, s.name, s.color, c.id, s.source, s.health, s.is_visible, s.id
FROM (
            SELECT 1 AS id, 'K+ Sport 1' AS name, '#00804a' AS color, 'admin.sports' AS category, 'HLS' AS source, 'ok' AS health, TRUE AS is_visible
  UNION ALL SELECT 2, 'K+ Sport 2', '#00804a', 'admin.sports', 'HLS',     'ok',      TRUE
  UNION ALL SELECT 3, 'K+ Cine',    '#b01e8c', 'admin.movies', 'HLS',     'ok',      TRUE
  UNION ALL SELECT 4, 'K+ Action',  '#dd3820', 'admin.movies', 'HLS',     'warn',    TRUE
  UNION ALL SELECT 5, 'K+ Kids',    '#e59400', 'content.kids', 'YouTube', 'ok',      TRUE
  UNION ALL SELECT 6, 'K+ Live',    '#d01028', 'admin.sports', 'HLS',     'unknown', FALSE
) s
JOIN categories c ON c.code = s.category;

-- Ngày tính từ hôm nay (giờ Việt Nam) để lịch mẫu luôn có sự kiện.
SET @today = DATE(UTC_TIMESTAMP() + INTERVAL 7 HOUR);

INSERT INTO schedule_events (channel_id, title, note, starts_at, ends_at, color)
SELECT s.channel_id, s.title, s.note,
       TIMESTAMP(@today + INTERVAL s.day DAY, s.start_time) - INTERVAL 7 HOUR,
       -- Giờ kết thúc không lớn hơn giờ bắt đầu nghĩa là sang ngày hôm sau.
       TIMESTAMP(@today + INTERVAL (s.day + (s.end_time <= s.start_time)) DAY, s.end_time) - INTERVAL 7 HOUR,
       s.color
FROM (
            SELECT -5 AS day, '19:00' AS start_time, '21:00' AS end_time, 1 AS channel_id, 'Aston Villa – Newcastle' AS title, 'content.epl · admin.round2' AS note, '#671e47' AS color
  UNION ALL SELECT -4, '18:30', '20:30', 1, 'Brighton – Fulham',        'content.epl · admin.round2', '#1d4e7a'
  UNION ALL SELECT -4, '21:00', '23:00', 2, 'Everton – Wolves',         'content.epl · admin.round2', '#17408b'
  UNION ALL SELECT -2, '20:00', '22:00', 2, 'LIV Golf Michigan',        'admin.golf',                 '#0f5132'
  UNION ALL SELECT -1, '19:30', '21:30', 1, 'Liverpool – Bournemouth',  'content.epl · admin.round2', '#a4161a'
  UNION ALL SELECT -1, '22:00', '00:00', 2, 'Sunderland – Burnley',     'content.epl · admin.round2', '#8a1020'
  UNION ALL SELECT  0, '02:00', '04:00', 1, 'West Ham – Chelsea',       'content.epl · admin.round2', '#5b2333'
  UNION ALL SELECT  0, '18:30', '20:30', 1, 'Man City – Tottenham',     'content.epl · admin.round2', '#1d4e7a'
  UNION ALL SELECT  0, '21:00', '23:00', 2, 'LIV Golf Michigan',        'admin.golf',                 '#0f5132'
  UNION ALL SELECT  0, '21:00', '23:00', 1, 'Brentford – Aston Villa',  'content.epl · admin.round2', '#8a1020'
  UNION ALL SELECT  0, '23:30', '01:30', 1, 'Arsenal – Leeds United',   'content.epl · admin.round2', '#a4161a'
  UNION ALL SELECT  1, '20:00', '22:00', 1, 'Crystal Palace – Nottingham', 'content.epl · admin.round2', '#17408b'
  UNION ALL SELECT  1, '22:30', '00:30', 1, 'Man United – Arsenal',     'content.epl · admin.round2', '#a4161a'
) s;

INSERT INTO sync_settings (id, is_enabled, interval_minutes) VALUES (1, TRUE, 30);

INSERT INTO sync_sources (name, type, address, category_id, is_automatic)
SELECT s.name, s.type, s.address, c.id, s.is_automatic
FROM (
            SELECT 1 AS ord, 'Formula 1' AS name, 'youtube' AS type, '@Formula1' AS address, 'admin.racing' AS category, TRUE AS is_automatic
  UNION ALL SELECT 2, 'UFC',               'youtube', '@ufc', 'admin.martial',  TRUE
  UNION ALL SELECT 3, 'admin.eplSchedule', 'api',     '',     'admin.football', FALSE
) s
JOIN categories c ON c.code = s.category
ORDER BY s.ord;

INSERT INTO videos (title, category_id, source, status, color, duration_seconds, scheduled_at)
SELECT s.title, c.id, s.source, s.status, s.color, s.duration,
       IF(s.status = 'scheduled', TIMESTAMP(@today, '21:00') - INTERVAL 7 HOUR, NULL)
FROM (
            SELECT 1 AS ord, 'Man City – Tottenham' AS title, 'admin.football' AS category, 'HLS' AS source, 'live' AS status, '#1d4e7a' AS color, CAST(NULL AS UNSIGNED) AS duration
  UNION ALL SELECT 2, 'F1 · content.dutchGp',        'admin.racing',   'YouTube', 'published', '#8a3b12', 516
  UNION ALL SELECT 3, 'UFC 319 · Du Plessis – Chimaev', 'admin.martial', 'YouTube', 'published', '#444444', 737
  UNION ALL SELECT 4, 'content.devilMom',            'content.series', 'MP4',     'draft',     '#6a125c', 1490
  UNION ALL SELECT 5, 'content.detectiveKien',       'content.movies', 'MP4',     'published', '#14453d', 7084
  UNION ALL SELECT 6, 'Arsenal · content.preMatch',  'admin.football', 'YouTube', 'published', '#a4161a', 690
  UNION ALL SELECT 7, 'LIV Golf Michigan',           'admin.golf',     'HLS',     'scheduled', '#0f5132', NULL
  UNION ALL SELECT 8, 'content.wolfoo',              'content.kids',   'YouTube', 'published', '#a86b00', 568
) s
JOIN categories c ON c.code = s.category
ORDER BY s.ord;

INSERT INTO home_settings (id, carousel_seconds, carousel_reverse) VALUES (1, 6, FALSE);

INSERT INTO home_banners (title, image_url, video_id, sort_order) VALUES
  ('LIV Golf Michigan', '/michigan.png',
   (SELECT id FROM videos WHERE title = 'LIV Golf Michigan' LIMIT 1), 1),
  ('content.phoHanoi', '/pho-hanoi.png', NULL, 2);

INSERT INTO home_sections (title, source, category_id, item_limit, sort_order) VALUES
  ('admin.sections', 'categories', NULL, 5, 1),
  ('admin.liveNow',  'live',       NULL, 5, 2),
  ('content.epl',    'category',   (SELECT id FROM categories WHERE code = 'admin.football'), 5, 3),
  ('admin.channels', 'channels',   NULL, 5, 4),
  ('admin.resume',   'history',    NULL, 5, 5);

INSERT INTO shows (title, genre, description, year, rating) VALUES
  ('Chuyện Phố Đêm',     'Drama',    'Những câu chuyện đời thường sau 10 giờ tối.', 2024, 8.2),
  ('Bếp Nhà Vui',        'Ẩm thực',  'Các gia đình thi nấu món quê.',               2025, 7.6),
  ('Đường Đua Tri Thức', 'Gameshow', 'Sinh viên so tài kiến thức theo đội.',        2023, 8.8);

COMMIT;
