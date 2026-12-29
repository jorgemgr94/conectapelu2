CREATE INDEX "adoption_requests_organization_idx" ON "adoption_requests" USING btree ("organization_id","created_at","id");--> statement-breakpoint
CREATE INDEX "adoption_requests_user_idx" ON "adoption_requests" USING btree ("user_id","created_at","id");--> statement-breakpoint
CREATE INDEX "adoption_requests_pet_idx" ON "adoption_requests" USING btree ("pet_id");--> statement-breakpoint
CREATE INDEX "notifications_user_idx" ON "notifications" USING btree ("user_id","created_at","id");--> statement-breakpoint
CREATE INDEX "organization_members_organization_idx" ON "organization_members" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "pets_organization_idx" ON "pets" USING btree ("organization_id","created_at","id");--> statement-breakpoint
CREATE INDEX "pets_catalog_idx" ON "pets" USING btree ("created_at","id") WHERE "pets"."status" = 'active' and "pets"."archived_at" is null;--> statement-breakpoint
CREATE INDEX "sponsorships_organization_idx" ON "sponsorships" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "sponsorships_user_idx" ON "sponsorships" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sponsorships_pet_idx" ON "sponsorships" USING btree ("pet_id");