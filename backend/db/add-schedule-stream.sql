-- Chạy một lần cho database đã tạo trước khi lịch phát sóng có nguồn phát riêng:
-- sqlcmd -S .\SQLEXPRESS -E -b -f 65001 -i backend/db/add-schedule-stream.sql
USE [tv_channel];
GO
IF COL_LENGTH('dbo.schedule_events', 'stream_url') IS NULL
  ALTER TABLE dbo.schedule_events ADD stream_url NVARCHAR(2048) NULL;
