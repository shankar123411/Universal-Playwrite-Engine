export type FieldType = 
  | "text" 
  | "tel" 
  | "email" 
  | "number" 
  | "date" 
  | "time" 
  | "select" 
  | "textarea" 
  | "status"
  | "toggle";

export interface FieldConfig {
  name: string;
  type: FieldType;
  label?: string;
  value?: string | number;
  selectIndex?: number;
  required?: boolean;
  statusOption?: "active" | "pending" | "completed" | "processed" | "approved" | "in_progress" | "resolved";
}

export interface CrudConfig {
  resourceName: string;
  createUrl: string;
  listUrl: string;
  searchColumn?: string;
  fields: FieldConfig[];
}

export interface FlowStepConfig {
  stepNumber: number;
  stepName: string;
  url: string;
  action: "create" | "verify" | "update";
  fields?: FieldConfig[];
  extractValueKey?: string; // e.g. "createdVendorName"
  useContextValueKey?: string; // e.g. "createdVendorName"
  expectedRowText?: string;
}

export interface FlowConfig {
  flowName: string;
  description: string;
  steps: FlowStepConfig[];
}

export interface EngineResult {
  success: boolean;
  stepName: string;
  message: string;
  errorDetails?: string;
  screenshotPath?: string;
}
