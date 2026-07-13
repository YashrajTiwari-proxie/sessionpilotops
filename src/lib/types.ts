export type Role = 'owner' | 'ops_manager' | 'manager' | 'supervisor' | 'employee';

export interface EmployeeCardSettings {
	restaurant_id: string;
	color: string;
	show_role: boolean;
	show_branch: boolean;
	show_phone: boolean;
	show_email: boolean;
	show_employee_code: boolean;
}

export type EmploymentStatus = 'active' | 'on_leave' | 'terminated';

export interface Profile {
	id: string;
	restaurant_id: string | null;
	branch_id: string | null;
	full_name: string;
	role: Role;
	employee_code: string | null;
	phone: string | null;
	avatar_url: string | null;
	employment_status: EmploymentStatus;
	hourly_rate: number | null;
	pin_code: string | null;
	is_platform_admin: boolean;
	is_super_admin: boolean;
	created_at: string;
}

export type RestaurantCountry = 'SE' | 'NL';
export type Currency = 'SEK' | 'EUR';
export type TimeFormat = '24h' | '12h';
export type PlanPeriod = 'monthly' | 'annual';
export type BillingFrequency = 'monthly' | 'annual';

export interface Restaurant {
	id: string;
	owner_id: string;
	name: string;
	country: RestaurantCountry | null;
	legal_name: string | null;
	org_number: string | null;
	kvk_number: string | null;
	address: string | null;
	google_maps_url: string | null;
	employee_limit: number | null;
	branch_limit: number | null;
	plan_tier_id: string | null;
	branch_number: string | null;
	archived_at: string | null;
	archived_by: string | null;
	currency: Currency;
	time_format: TimeFormat;
	is_locked: boolean;
	locked_at: string | null;
	locked_reason: string | null;
	plan_price_amount: number | null;
	plan_price_period: PlanPeriod | null;
	billing_frequency: BillingFrequency | null;
	commitment_months: number | null;
	commitment_start_date: string | null;
	created_at: string;
}

export interface PlanTier {
	id: string;
	name: string;
	sort_order: number;
	branch_limit: number | null;
	employee_limit: number | null;
	created_at: string;
}

export interface CompanySettings {
	id: string;
	legal_name: string;
	address_line1: string | null;
	address_line2: string | null;
	postal_code: string | null;
	city: string | null;
	country: string;
	kvk_number: string | null;
	branch_number: string | null;
	vat_number: string | null;
	bank_name: string | null;
	iban: string | null;
	bic: string | null;
	email: string | null;
	phone: string | null;
	updated_at: string;
}

export type InvoiceStatus = 'unpaid' | 'paid' | 'void';

export interface Invoice {
	id: string;
	invoice_number: string;
	restaurant_id: string;
	period_start: string;
	period_end: string;
	issue_date: string;
	due_date: string | null;
	currency: Currency;
	amount: number;
	status: InvoiceStatus;
	paid_at: string | null;
	paid_by: string | null;
	customer_snapshot: Record<string, unknown>;
	company_snapshot: Record<string, unknown>;
	notes: string | null;
	created_by: string | null;
	created_at: string;
}

export interface RestaurantPlanHistory {
	id: string;
	restaurant_id: string;
	plan_price_amount: number | null;
	plan_price_period: PlanPeriod | null;
	billing_frequency: BillingFrequency | null;
	commitment_months: number | null;
	commitment_start_date: string | null;
	currency: Currency | null;
	changed_by: string | null;
	changed_at: string;
	note: string | null;
}

export interface RestaurantFeatureFlag {
	restaurant_id: string;
	feature_key: string;
	enabled: boolean;
}

export type ContractStatus = 'active' | 'superseded';

export interface Contract {
	id: string;
	restaurant_id: string;
	version: number;
	status: ContractStatus;
	effective_date: string;
	term_end_date: string;
	currency: Currency;
	annual_fee: number;
	employee_limit: number | null;
	licensee_snapshot: Record<string, unknown>;
	licensor_snapshot: Record<string, unknown>;
	note: string | null;
	created_by: string | null;
	created_at: string;
}

export type BranchAreaType = 'kitchen' | 'storage' | 'dining' | 'bar';

export interface Branch {
	id: string;
	restaurant_id: string;
	name: string;
	address: string | null;
	gps_lat: number | null;
	gps_lng: number | null;
	kiosk_token: string;
	created_at: string;
}

export interface BranchArea {
	id: string;
	branch_id: string;
	type: BranchAreaType;
	name: string;
}

export type ChecklistType =
	| 'opening'
	| 'closing'
	| 'kitchen'
	| 'bar'
	| 'cleaning'
	| 'bathroom'
	| 'dining_area'
	| 'delivery_area'
	| 'custom';

export type ChecklistItemType =
	| 'yes_no'
	| 'pass_fail'
	| 'number'
	| 'temperature'
	| 'text'
	| 'image'
	| 'video'
	| 'signature';

export interface Checklist {
	id: string;
	branch_id: string;
	title: string;
	type: ChecklistType;
	is_recurring: boolean;
	recurrence_days: number[] | null;
	default_due_time: string | null;
	created_by: string;
	created_at: string;
}

export interface ChecklistItem {
	id: string;
	checklist_id: string;
	label: string;
	item_type: ChecklistItemType;
	sort_order: number;
	task_template_id: string | null;
}

export type RunStatus = 'pending' | 'completed' | 'overdue';

export interface ChecklistRun {
	id: string;
	checklist_id: string;
	branch_id: string;
	assigned_to: string | null;
	status: RunStatus;
	due_at: string | null;
	run_date: string | null;
	completed_at: string | null;
	created_at: string;
}

export interface ChecklistResponse {
	id: string;
	run_id: string;
	item_id: string;
	value_json: Record<string, unknown>;
	photo_path: string | null;
}

export interface Sop {
	id: string;
	restaurant_id: string;
	title: string;
	description: string | null;
	version: number;
	attachments: { name: string; path: string }[];
	created_by: string;
	created_at: string;
}

export interface SopAcknowledgement {
	id: string;
	sop_id: string;
	profile_id: string;
	acknowledged_at: string;
}

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'pending' | 'completed' | 'overdue';

export interface Task {
	id: string;
	restaurant_id: string;
	branch_id: string | null;
	title: string;
	description: string | null;
	assigned_to: string | null;
	priority: TaskPriority;
	deadline: string | null;
	recurring_rule: string | null;
	category: string | null;
	status: TaskStatus;
	photo_path: string | null;
	parent_task_id: string | null;
	created_by: string;
	created_at: string;
}

export type TemperatureArea = 'freezer' | 'fridge' | 'cooked_food' | 'oil';

export interface TemperatureLog {
	id: string;
	branch_id: string;
	area: TemperatureArea;
	value_c: number;
	recorded_by: string;
	is_critical: boolean;
	created_at: string;
}

export type InventoryCategory = 'ingredient' | 'packaging' | 'consumable' | 'chemical';

export interface InventoryItem {
	id: string;
	branch_id: string;
	name: string;
	category: InventoryCategory;
	current_stock: number;
	min_stock: number;
	unit: string;
	expiry_date: string | null;
	supplier: string | null;
	batch_number: string | null;
	created_at: string;
}

export type InventoryTransactionType = 'purchase' | 'use' | 'waste' | 'adjust';

export interface InventoryTransaction {
	id: string;
	item_id: string;
	type: InventoryTransactionType;
	quantity: number;
	created_by: string;
	created_at: string;
}

export interface WasteLog {
	id: string;
	branch_id: string;
	item_id: string | null;
	reason: string;
	weight_kg: number;
	cost: number | null;
	employee_id: string;
	photo_path: string | null;
	created_at: string;
}

export type AttendanceMethod = 'gps' | 'qr' | 'nfc' | 'pin';
export type AttendanceStatus = 'normal' | 'late' | 'early_leave';

export interface Attendance {
	id: string;
	profile_id: string;
	branch_id: string;
	clock_in: string;
	clock_out: string | null;
	method: AttendanceMethod;
	status: AttendanceStatus;
}

export interface Shift {
	id: string;
	branch_id: string;
	profile_id: string;
	position: string;
	station: string | null;
	start_time: string;
	end_time: string;
	status: string;
	job_role_id: string | null;
	requirement_id: string | null;
}

export type LeaveStatus = 'pending' | 'approved' | 'rejected';

export interface LeaveRequest {
	id: string;
	profile_id: string;
	type: string;
	start_date: string;
	end_date: string;
	status: LeaveStatus;
	approved_by: string | null;
	created_at: string;
}

export interface AiSummary {
	id: string;
	restaurant_id: string;
	period_start: string;
	period_end: string;
	content: string;
	generated_at: string;
}

export interface JobRole {
	id: string;
	restaurant_id: string;
	name: string;
	created_at: string;
}

export interface EmployeeJobRole {
	profile_id: string;
	job_role_id: string;
	assigned_at: string;
}

export interface TaskTemplate {
	id: string;
	restaurant_id: string;
	title: string;
	description: string | null;
	category: string | null;
	default_priority: TaskPriority;
	created_by: string;
	created_at: string;
}

export interface Responsibility {
	id: string;
	restaurant_id: string;
	name: string;
	description: string | null;
	created_by: string;
	created_at: string;
}

export interface Course {
	id: string;
	restaurant_id: string;
	title: string;
	description: string | null;
	created_by: string;
	created_at: string;
}

export interface CourseLesson {
	id: string;
	course_id: string;
	title: string;
	video_url: string;
	sort_order: number;
}

export interface CourseLessonProgress {
	id: string;
	lesson_id: string;
	profile_id: string;
	completed_at: string;
}

export interface Announcement {
	id: string;
	restaurant_id: string;
	title: string;
	body: string | null;
	pinned: boolean;
	urgent: boolean;
	photo_path: string | null;
	created_by: string;
	created_at: string;
}

export interface AnnouncementReaction {
	id: string;
	announcement_id: string;
	profile_id: string;
	created_at: string;
}

export interface AnnouncementComment {
	id: string;
	announcement_id: string;
	parent_comment_id: string | null;
	profile_id: string;
	body: string;
	created_at: string;
}

export type IncidentType = 'incident' | 'near_miss' | 'customer_complaint' | 'equipment_failure' | 'food_contamination';
export type IncidentSeverity = 'low' | 'medium' | 'high';
export type IncidentStatus = 'open' | 'in_review' | 'resolved';

export interface Incident {
	id: string;
	restaurant_id: string;
	branch_id: string | null;
	type: IncidentType;
	severity: IncidentSeverity;
	status: IncidentStatus;
	description: string;
	photo_path: string | null;
	reported_by: string;
	assigned_to: string | null;
	created_at: string;
	resolved_at: string | null;
}

export type ChatConversationType = 'team' | 'direct' | 'shift';

export interface ChatConversation {
	id: string;
	restaurant_id: string;
	type: ChatConversationType;
	branch_id: string | null;
	shift_date: string | null;
	created_by: string | null;
	created_at: string;
}

export interface ChatConversationMember {
	conversation_id: string;
	profile_id: string;
	joined_at: string;
}

export interface ChatMessage {
	id: string;
	conversation_id: string;
	sender_id: string;
	body: string | null;
	photo_path: string | null;
	created_at: string;
}

export interface ShiftRequirement {
	id: string;
	branch_id: string;
	requirement_date: string;
	job_role_id: string | null;
	count_needed: number;
	start_time: string;
	end_time: string;
	station: string | null;
	created_at: string;
}

export type ShiftRequestStatus = 'pending' | 'approved' | 'rejected';

export interface ShiftRequest {
	id: string;
	requirement_id: string;
	profile_id: string;
	status: ShiftRequestStatus;
	responded_by: string | null;
	responded_at: string | null;
	created_at: string;
}

export type InventoryRequestReason = 'missing' | 'wasted' | 'other';
export type InventoryRequestStatus = 'pending' | 'completed';

export interface InventoryRequest {
	id: string;
	restaurant_id: string;
	branch_id: string | null;
	item_name: string;
	quantity: number;
	unit: string;
	reason: InventoryRequestReason;
	note: string | null;
	status: InventoryRequestStatus;
	requested_by: string;
	requested_at: string;
	completed_by: string | null;
	completed_at: string | null;
}

export interface BranchHours {
	branch_id: string;
	day_of_week: number;
	is_closed: boolean;
	open_time: string | null;
	close_time: string | null;
}

export type HolidayType = 'closed' | 'half_day' | 'custom_hours';

export interface Holiday {
	id: string;
	restaurant_id: string;
	branch_id: string | null;
	date: string;
	name: string;
	type: HolidayType;
	custom_open_time: string | null;
	custom_close_time: string | null;
	created_by: string | null;
	created_at: string;
}
