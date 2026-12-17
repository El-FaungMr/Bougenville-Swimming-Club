export type InformationTarget = "public" | "guardian" | "both";
export type InformationStatus = "draft" | "published";

export interface InformationItem {
  id: string;
  title: string;
  category: string;
  publishDate: string;
  expiresAt?: string | null; // YYYY-MM-DD
  content: string;
  status: InformationStatus;
  target: InformationTarget;
  photoUrl?: string | null;
  pdfUrl?: string | null;
  pdfLabel?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface InformationFormInput {
  title: string;
  category: string;
  publishDate: string;
  expiresAt?: string | null;
  content: string;
  status: InformationStatus;
  target: InformationTarget;
  photoUrl?: string | null;
  pdfUrl?: string | null;
  pdfLabel?: string | null;
}