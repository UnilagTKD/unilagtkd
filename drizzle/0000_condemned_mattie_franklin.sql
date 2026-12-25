CREATE TYPE "public"."announcement_audience" AS ENUM('all', 'students', 'coaches', 'exco');--> statement-breakpoint
CREATE TYPE "public"."application_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."exco_position" AS ENUM('president', 'vice_president', 'general_secretary', 'treasurer', 'welfare_officer');--> statement-breakpoint
CREATE TYPE "public"."gallery_category" AS ENUM('training', 'demo', 'tournament');--> statement-breakpoint
CREATE TYPE "public"."grading_outcome" AS ENUM('pending', 'distinction', 'pass', 'fail', 'absent', 'withdrawn');--> statement-breakpoint
CREATE TYPE "public"."grading_request_status" AS ENUM('pending', 'accepted', 'declined');--> statement-breakpoint
CREATE TYPE "public"."grading_status" AS ENUM('scheduled', 'in_progress', 'published', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."insight_category" AS ENUM('training', 'competition', 'club_news', 'wellness');--> statement-breakpoint
CREATE TYPE "public"."leadership_category" AS ENUM('head_coach', 'assistant_coach', 'exco');--> statement-breakpoint
CREATE TYPE "public"."leave_reason" AS ENUM('injury', 'illness', 'academics', 'travel', 'personal');--> statement-breakpoint
CREATE TYPE "public"."leave_status" AS ENUM('pending', 'approved', 'rejected', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."medal" AS ENUM('gold', 'silver', 'bronze');--> statement-breakpoint
CREATE TYPE "public"."membership_category" AS ENUM('undergraduate', 'postgraduate', 'alumni', 'non_student', 'staff');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('student', 'coach', 'exco', 'alumni', 'admin');--> statement-breakpoint
CREATE TYPE "public"."user_status" AS ENUM('active', 'inactive');--> statement-breakpoint
CREATE TABLE "achievements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"athlete_name" varchar(255) NOT NULL,
	"matric_no" varchar(100),
	"sex" varchar(20),
	"course" varchar(150),
	"level" varchar(20),
	"medal" "medal" NOT NULL,
	"competition_name" varchar(255) NOT NULL,
	"competition_date" date NOT NULL,
	"venue" varchar(255),
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "achievements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "announcements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(255) NOT NULL,
	"body" text NOT NULL,
	"audience" "announcement_audience" DEFAULT 'all' NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "announcements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "applications" (
	"surname" varchar(100),
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"graduation_year" varchar(4),
	"institution" varchar(200),
	"occupation" varchar(150),
	"membership_category" "membership_category" NOT NULL,
	"photo_data" text,
	"username" varchar(50),
	"full_name" varchar(255) NOT NULL,
	"matric_or_staff_no" varchar(100),
	"utme_jamb_no" varchar(50),
	"department" varchar(150) NOT NULL,
	"faculty" varchar(150) NOT NULL,
	"level_year" varchar(20),
	"gender" varchar(20) NOT NULL,
	"dob" date NOT NULL,
	"phone" varchar(30) NOT NULL,
	"email" varchar(255) NOT NULL,
	"address" text NOT NULL,
	"blood_group" varchar(10),
	"genotype" varchar(10),
	"allergies" text,
	"chronic_conditions" text,
	"recent_injuries" text,
	"emergency_contact_name" varchar(150) NOT NULL,
	"emergency_contact_relationship" varchar(100) NOT NULL,
	"emergency_contact_phone" varchar(30) NOT NULL,
	"alt_phone" varchar(30),
	"prior_training" boolean DEFAULT false NOT NULL,
	"belt_grade" varchar(50),
	"affiliated_club" varchar(150),
	"sub_committee_pref_1_id" uuid,
	"sub_committee_pref_2_id" uuid,
	"sub_committee_pref_3_id" uuid,
	"statement_of_purpose" text NOT NULL,
	"waiver_risk_ack" boolean DEFAULT false NOT NULL,
	"waiver_release_ack" boolean DEFAULT false NOT NULL,
	"waiver_medical_ack" boolean DEFAULT false NOT NULL,
	"waiver_media_consent" boolean DEFAULT false NOT NULL,
	"waiver_signature_name" varchar(255) NOT NULL,
	"waiver_signature_date" date NOT NULL,
	"guardian_name" varchar(255),
	"guardian_signature" varchar(255),
	"semester_label" varchar(150),
	"semester_dues" numeric(10, 2),
	"payment_receipt_data" text,
	"admission_payment_reference" varchar(200),
	"admission_payment_status" varchar(20) DEFAULT 'pending' NOT NULL,
	"admission_payment_reviewed_by" uuid,
	"admission_payment_reviewed_at" timestamp with time zone,
	"admission_payment_review_note" text,
	"tracking_token_hash" varchar(255),
	"tracking_token_expires" timestamp with time zone,
	"status" "application_status" DEFAULT 'pending' NOT NULL,
	"admin_notes" text,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"setup_token" varchar(255),
	"setup_token_expires" timestamp with time zone,
	"user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "applications_setup_token_unique" UNIQUE("setup_token")
);
--> statement-breakpoint
ALTER TABLE "applications" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "attendance" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"session_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"present" boolean DEFAULT true NOT NULL,
	"marked_by" uuid,
	"marked_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attendance" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "attendance_period_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"period_id" uuid NOT NULL,
	"user_id" uuid,
	"name" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL,
	"role" "role" NOT NULL,
	"belt_grade" varchar(50),
	"stats" jsonb NOT NULL,
	"history" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attendance_period_snapshots" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "attendance_periods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(150) NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date,
	"notes" text,
	"opened_by" uuid,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_by" uuid,
	"closed_at" timestamp with time zone,
	CONSTRAINT "attendance_period_dates" CHECK ("attendance_periods"."ends_on" is null or "attendance_periods"."ends_on" >= "attendance_periods"."starts_on")
);
--> statement-breakpoint
ALTER TABLE "attendance_periods" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "club_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "club_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "contact_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(150) NOT NULL,
	"email" varchar(255) NOT NULL,
	"subject" varchar(255),
	"message" text NOT NULL,
	"read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "contact_messages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "dues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"period_label" varchar(100) NOT NULL,
	"grading_id" uuid,
	"grading_request_id" uuid,
	"amount" numeric(10, 2) NOT NULL,
	"paid" boolean DEFAULT false NOT NULL,
	"paid_at" timestamp with time zone,
	"receipt_no" varchar(100),
	"recorded_by" uuid,
	"payment_claimed" boolean DEFAULT false NOT NULL,
	"payment_claimed_at" timestamp with time zone,
	"payment_reference" varchar(150),
	"payment_receipt_data" text,
	"payment_declined_at" timestamp with time zone,
	"payment_declined_by" uuid,
	"payment_decline_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dues" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "gallery_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"image_url" text NOT NULL,
	"caption" varchar(255),
	"category" "gallery_category" DEFAULT 'training' NOT NULL,
	"uploaded_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "gallery_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "grading_candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"grading_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"from_rank" varchar(30) NOT NULL,
	"to_belt" varchar(20) NOT NULL,
	"awarded_rank" varchar(30),
	"score_hand_techniques" integer,
	"score_kicks" integer,
	"score_stances" integer,
	"score_combinations" integer,
	"score_basics" integer,
	"score_poomsae" integer,
	"score_kyorugi" integer,
	"score_kyukpa" integer,
	"score_hoshinsul" integer,
	"score_theory" integer,
	"score_courtesy" integer,
	"score_conduct" integer,
	"score_leadership" integer,
	"score_attitude" integer,
	"score_attendance" integer,
	"total_score" numeric(5, 2),
	"outcome" "grading_outcome" DEFAULT 'pending' NOT NULL,
	"examiner_notes" text,
	"eligibility_override_reason" text,
	"examined_by" uuid,
	"examined_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "grading_candidates_grading_user_unique" UNIQUE("grading_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "grading_candidates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "grading_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(255) NOT NULL,
	"date" date NOT NULL,
	"location" varchar(255),
	"notes" text,
	"status" "grading_status" DEFAULT 'scheduled' NOT NULL,
	"fee" numeric(10, 2),
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_by" uuid,
	"published_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "grading_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "grading_examiner_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"grading_id" uuid NOT NULL,
	"examiner_name" varchar(255) NOT NULL,
	"examiner_email" varchar(255) NOT NULL,
	"is_chief_examiner" boolean DEFAULT false NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "grading_examiner_invites_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "grading_examiner_invites" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "grading_examiner_marks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"invite_id" uuid NOT NULL,
	"candidate_id" uuid NOT NULL,
	"score_basics" integer,
	"score_poomsae" integer,
	"score_kyorugi" integer,
	"score_kyukpa" integer,
	"score_hoshinsul" integer,
	"score_theory" integer,
	"notes" text,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "grading_examiner_marks_invite_candidate_unique" UNIQUE("invite_id","candidate_id")
);
--> statement-breakpoint
ALTER TABLE "grading_examiner_marks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "grading_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"target_belt_id" varchar(20) NOT NULL,
	"note" text,
	"status" "grading_request_status" DEFAULT 'pending' NOT NULL,
	"review_note" text,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"grading_candidate_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "grading_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "grading_windows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"opens_at" date NOT NULL,
	"closes_at" date NOT NULL,
	"note" text,
	"opened_by" uuid,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_by" uuid,
	"closed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "grading_windows" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "insights" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(255) NOT NULL,
	"slug" varchar(255) NOT NULL,
	"excerpt" text NOT NULL,
	"body" text NOT NULL,
	"cover_image_url" text,
	"category" "insight_category" DEFAULT 'club_news' NOT NULL,
	"author_name" varchar(150),
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "insights_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "insights" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "leadership" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"title" varchar(150) NOT NULL,
	"category" "leadership_category" NOT NULL,
	"sub_committee_id" uuid,
	"bio" text,
	"photo_url" text,
	"display_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "leadership" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "leave_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"reason_category" "leave_reason" NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"details" text NOT NULL,
	"status" "leave_status" DEFAULT 'pending' NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"review_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "leave_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "medical_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"blood_group" varchar(10),
	"genotype" varchar(10),
	"allergies" text,
	"chronic_conditions" text,
	"recent_injuries" text,
	"emergency_contact_name" varchar(150),
	"emergency_contact_relationship" varchar(100),
	"emergency_contact_phone" varchar(30),
	"alt_phone" varchar(30),
	CONSTRAINT "medical_records_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
ALTER TABLE "medical_records" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "member_profiles" (
	"graduation_year" varchar(4),
	"institution" varchar(200),
	"occupation" varchar(150),
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"surname" varchar(100),
	"user_id" uuid NOT NULL,
	"full_name" varchar(255) NOT NULL,
	"membership_category" "membership_category" NOT NULL,
	"matric_or_staff_no" varchar(100),
	"department" varchar(150),
	"faculty" varchar(150),
	"level_year" varchar(20),
	"gender" varchar(20),
	"dob" date,
	"phone" varchar(30),
	"address" text,
	"belt_grade" varchar(50),
	"rank_attained_at" date,
	"affiliated_club" varchar(150),
	"assigned_sub_committee_id" uuid,
	"avatar_url" text,
	"signature_url" text,
	CONSTRAINT "member_profiles_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
ALTER TABLE "member_profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "membership_fitness" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"jumping_jacks" integer NOT NULL,
	"push_ups" integer NOT NULL,
	"sit_ups" integer NOT NULL,
	"burpees" integer NOT NULL,
	"shuttle_passed" boolean NOT NULL,
	"validated_by" uuid,
	"validated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "membership_fitness" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "monthly_report_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"report_id" uuid NOT NULL,
	"email" varchar(255) NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"claimed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "monthly_report_deliveries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "monthly_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"month" varchar(7) NOT NULL,
	"summary" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "monthly_reports_month_unique" UNIQUE("month")
);
--> statement-breakpoint
ALTER TABLE "monthly_reports" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"event_key" text NOT NULL,
	"title" varchar(200) NOT NULL,
	"message" text NOT NULL,
	"href" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone,
	"email_status" varchar(20) DEFAULT 'pending' NOT NULL,
	"email_attempts" integer DEFAULT 0 NOT NULL,
	"email_claimed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "profile_change_requests" (
	"member_note" text,
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"before" jsonb NOT NULL,
	"proposed" jsonb NOT NULL,
	"approvals" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_by" uuid,
	"reviewed_at" timestamp with time zone,
	"review_note" text
);
--> statement-breakpoint
ALTER TABLE "profile_change_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "security_rate_limits" (
	"key_hash" varchar(64) PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"reset_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
ALTER TABLE "security_rate_limits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sub_committees" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(150) NOT NULL,
	"description" text
);
--> statement-breakpoint
ALTER TABLE "sub_committees" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "training_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"period_id" uuid NOT NULL,
	"title" varchar(255) NOT NULL,
	"date" date NOT NULL,
	"start_time" varchar(10),
	"end_time" varchar(10),
	"location" varchar(255),
	"description" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "training_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"username" varchar(50),
	"password_hash" text,
	"role" "role" DEFAULT 'student' NOT NULL,
	"exco_position" "exco_position",
	"status" "user_status" DEFAULT 'active' NOT NULL,
	"reset_requested_at" timestamp with time zone,
	"reset_token" varchar(255),
	"reset_token_expires" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_reset_token_unique" UNIQUE("reset_token")
);
--> statement-breakpoint
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "achievements" ADD CONSTRAINT "achievements_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "announcements" ADD CONSTRAINT "announcements_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_sub_committee_pref_1_id_sub_committees_id_fk" FOREIGN KEY ("sub_committee_pref_1_id") REFERENCES "public"."sub_committees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_sub_committee_pref_2_id_sub_committees_id_fk" FOREIGN KEY ("sub_committee_pref_2_id") REFERENCES "public"."sub_committees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_sub_committee_pref_3_id_sub_committees_id_fk" FOREIGN KEY ("sub_committee_pref_3_id") REFERENCES "public"."sub_committees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_admission_payment_reviewed_by_users_id_fk" FOREIGN KEY ("admission_payment_reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_session_id_training_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."training_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance" ADD CONSTRAINT "attendance_marked_by_users_id_fk" FOREIGN KEY ("marked_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_period_snapshots" ADD CONSTRAINT "attendance_period_snapshots_period_id_attendance_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."attendance_periods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_period_snapshots" ADD CONSTRAINT "attendance_period_snapshots_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_periods" ADD CONSTRAINT "attendance_periods_opened_by_users_id_fk" FOREIGN KEY ("opened_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_periods" ADD CONSTRAINT "attendance_periods_closed_by_users_id_fk" FOREIGN KEY ("closed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dues" ADD CONSTRAINT "dues_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dues" ADD CONSTRAINT "dues_grading_id_grading_events_id_fk" FOREIGN KEY ("grading_id") REFERENCES "public"."grading_events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dues" ADD CONSTRAINT "dues_grading_request_id_grading_requests_id_fk" FOREIGN KEY ("grading_request_id") REFERENCES "public"."grading_requests"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dues" ADD CONSTRAINT "dues_recorded_by_users_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dues" ADD CONSTRAINT "dues_payment_declined_by_users_id_fk" FOREIGN KEY ("payment_declined_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gallery_items" ADD CONSTRAINT "gallery_items_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grading_candidates" ADD CONSTRAINT "grading_candidates_grading_id_grading_events_id_fk" FOREIGN KEY ("grading_id") REFERENCES "public"."grading_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grading_candidates" ADD CONSTRAINT "grading_candidates_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grading_candidates" ADD CONSTRAINT "grading_candidates_examined_by_users_id_fk" FOREIGN KEY ("examined_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grading_events" ADD CONSTRAINT "grading_events_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grading_events" ADD CONSTRAINT "grading_events_published_by_users_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grading_examiner_invites" ADD CONSTRAINT "grading_examiner_invites_grading_id_grading_events_id_fk" FOREIGN KEY ("grading_id") REFERENCES "public"."grading_events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grading_examiner_invites" ADD CONSTRAINT "grading_examiner_invites_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grading_examiner_marks" ADD CONSTRAINT "grading_examiner_marks_invite_id_grading_examiner_invites_id_fk" FOREIGN KEY ("invite_id") REFERENCES "public"."grading_examiner_invites"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grading_examiner_marks" ADD CONSTRAINT "grading_examiner_marks_candidate_id_grading_candidates_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."grading_candidates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grading_requests" ADD CONSTRAINT "grading_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grading_requests" ADD CONSTRAINT "grading_requests_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grading_requests" ADD CONSTRAINT "grading_requests_grading_candidate_id_grading_candidates_id_fk" FOREIGN KEY ("grading_candidate_id") REFERENCES "public"."grading_candidates"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grading_windows" ADD CONSTRAINT "grading_windows_opened_by_users_id_fk" FOREIGN KEY ("opened_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grading_windows" ADD CONSTRAINT "grading_windows_closed_by_users_id_fk" FOREIGN KEY ("closed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "insights" ADD CONSTRAINT "insights_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leadership" ADD CONSTRAINT "leadership_sub_committee_id_sub_committees_id_fk" FOREIGN KEY ("sub_committee_id") REFERENCES "public"."sub_committees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leave_requests" ADD CONSTRAINT "leave_requests_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medical_records" ADD CONSTRAINT "medical_records_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_profiles" ADD CONSTRAINT "member_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_profiles" ADD CONSTRAINT "member_profiles_assigned_sub_committee_id_sub_committees_id_fk" FOREIGN KEY ("assigned_sub_committee_id") REFERENCES "public"."sub_committees"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membership_fitness" ADD CONSTRAINT "membership_fitness_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membership_fitness" ADD CONSTRAINT "membership_fitness_validated_by_users_id_fk" FOREIGN KEY ("validated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "monthly_report_deliveries" ADD CONSTRAINT "monthly_report_deliveries_report_id_monthly_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."monthly_reports"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile_change_requests" ADD CONSTRAINT "profile_change_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile_change_requests" ADD CONSTRAINT "profile_change_requests_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_period_id_attendance_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."attendance_periods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "applications_user_id_idx" ON "applications" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "attendance_session_id_idx" ON "attendance" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "attendance_user_id_idx" ON "attendance" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_period_snapshot_member_idx" ON "attendance_period_snapshots" USING btree ("period_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_periods_one_open_idx" ON "attendance_periods" USING btree ((1)) WHERE "attendance_periods"."closed_at" is null;--> statement-breakpoint
CREATE INDEX "dues_user_id_idx" ON "dues" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "dues_grading_id_idx" ON "dues" USING btree ("grading_id");--> statement-breakpoint
CREATE UNIQUE INDEX "dues_grading_request_id_unique" ON "dues" USING btree ("grading_request_id") WHERE "dues"."grading_request_id" is not null;--> statement-breakpoint
CREATE INDEX "dues_claimed_paid_idx" ON "dues" USING btree ("payment_claimed","paid");--> statement-breakpoint
CREATE INDEX "dues_paid_idx" ON "dues" USING btree ("paid");--> statement-breakpoint
CREATE INDEX "grading_examiner_invites_grading_id_idx" ON "grading_examiner_invites" USING btree ("grading_id");--> statement-breakpoint
CREATE INDEX "grading_examiner_marks_candidate_id_idx" ON "grading_examiner_marks" USING btree ("candidate_id");--> statement-breakpoint
CREATE INDEX "grading_requests_user_id_idx" ON "grading_requests" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "monthly_delivery_report_email_idx" ON "monthly_report_deliveries" USING btree ("report_id","email");--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_event_user_idx" ON "notifications" USING btree ("event_key","user_id");--> statement-breakpoint
CREATE INDEX "notifications_user_date_idx" ON "notifications" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "profile_change_requests_user_idx" ON "profile_change_requests" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "profile_change_requests_one_pending_idx" ON "profile_change_requests" USING btree ("user_id") WHERE "profile_change_requests"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "security_rate_limits_expiry_idx" ON "security_rate_limits" USING btree ("reset_at");--> statement-breakpoint
CREATE INDEX "training_sessions_period_idx" ON "training_sessions" USING btree ("period_id");--> statement-breakpoint
CREATE INDEX "users_role_idx" ON "users" USING btree ("role");--> statement-breakpoint
CREATE POLICY "server_only" ON "achievements" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "announcements" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "applications" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "attendance" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "attendance_period_snapshots" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "attendance_periods" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "club_settings" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "contact_messages" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "dues" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "gallery_items" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "grading_candidates" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "grading_events" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "grading_examiner_invites" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "grading_examiner_marks" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "grading_requests" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "grading_windows" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "insights" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "leadership" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "leave_requests" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "medical_records" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "member_profiles" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "membership_fitness" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "monthly_report_deliveries" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "monthly_reports" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "notifications" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "profile_change_requests" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "security_rate_limits" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "sub_committees" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "training_sessions" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "server_only" ON "users" AS RESTRICTIVE FOR ALL TO public USING (false) WITH CHECK (false);