CREATE TABLE `staff_todos` (
	`id` text PRIMARY KEY NOT NULL,
	`staff_id` text NOT NULL,
	`title` text NOT NULL,
	`done` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`staff_id`) REFERENCES `staff`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `staff_todos_staff_idx` ON `staff_todos` (`staff_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `posts` ADD `category` text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE INDEX `audit_logs_staff_created_idx` ON `audit_logs` (`staff_id`,`created_at`);