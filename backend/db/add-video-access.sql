-- Chạy một lần cho database đã tạo trước khi có cột quyền xem của video:
-- sqlcmd -S .\SQLEXPRESS -E -b -f 65001 -i backend/db/add-video-access.sql
USE [tv_channel];
GO
IF COL_LENGTH('dbo.videos', 'access') IS NULL
  ALTER TABLE dbo.videos ADD access NVARCHAR(10) NULL
    CHECK (access IN (N'free',N'sports',N'movies',N'kids',N'hbo'));
