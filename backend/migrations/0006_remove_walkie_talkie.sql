-- Remove Caller data without changing shared device or widget records.
DELETE FROM device_widgets WHERE widget_key = 'walkie_talkie';
DROP TABLE IF EXISTS walkie_assignments;
DROP TABLE IF EXISTS walkie_device_codes;
DROP TABLE IF EXISTS walkie_device_members;
DROP TABLE IF EXISTS walkie_devices;
DROP TABLE IF EXISTS walkie_groups;
DROP TABLE IF EXISTS walkie_rate_limits;
