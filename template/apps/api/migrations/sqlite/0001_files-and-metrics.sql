CREATE TABLE `host_metrics` (
	`id` text PRIMARY KEY NOT NULL,
	`host` text NOT NULL,
	`at` integer NOT NULL,
	`cpu` integer NOT NULL,
	`memory` integer NOT NULL,
	`disk` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `host_metrics_host_at_idx` ON `host_metrics` (`host`,`at`);--> statement-breakpoint
ALTER TABLE `files` ADD `purpose` text DEFAULT 'file' NOT NULL;--> statement-breakpoint
ALTER TABLE `files` ADD `status` text DEFAULT 'ready' NOT NULL;--> statement-breakpoint
ALTER TABLE `files` ADD `staff_id` text;--> statement-breakpoint
ALTER TABLE `files` ADD `user_id` text;