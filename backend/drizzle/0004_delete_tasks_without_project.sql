-- Custom SQL migration file, put your code below! --
-- The next migration makes tasks.project_id required. The tasks from
-- before there were projects belong to none, so they are removed.
DELETE FROM "tasks";
