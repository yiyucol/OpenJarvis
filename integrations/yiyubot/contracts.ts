/**
 * YIYUBOT integration boundary contracts.
 *
 * This file intentionally contains types only. It does not import OpenJarvis,
 * access D1, call model providers, or change the production Worker.
 * Implementations must live behind the existing YIYUBOT Worker/auth boundary.
 */

export type DataSensitivity = "public" | "personal" | "sensitive";
export type RiskLevel = "low" | "medium" | "high" | "critical";

export interface YiyuMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
}

export interface ModelRequest {
  requestId: string;
  model: string;
  messages: readonly YiyuMessage[];
  sensitivity: DataSensitivity;
  maxOutputTokens?: number;
  temperature?: number;
  deadlineMs?: number;
}

export interface ModelResponse {
  requestId: string;
  provider: string;
  model: string;
  content: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs: number;
}

export interface ModelProvider {
  readonly id: string;
  /** True for remote providers; used by the privacy gate. */
  readonly isCloud: boolean;
  supports(model: string): boolean;
  health(): Promise<boolean>;
  generate(request: ModelRequest): Promise<ModelResponse>;
}

export interface RoutingPolicy {
  /** Providers explicitly allowed for this request; empty means deny all. */
  allowedProviders: readonly string[];
  /** Cloud providers are denied unless this is explicitly true. */
  allowCloud: boolean;
  /** Sensitive content must never be routed to cloud by default. */
  allowSensitiveCloud: boolean;
  maxEstimatedCostUsd?: number;
  fallbackProviderIds?: readonly string[];
}

export interface MemoryRecord {
  id: string;
  content: string;
  source: string;
  verification_status: string;
  importance: number;
  created_at: string;
  updated_at: string;
}

export interface MemoryRepository {
  /** Authoritative reads from the existing D1-backed /cerebro contract. */
  getById(id: string): Promise<MemoryRecord | null>;
  listActive(limit: number, cursor?: string): Promise<{
    records: readonly MemoryRecord[];
    nextCursor?: string;
  }>;
}

/**
 * Optional semantic index. It is a derived, disposable projection of D1:
 * never the source of truth and never authorized to mutate canonical memory.
 */
export interface MemoryRetrievalIndex {
  search(query: string, limit: number): Promise<readonly {
    memoryId: string;
    score: number;
  }[]>;
  rebuildFrom(repository: MemoryRepository): Promise<void>;
}

export interface ToolInvocation {
  invocationId: string;
  toolName: string;
  arguments: Record<string, unknown>;
  requiredCapabilities: readonly string[];
  risk: RiskLevel;
}

export interface ApprovalDecision {
  allowed: boolean;
  reason: string;
  approvalId?: string;
}

export interface ToolAuthorization {
  /** Default-deny: missing/unknown capabilities must be rejected. */
  authorize(invocation: ToolInvocation): Promise<ApprovalDecision>;
}

export interface AgentTask {
  taskId: string;
  goal: string;
  maxSteps: number;
  deadlineMs: number;
  /** Tools must be explicitly allowlisted for each task. */
  allowedTools: readonly string[];
}
