export type UserRole = "customer" | "vendor" | "admin";

export type User = {
  id: string | number;
  email: string;
  full_name: string;
  role: UserRole | string;
  is_active?: boolean;
  vendor_status?: string | null;
  created_at?: string;
};

export type AdminSummary = {
  customers: number;
  vendors: number;
  pending_vendors: number;
  projects: number;
  documents: number;
  marketplace: { available: boolean; listing_count: number | null; message: string };
  recent_activity: { id: string; kind: string; action: string; message: string; actor?: string | null; created_at: string }[];
};

export type AdminProject = {
  id: string; name: string; status: string; owner_id: string; owner_name: string;
  owner_email: string; created_at: string; document_count: number;
};

export type AdminDocument = {
  id: string; project_id: string; project_name: string; owner_email: string;
  file_name: string; file_type: string; document_kind: string; status: string;
  verification_status: string; uploaded_at: string; page_count: number | null;
  error_message: string | null;
};

export type AdminAudit = {
  id: string; admin_id: string; admin_email: string; action: string;
  target_type: string; target_id: string; details: Record<string, unknown> | null;
  created_at: string;
};

export type LoginPayload = {
  email: string;
  password: string;
};

export type LoginResponse = {
  access_token: string;
  token_type?: string;
};

export type RegisterPayload = {
  email: string;
  password: string;
  full_name: string;
  role: "customer" | "vendor";
};

export type ProjectStatus =
  | "draft"
  | "analyzing"
  | "estimated"
  | "sourcing"
  | "quoted"
  | "closed";

export type Project = {
  id: string | number;
  name: string;
  description?: string | null;
  location?: string | null;
  budget_cap?: number | null;
  status?: ProjectStatus | string | null;
  owner_id?: string | number | null;
  created_at?: string | null;
  updated_at?: string | null;
  document_count?: number | null;
};

export type ProjectCreatePayload = {
  name: string;
  description?: string;
  location?: string;
  budget_cap?: number | null;
};

export type ProjectPatchPayload = {
  name?: string;
  description?: string;
  location?: string;
  budget_cap?: number | null;
  status?: string;
};

export type DocumentStatus = "pending" | "processing" | "processed" | "failed";

export type DocumentKind =
  | "drawing"
  | "specification"
  | "existing_boq"
  | "other";

export type VerificationStatus = "unverified" | "needs_review" | "verified";

export type DocumentOut = {
  id: string | number;
  project_id?: string | number | null;
  file_name: string;
  file_type: string;
  status: DocumentStatus | string;
  uploaded_at: string;
  document_kind?: DocumentKind | string | null;
  verification_status?: VerificationStatus | string | null;
  page_count?: number | null;
  error?: string | null;
  error_message?: string | null;
  errors?: unknown;
  parse_metadata?: Record<string, unknown> | null;
};

export type DocumentChunk = {
  id: string | number;
  chunk_index: number;
  content: string;
  metadata?: Record<string, unknown> | null;
  has_embedding?: boolean | null;
};

export type ActivityEvent = {
  id: string | number;
  project_id?: string | number | null;
  event_type: string;
  message: string;
  created_at: string;
  actor_email?: string | null;
  metadata?: Record<string, unknown> | null;
};

export type EstimationLine = {
  description: string;
  unit?: string | null;
  quantity?: number | null;
  rate?: number | null;
  amount?: number | null;
};

export type EstimationResult = {
  status: "pending" | "unavailable" | "ready" | string;
  engine?: string | null;
  reason?: string | null;
  lines: EstimationLine[];
  missing_data?: string[];
  verification_status?: VerificationStatus | string | null;
  requested_at?: string | null;
};

export type AiStatus = {
  connected: boolean;
  provider?: string | null;
  message: string;
};

export type ApiErrorBody = {
  detail?: unknown;
  message?: unknown;
  error?: unknown;
};

export type VendorProfile = {
  user_id: string;
  business_name: string;
  contact_person: string;
  phone: string;
  business_address: string;
  coverage_areas: string[];
  description: string;
  business_type: string;
  categories: string[];
  verification_documents: string[];
  approval_status: "pending" | "approved" | "rejected" | "suspended" | string;
  updated_at: string;
};

export type VendorProduct = {
  id: string;
  vendor_id: string;
  name: string;
  category: string;
  description: string;
  unit: string;
  price: number;
  stock_quantity: number | null;
  availability: string;
  coverage_areas: string[];
  image_reference: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type VendorService = {
  id: string;
  vendor_id: string;
  title: string;
  category: string;
  description: string;
  pricing_model: string;
  price: number | null;
  unit: string;
  availability: string;
  coverage_areas: string[];
  image_reference: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type VendorDashboard = {
  profile: VendorProfile;
  active_products: number;
  active_services: number;
  pending_rfqs: number | null;
  quotations_submitted: number | null;
  orders_received: number | null;
  service_bookings: number | null;
  recent_activity: { type: string; label: string; item_name: string; created_at: string }[];
};
